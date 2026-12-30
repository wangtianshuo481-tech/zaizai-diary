;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const { states, getState } = commonJS ? require('./states') : globalThis.DailyAvatar.states

// 趣味统计 (GAP #15): 只出状态分布与众数, 只做自见 + 好友聚合,
// 永不输出名次/排名/名次序位字段。privacy.joinRanking 恒 false 的口径不动。
// 入参 entries: [{ userId, stateId, date:'YYYY-MM-DD', privacy? }]
//   - 自己 (userId === selfId) 的记录恒计入;
//   - 好友记录若带 privacy, 仅 joinFunStats === true 时计入;
//   - 不带 privacy 的好友记录视为调用端已按可见范围筛过 (如好友墙投影)。
const EMPTY_TEXT = '还没有足够的状态记录——先记下今天的, 过几天再来看大家都在什么状态里。'

function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}

function dateOf(day) {
  return new Date(day * 86400000).toISOString().slice(0, 10)
}

function included(entry, selfId) {
  if (!entry || typeof entry.stateId !== 'string') return false
  if (entry.userId === selfId) return true
  if (entry.privacy) return entry.privacy.joinFunStats === true
  return true
}

function tally(entries, selfId, fromDay, toDay) {
  const counts = new Map()
  let total = 0
  for (const entry of entries || []) {
    if (!included(entry, selfId)) continue
    let day
    try { day = dayNumber(entry.date) } catch { continue }
    if (day < fromDay || day > toDay) continue
    if (!states.some(s => s.id === entry.stateId)) continue
    counts.set(entry.stateId, (counts.get(entry.stateId) || 0) + 1)
    total++
  }
  // 分布按状态表固定顺序输出 (不是按人数排序), 从结构上杜绝名次感。
  const distribution = states.filter(s => counts.has(s.id))
    .map(s => ({ stateId: s.id, zh: s.zh, count: counts.get(s.id) }))
  let mostCommon = null
  for (const row of distribution) if (!mostCommon || row.count > mostCommon.count) mostCommon = row
  return { total, distribution, mostCommon }
}

function todayDistribution(entries, { selfId, today }) {
  const day = dayNumber(today)
  const { total, distribution } = tally(entries, selfId, day, day)
  return { date: today, total, distribution, isEmpty: total === 0,
    emptyText: total === 0 ? EMPTY_TEXT : '' }
}

function weekMostCommon(entries, { selfId, today }) {
  const to = dayNumber(today)
  const from = to - 6
  const { total, distribution, mostCommon } = tally(entries, selfId, from, to)
  return { from: dateOf(from), to: today, total, distribution, mostCommon,
    isEmpty: total === 0, emptyText: total === 0 ? EMPTY_TEXT : '' }
}

const api = { todayDistribution, weekMostCommon, EMPTY_TEXT }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).funStats = api
})()
