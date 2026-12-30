;(function () {
const kinds = ['view', 'tease', 'helpfeed', 'gift', 'pat', 'copet']
const valid = s => typeof s === 'string' && s.trim().length > 0

function currentRecord(record) {
  if (!record || record.withdrawn || (record.createdAt && Date.now() - Date.parse(record.createdAt) >= 86400000)) return null
  return record
}

function canSeePet(privacy, viewerId) {
  return !!viewerId && privacy?.showOnWall === true && (privacy.visibility === 'friends' ||
    (privacy.visibility === 'partial' && Array.isArray(privacy.friendIds) && privacy.friendIds.includes(viewerId)))
}

// 关系由调用端查账。当前表达还须通过发布时的单卡快照。旧云记录没有该字段。
function assertAccess(privacy, viewerId, record, context = {}) {
  if (context.preview || context.sample || context.demo || context.rendered === false) throw Error('无效呈现')
  if (privacy?.allowInteraction !== true) throw Error('对方关闭了互动')
  if (!canSeePet(privacy, viewerId) || (record?.visibility && record.visibility !== 'friends' &&
      !(record.visibility === 'partial' && Array.isArray(record.visibleTo) && record.visibleTo.includes(viewerId)))) {
    throw Error('无权查看这次表达')
  }
}

// 同一毫秒内先读后写也要落在下一批。这个时间只在账本内使用。
function nextAt(previous) {
  return new Date(Math.max(Date.now(), previous ? Date.parse(previous) + 1 : 0)).toISOString()
}

function createEvent({ id, kind, targetUserId, expressionId = null, at, actorId, actorName, item }) {
  if (!kinds.includes(kind) || !valid(id) || !valid(targetUserId) || !Number.isFinite(Date.parse(at)) ||
      (expressionId !== null && !valid(expressionId))) throw Error('无效回响事件')
  const event = { id, kind, targetUserId, expressionId, at, saved:true }
  // 对观看使用白名单构造，连空的身份字段也不写。一个表达只留第一次真实呈现。
  if (kind === 'view') {
    if (!expressionId) throw Error('缺少呈现的表达')
    return event
  }
  if (!valid(actorId) || actorId === targetUserId || !valid(actorName)) throw Error('无效互动者')
  event.actorId = actorId
  event.actorName = actorName
  if (kind === 'gift') {
    if (!valid(item?.id) || !valid(item.name) || !valid(item.kind)) throw Error('请选择自己收藏中的物品')
    event.item = { id:item.id, name:item.name, kind:item.kind }
  }
  return event
}

function checkRetry(previous, event) {
  if (['kind','targetUserId','expressionId','actorId'].some(k => previous[k] !== event[k]) ||
      previous.item?.id !== event.item?.id) throw Error('回响事件标识冲突')
}

// 仅复制物品内容，转赠不能带出之前的私人来历，也不占用当日带回物的位置。
function giftEntry(event, item, id) {
  return { id, kind:item.kind, name:item.name, text:item.text, source:'gift', eventId:event.id,
    fromId:event.actorId, fromName:event.actorName, gotAt:event.at }
}

// 每个表达只有一个观看布尔值。显式动作按种类合并，赠物再按物品合并，
// 相同称呼也按实际账号区分。收件箱不返回内部标识、事件时间或观看明细。
function aggregate(events, targetUserId, after = '', through = null) {
  const seen = new Set(), viewed = new Set(), groups = new Map()
  for (const event of events) {
    const { id, kind, expressionId, at, item } = event
    if (event.targetUserId !== targetUserId || !event.saved || seen.has(id) || (through && at > through)) continue
    seen.add(id)
    if (kind === 'view') {
      if (viewed.has(expressionId)) continue
      viewed.add(expressionId)
    }
    if (at <= after) continue
    if (!groups.has(expressionId)) groups.set(expressionId, { expressionId, viewed:false, actions:new Map() })
    const group = groups.get(expressionId)
    if (kind === 'view') { group.viewed = true; continue }
    const key = JSON.stringify([kind, item?.kind, item?.name])
    if (!group.actions.has(key)) {
      const action = { kind, count:0, actors:new Map() }
      if (kind === 'gift') action.item = { kind:item.kind, name:item.name }
      group.actions.set(key, action)
    }
    const action = group.actions.get(key)
    if (!action.actors.has(event.actorId)) action.actors.set(event.actorId, { name:event.actorName, count:0 })
    action.actors.get(event.actorId).count++
    action.count++
  }
  return Array.from(groups.values(), ({ expressionId, viewed, actions }) => {
    const group = { expressionId, viewed }
    if (actions.size) group.actions = Array.from(actions.values(), a => ({ ...a, actors:[...a.actors.values()] }))
    return group
  })
}

// 只保存每次主动打开的边界。按时间升序遍历一次，历史以最近批次在前。
function history(ordered, targetUserId, ends = []) {
  const batches = []
  let start = 0
  for (const end of ends) {
    let stop = start
    while (stop < ordered.length && ordered[stop].at <= end) stop++
    const batch = aggregate(ordered.slice(start, stop), targetUserId)
    if (batch.length) batches.push(batch)
    start = stop
  }
  return batches.reverse()
}

// 本机注销时清理私有批次，已交付物与对应回执同时去掉原账号的个人信息。
function eraseAccount(db, id) {
  delete db.echoReadAt?.[id]
  delete db.echoBatches?.[id]
  const former = '已注销的朋友'
  db.echoEvents = (db.echoEvents || []).filter(e => {
    if (e.targetUserId === id) return false
    if (e.actorId !== id) return true
    if (e.kind !== 'gift') return false
    e.actorName = former
    e.actorId = 'deleted'
    return true
  })
  for (const account of db.accounts) {
    for (const entry of account.pet?.collection || []) {
      if (entry.source === 'gift' && entry.fromId === id) {
        delete entry.fromId
        entry.fromName = former
      }
    }
  }
}

const api = { currentRecord, eraseAccount, canSeePet, assertAccess, nextAt, createEvent, checkRetry, giftEntry, aggregate, history }
if (typeof module !== 'undefined' && module.exports) module.exports = api
else (globalThis.DailyAvatar ||= {}).echo = api
})()
