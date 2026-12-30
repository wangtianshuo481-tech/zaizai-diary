;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet

// 记忆事件化（B2 关系事件第一件）：把「共同经历」从散在各账本里的记录，
// 沉淀成一份可回提的记忆事件清单，并让宠物跨天在情境里主动提起。
//
// 为什么要这一层（专家深挖第一位结论）：被记得是陪伴产品的头号事件——
// SDT 的胜任见证（它记得你做成的小事）、野中郁次郎的书记员（它替你记着
// 你自己说不出的规律）、Bandura 的真实记录原则（鼓励只许引用真实发生
// 过的事，空夸一旦被识破，信任连带崩掉）。所以本层的铁律只有一条：
// 回提只许引用真实记录——事件的 quote 逐字来自账本原文（主人选过的
// 话术原句、聊天里亲口答的事实句、带回物/明信片/纪念品原文、成长纪念
// 卡原文、好友宠物共同经历的账本摘要），模板只做框，不生产事实。
//
// 数据从哪儿沉淀（不新造副本事实，只做归一）：
//   照料史 pet.history —— talk 的 phraseId 还原成话术原句（words）、
//     play 的 variant 还原成玩法名（play）、feed/pat 按天聚合（care）；
//   收藏 pet.collection —— 带回物/明信片/纪念品（bring）、成长纪念（stage），
//     赠礼与串门投喂不是它和主人的共同经历，不入册；
//   聊天记忆 chatMemory.facts —— 主人在 askyou 里亲口答下的话（words）；
//   petlink 账本 journalEntries —— 和好友宠物的共同经历（link）。
// 事件 id 由来源键确定性哈希：同一批账本反复沉淀，结果逐字一致、不重复。
//
// 回提规则（recallFor）：
//   只提跨天的事（事件日期 < 今天）——当天的事是「正在过」，不是「记得」；
//   情境匹配：每个回提面（晨间/午间/晚间/聊天/回归）有自己的类型亲和序；
//   冷却：同一事件被提过后 COOLDOWN_DAYS 天内不再提，同一天同一面已提过
//     的就重放那一件（页面反复渲染不能换着提）；
//   选择顺序：没提过的优先 → 情境亲和 → 越近越优先 → 哈希定序，全程
//     确定性，同输入同结果，可无头断言。
//
// 永不失望红线：回提只带想念与高兴，绝不带账。本模块不产出任何缺席
// 叙事（不说几天没来、不拿缺席天数做文章）；GUILT_WORDS 是全线禁词表，
// 模板与测试共同守它——回归面（return）的回提也只是庆祝＋翻旧账里的
// 好事，与 comeback 的零惩罚口径同源。
//
// 验收线「跨天主动回提率」定义（写死，不许另起口径）：
//   机会日 = 某一天里至少一个回提面被真实呈现（recordMemoryRecall 或
//     聊天 remember 话题真实用上回提），且当时至少存在一件合格记忆事件
//     （跨天、未在冷却期）；
//   回提日 = 机会日里至少成功回提一件真实共同记忆的日子；
//   跨天主动回提率 = 回提日 / 机会日（机会日为 0 时为 null，不许报 0 冒充）。
// 计数落在 pet.memoryRecall = { log, days }，随账本持久化；recallRate()
// 是唯一算法（analytics 的事件注册表是冻结合同，本件不往里加名，
// 回提计数只认这份账本内计数）。

const COOLDOWN_DAYS = 3
const TYPES = ['words', 'play', 'care', 'bring', 'link', 'stage']
const SCENES = ['morning', 'midday', 'evening', 'chat', 'return']
// 情境亲和序：晨间先翻它记着的话与带回物（迎接＋被记得），午间是它自己
// 日子里的随口一提（带回物/结伴），晚间翻纪念与共同经历（手帐时刻），
// 聊天的「聊聊我们」只认原话，回归面先庆祝、优先翻最有分量的共同记忆。
const AFFINITY = {
  morning: ['words', 'bring', 'link', 'stage', 'play', 'care'],
  midday: ['bring', 'link', 'play', 'words', 'stage', 'care'],
  evening: ['stage', 'link', 'bring', 'words', 'play', 'care'],
  chat: ['words', 'link', 'bring', 'stage', 'play', 'care'],
  return: ['stage', 'words', 'link', 'bring', 'play', 'care']
}
// 与 shared/never_disappoint.js 的 FORBIDDEN_WORDS 逐字同源（前 14 词为
// 本表原表，其后 9 词为 B2 第二件「永不失望」审查新增）；专测钉死两表
// 完全一致，改一处必须同步改另一处，不许漂移成两套口径。
const GUILT_WORDS = ['你没来', '没来看我', '缺席', '断签', '清零', '惩罚',
  '怎么才来', '好久没', '你忘了', '补签', '扣分', '错过', '等了好久', '不见了',
  '等了多久', '一起算', '摆脸色', '失望透了', '你太让我失望',
  '掉级', '饿死了', '不理你了', '生你的气']

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function dayNum(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(ms) ? ms / 86400000 : NaN
}
function validDate(date) {
  return typeof date === 'string' && Number.isFinite(dayNum(date)) &&
    new Date(dayNum(date) * 86400000).toISOString().slice(0, 10) === date
}
// 事件相对今天的说法：只说事件自己的日子（昨天/前天/N 天前），
// 永远不说主人缺席了多久——两者在中文里只差几个字，口径上天差地别。
function relDay(date, today) {
  const diff = dayNum(today) - dayNum(date)
  if (diff === 1) return '昨天'
  if (diff === 2) return '前天'
  return diff + ' 天前'
}

// —— 沉淀：账本 → 记忆事件清单（确定性、幂等、坏记录跳过不抛错） ——
function eventsFrom({ history = [], collection = [], chatFacts = [], petlinkEntries = [] } = {}) {
  const events = []
  const seen = new Set()
  const push = (sourceKey, date, type, quote, detail) => {
    if (!validDate(date)) return
    const id = 'mem_' + hash(sourceKey).toString(36)
    if (seen.has(id)) return
    seen.add(id)
    events.push({ id, date, type, quote: quote || null, detail: detail || {} })
  }
  // 照料史：talk 按（日，话术）聚合、play 按（日，玩法）聚合、feed/pat 按日聚合。
  const talkGroups = new Map(), playGroups = new Map(), careGroups = new Map()
  for (const e of history || []) {
    if (!e || !validDate(e.date)) continue
    if (e.actionId === 'talk' && e.phraseId) {
      const phrase = pet.TALK_PHRASES.find(p => p.id === e.phraseId)
      if (!phrase) continue
      const key = e.date + '|' + e.phraseId
      const g = talkGroups.get(key) || { date: e.date, phrase, count: 0 }
      g.count++; talkGroups.set(key, g)
    } else if (e.actionId === 'play' && e.variant) {
      const variant = pet.PLAY_VARIANTS.find(v => v.id === e.variant)
      if (!variant) continue
      const key = e.date + '|' + e.variant
      const g = playGroups.get(key) || { date: e.date, variant, count: 0 }
      g.count++; playGroups.set(key, g)
    } else if (e.actionId === 'feed' || e.actionId === 'pat') {
      const key = e.date + '|' + e.actionId
      const g = careGroups.get(key) || { date: e.date, actionId: e.actionId, count: 0 }
      g.count++; careGroups.set(key, g)
    }
  }
  for (const g of talkGroups.values())
    push('words|care|' + g.date + '|' + g.phrase.id, g.date, 'words', g.phrase.text,
      { phraseId: g.phrase.id, count: g.count, from: 'care' })
  for (const g of playGroups.values())
    push('play|' + g.date + '|' + g.variant.id, g.date, 'play', null,
      { variantId: g.variant.id, variantName: g.variant.name, count: g.count })
  for (const g of careGroups.values())
    push('care|' + g.date + '|' + g.actionId, g.date, 'care', null,
      { actionId: g.actionId, actionName: pet.getCareAction(g.actionId).name, count: g.count })
  // 聊天里主人亲口答下的话：facts 的 answerText 是落账原句，逐字引用。
  for (const f of chatFacts || []) {
    if (!f || !f.answerText || !validDate(f.date)) continue
    push('words|chat|' + f.date + '|' + (f.askId || '') + '|' + (f.answerId || ''),
      f.date, 'words', f.answerText, { askId: f.askId || null, from: 'chat' })
  }
  // 收藏：它自己带回的与游历寄回的（bring）、成长纪念（stage）。
  for (const e of collection || []) {
    if (!e || !e.date || !e.text || e.source === 'gift' || e.source === 'visit') continue
    const type = e.kind === 'milestone' ? 'stage' : 'bring'
    push(type + '|' + (e.id || (e.kind + '|' + e.name + '|' + e.date)), e.date, type,
      e.text, { name: e.name || null, kind: e.kind || null })
  }
  // 好友宠物共同经历：journalEntries 的 text 是账本摘要原文。
  for (const e of petlinkEntries || []) {
    if (!e || !e.date || !e.text) continue
    push('link|' + e.date + '|' + (e.title || ''), e.date, 'link', e.text,
      { title: e.title || null })
  }
  const typeOrder = Object.fromEntries(TYPES.map((t, i) => [t, i]))
  events.sort((a, b) => a.date.localeCompare(b.date) ||
    typeOrder[a.type] - typeOrder[b.type] || a.id.localeCompare(b.id))
  return events
}

// —— 回提文案：模板只做框，事实全部来自事件本身（quote 逐字、计数照账） ——
function lineFor(event, { date, petName } = {}) {
  const rel = relDay(event.date, date)
  const name = petName || '它'
  const pick = frames => frames[hash(event.id + '|' + date) % frames.length]
  switch (event.type) {
    case 'words':
      return event.detail.from === 'chat'
        ? pick(['我还记着呢——你跟我说过，「' + event.quote + '」。',
            '翻了翻我的小本本，' + rel + '那页写着：「' + event.quote + '」。我一直记着。'])
        : pick(['我记着呢——' + rel + '你跟我说「' + event.quote + '」。这句话，我一直放在心上。',
            '我的小本本上记着：' + rel + '，你说「' + event.quote + '」。一个字都没落下。'])
    case 'bring':
      return pick(['还记得' + rel + '我带回来的「' + event.detail.name + '」吗？' + event.quote,
        '我' + rel + '带回的「' + event.detail.name + '」，你还记得吗？' + event.quote])
    case 'link':
      return pick([rel + '的事，我一直记着：' + event.quote,
        '我的小本本上，' + rel + '那页还新着呢：' + event.quote])
    case 'stage':
      return pick([rel + '是个值得记的日子——' + event.quote,
        '我一直记着' + rel + '那一步：' + event.quote])
    case 'play':
      return pick([rel + '你陪我玩' + event.detail.variantName +
          (event.detail.count > 1 ? '，玩了 ' + event.detail.count + ' 次' : '') +
          '。那天的开心，我记着呢。',
        '想起' + rel + '的' + event.detail.variantName + '，我耳朵都竖起来了——那天玩得真开心。'])
    case 'care':
      return event.detail.actionId === 'feed'
        ? pick([rel + '你给我喂了 ' + event.detail.count + ' 次吃的。被你照顾的日子，我都记着。',
            '我记着呢：' + rel + '，你给我喂了 ' + event.detail.count + ' 次吃的。'])
        : pick([rel + '你摸了 ' + event.detail.count + ' 次我的头。手心的温度，我记着呢。',
            '我记着呢：' + rel + '，你摸了 ' + event.detail.count + ' 次我的头。'])
    default:
      return name + '记着' + rel + '的一件事。'
  }
}

// 回归面的回提：先庆祝，再翻一件旧账里的好事——庆祝句是固定的，
// 后半句仍是 lineFor 的逐字回提，不许另编。
function returnLineFor(event, { date, petName } = {}) {
  return '你回来啦，我可高兴了。先说一件我一直记着的事——' + lineFor(event, { date, petName })
}

// —— 合格判定与回提选择 ——
function lastRecalled(recallLog, eventId) {
  let last = null
  for (const l of recallLog || []) if (l.eventId === eventId && (!last || l.date > last)) last = l.date
  return last
}
function eligibleEvents(events, { date, recallLog = [] } = {}) {
  if (!validDate(date)) return []
  return (events || []).filter(e => {
    if (!e || !validDate(e.date) || e.date >= date) return false
    const last = lastRecalled(recallLog, e.id)
    if (last && dayNum(date) - dayNum(last) < COOLDOWN_DAYS) return false
    return true
  })
}

function recallFor({ events = [], date, scene = 'morning', petKey = '', petName, recallLog = [] } = {}) {
  if (!SCENES.includes(scene)) throw new RangeError('未知回提面')
  if (!validDate(date)) throw new RangeError('日期应为 YYYY-MM-DD')
  // 同一天同一面已经提过：重放那一件，页面反复渲染不许换着提。
  const todays = (recallLog || []).filter(l => l.date === date && l.scene === scene)
  if (todays.length) {
    const ev = events.find(e => e.id === todays[todays.length - 1].eventId)
    if (ev && ev.date < date) return { eventId: ev.id, event: ev, scene, replayed: true,
      line: scene === 'return' ? returnLineFor(ev, { date, petName }) : lineFor(ev, { date, petName }) }
  }
  const candidates = eligibleEvents(events, { date, recallLog })
  if (!candidates.length) return null
  const affinity = AFFINITY[scene]
  const scored = candidates.map(e => {
    const idx = affinity.indexOf(e.type)
    const never = !lastRecalled(recallLog, e.id)
    const age = dayNum(date) - dayNum(e.date)
    const score = (never ? 1000 : 0) + (idx >= 0 ? (affinity.length - idx) * 10 : 0) +
      Math.max(0, 30 - age)
    return { e, score, tie: hash(petKey + '|' + date + '|' + scene + '|' + e.id) }
  }).sort((a, b) => b.score - a.score || a.tie - b.tie)
  const ev = scored[0].e
  return { eventId: ev.id, event: ev, scene, replayed: false,
    line: scene === 'return' ? returnLineFor(ev, { date, petName }) : lineFor(ev, { date, petName }) }
}

// —— 回提计数（验收线实现）：状态随 pet 落盘，函数是唯一口径 ——
function emptyRecallState() { return { log: [], days: {} } }

function noteOpportunity(state, { date, scene, eligible } = {}) {
  if (!state || !validDate(date) || !SCENES.includes(scene)) return state
  if (!eligible) return state
  state.days ||= {}
  const day = state.days[date] ||= { opportunities: 0, recalled: false, scenes: [] }
  if (!day.scenes.includes(scene)) { day.scenes.push(scene); day.opportunities++ }
  return state
}

function noteRecall(state, { date, scene, eventId } = {}) {
  if (!state || !validDate(date) || !SCENES.includes(scene) || !eventId) return state
  state.log ||= []
  state.days ||= {}
  if (!state.log.some(l => l.eventId === eventId && l.date === date)) {
    state.log.push({ eventId, date, scene })
  }
  const day = state.days[date] ||= { opportunities: 0, recalled: false, scenes: [] }
  day.recalled = true
  return state
}

function recallRate(state, { from = null, to = null } = {}) {
  const days = (state && state.days) || {}
  let opportunityDays = 0, recalledDays = 0
  for (const [date, day] of Object.entries(days)) {
    if (from && date < from) continue
    if (to && date > to) continue
    if (!day || (day.opportunities <= 0 && !day.recalled)) continue
    opportunityDays++
    if (day.recalled) recalledDays++
  }
  return { opportunityDays, recalledDays,
    rate: opportunityDays ? recalledDays / opportunityDays : null }
}

const api = { COOLDOWN_DAYS, TYPES, SCENES, AFFINITY, GUILT_WORDS,
  eventsFrom, lineFor, returnLineFor, eligibleEvents, recallFor,
  emptyRecallState, noteOpportunity, noteRecall, recallRate }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).memory = api
})()
