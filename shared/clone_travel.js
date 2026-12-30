;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
const memory = commonJS ? require('./memory') : globalThis.DailyAvatar.memory
const neverDisappoint = commonJS ? require('./never_disappoint') : globalThis.DailyAvatar.neverDisappoint

// 分身正式接线（实验面）：解「游历＝缺席」——方向按正本翻正。
//
// 正本：docs/EXPERIMENTS_OPEN.md「分身」条——宠物分出一个分身去游历/
// 串门，本体留在主人身边；分身寄明信片，经历最终汇回本体记忆。
//
// 机制一句话：本体永远在主人身边（从不出发、从不缺席）；出发的是
// 分身——它去游历/串门，在外面积攒见闻，归来时按时间序把经历经
// memory.eventsFrom 的 collection 通道汇回本体记忆（kind='travel'
// 即「游历带回」标记，不另建记忆库），汇回后分身消散、回到一只宠物。
//
// 历史注记：小样（2026-12-30）曾按派单口径实现为「本体出游/分身留
// 家」，与正本方向相反；本票（shots_exp_clone_wire）已翻正，状态机、
// 汇回幂等与红线机制全部保留复用，旧口径作废。
//
// 宪法红线（不惩罚/不征税/不营业/不卖愧疚/不监工/不估值/关系不标价），
// 在本模块写成结构而不是口号：
//   - 分身对象只有白名单字段（CLONE_FIELDS）：没有等级/经验/稀有度/
//     数值/价格任何一项，想加先改白名单并让专测红起来；
//   - 分身不可单独喂养/付费/命名改名：interactWithClone 对 feed/pay/
//     rename 直接抛错，talk/pat 只记在本体名下；
//   - 分身在外期间与本体的互动不产生第二份记忆账：条目 owner 恒为
//     本体 petKey，cloneId 只作「当时分身在外」的场景注记；
//   - 分身归来寄回句只有想念与分享：按性格 feedback.style 分框
//     （CLONE_RETURN_FRAMES），逐字回提带回原文，且全量过
//     never_disappoint.findForbidden 扫描。
//
// 话术口径：分身不新造人格——它在外的见闻句、本体在家的待机与回应
// 句，全部来自 petPersona 既有话术池，与本体是同一个池、同一套确
// 定性选句；归来句的「框」按性格分化、事实（quote）逐字来自带回物。

const CLONE_FIELDS = Object.freeze(['cloneId', 'petKey', 'rosterId', 'type',
  'subType', 'rare', 'petName', 'role', 'bornDate', 'travelActions'])
// 分身在外只做的事：游历、串门、把经历寄回/带回。不含照料/交易动作。
const TRAVEL_ACTIONS = Object.freeze(['travel', 'visit', 'send_back'])
// 本体留在主人身边做的事：待机小动作与陪伴回应（本体从不缺席的证据面）。
const HOME_ACTIONS = Object.freeze(['idle', 'small_action', 'respond_state'])
// 分身禁有字段：等级/数值/稀有度/估值/价格类，专测逐个扫。
const FORBIDDEN_CLONE_FIELDS = Object.freeze(['level', 'exp', 'experience',
  'rarity', 'score', 'rank', 'price', 'value', 'coins', 'points', 'grade',
  'stage', 'hunger', 'satiety', 'moodScore'])
const TRAVEL_KIND = 'travel' // memory 汇回条目的「游历带回」标记（detail.kind）

// 分身归来寄回句的性格框：按 feedback.style 分化（小样留注修复——
// 旧版统一走 memory.returnLineFor 的统一框，性格差异弱于回应句）。
// 框只负责语气，事实部分由调用方逐字拼入带回原文（quote），不编事实。
// 至少覆盖全部六种 style，保证任意三型（style 不同）归来句互不相同。
const CLONE_RETURN_FRAMES = Object.freeze({
  '共情型': q => '我的分身回来啦，它一路都惦记着你——它把这件事轻轻放在你手边：' + q,
  '鼓励型': q => '我的分身冲回来啦！它在外面攒了一箩筐故事，第一件就讲这个：' + q,
  '毒舌型': q => '分身回来了。别看它嘴硬，带回来的这件，它可是宝贝了一路：' + q,
  '黏人型': q => '我的分身回来啦，一回来就往你身边凑——它最想先告诉你这件事：' + q,
  '陪伴型': q => '我的分身回来了。它没多说什么，把一路记着的这件事，慢慢讲给你听：' + q,
  '讲理型': q => '我的分身按时回来了。它把这一路的见闻整理好了，先说最要紧的一件：' + q
})
// 无带回物时分身归来的寄回句：同样按 style 分框，只想念不报账。
const CLONE_RETURN_EMPTY_FRAMES = Object.freeze({
  '共情型': n => n + '的分身回来啦——它说，外面的风景再好，也不如回到你身边这一刻。',
  '鼓励型': n => n + '的分身回来啦！这一路它玩得可开心了，回来第一件事就是找你！',
  '毒舌型': n => n + '的分身回来了。哼，它在外面可没忘了你——这话是它自己说的。',
  '黏人型': n => n + '的分身回来啦，它一进门就黏过来：还是你身边最安心。',
  '陪伴型': n => n + '的分身回来了。它在你旁边坐下，像什么都没变过一样。',
  '讲理型': n => n + '的分身按时回来了。行程都对得上，它也把想念带回来了。'
})
function cloneReturnLine(profile, petName, quote) {
  const style = (profile && profile.feedback && profile.feedback.style) || '陪伴型'
  const name = petName || '小家伙'
  if (quote) {
    const frame = CLONE_RETURN_FRAMES[style] || CLONE_RETURN_FRAMES['陪伴型']
    return frame(quote)
  }
  const frame = CLONE_RETURN_EMPTY_FRAMES[style] || CLONE_RETURN_EMPTY_FRAMES['陪伴型']
  return frame(name)
}

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function pick(list, seed) { return list[hash(String(seed)) % list.length] }
function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date)
    throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}
function addDays(date, n) { return new Date((dayNumber(date) + n) * 86400000).toISOString().slice(0, 10) }

function initialState() {
  return { status: 'home', mainAtHome: true, clone: null, trip: null,
    pendingTravelEvents: [], mergedTravelIds: [], homeInteractions: [] }
}
function cloneState(state) { return JSON.parse(JSON.stringify(state || initialState())) }

// —— 出发：本体留在主人身边，同一刻分出分身由分身出发游历/串门 ——
// 本体不出游：出发后 status='clone_away'、mainAtHome 恒 true。
function depart(state, { date, petKey, rosterId, petName, personaType, destName } = {}) {
  dayNumber(date)
  const s = cloneState(state)
  if (s.status === 'clone_away') throw new Error('分身已在游历中，不重复出发')
  const profile = petPersona.assignmentFor(rosterId, personaType)
  if (!profile) throw new Error('无此宠物的人格档案：' + rosterId)
  const name = petName || '小家伙'
  // 白名单构造：只从 profile 抄性格参数，天然不带任何数值/估值字段。
  const clone = {
    cloneId: 'clone_' + hash((petKey || rosterId) + '|' + date).toString(36),
    petKey: petKey || rosterId, rosterId, type: profile.type,
    subType: profile.subType || null, rare: !!profile.rare,
    petName: name, role: 'travel_clone', bornDate: date,
    travelActions: [...TRAVEL_ACTIONS]
  }
  s.status = 'clone_away'
  s.mainAtHome = true
  s.clone = clone
  s.trip = { departDate: date, destName: destName || null,
    traveler: 'clone', mainAtHome: true }
  s.pendingTravelEvents = []
  return { state: s, clone }
}

// —— 分身在外的一天 ＋ 本体在家的一天（同一天的两面） ——
// travelLine：分身在外的见闻口吻（events 池）；mainIdleLine /
// mainRespondLine：本体留在主人身边的待机句与对主人当日状态的回应
// （feedbackLines 池）——本体从不缺席，这两句就是证据。纯派生、确定性。
// idleLine/respondLine 为旧字段名的兼容别名，分别指本体在家待机/回应句。
function cloneDay(state, { date, rosterId, personaType } = {}) {
  const s = state || initialState()
  if (s.status !== 'clone_away' || !s.clone) return null
  dayNumber(date)
  const profile = petPersona.assignmentFor(rosterId || s.clone.rosterId, personaType)
  if (!profile) throw new Error('无此宠物的人格档案')
  const seed = s.clone.cloneId + '|' + date
  const travelLine = pick(profile.events.lines, seed + '|travel')
  const mainIdleLine = pick(profile.events.lines, seed + '|main_idle')
  const mainRespondLine = petPersona.feedbackLine(rosterId || s.clone.rosterId,
    seed + '|respond', personaType)
  return { date, cloneId: s.clone.cloneId, traveler: 'clone', mainAtHome: true,
    travelLine, mainIdleLine, mainRespondLine,
    idleLine: mainIdleLine, respondLine: mainRespondLine,
    travelActions: [...TRAVEL_ACTIONS], actions: [...HOME_ACTIONS] }
}

// —— 与分身的互动：记在本体名下，不开第二份账 ——
// feed/pay/rename 是红线动作：分身没有独立的嘴、钱包与名字，直接拒。
// talk/pat 是主人经本体与在外分身的联系（留话/摸摸带话），账恒归本体。
function interactWithClone(state, { date, actionId, note } = {}) {
  const s = cloneState(state)
  if (s.status !== 'clone_away' || !s.clone) throw new Error('分身未在游历中')
  dayNumber(date)
  if (actionId === 'feed' || actionId === 'pay' || actionId === 'rename') {
    throw new Error('分身不可单独' +
      ({ feed: '喂养', pay: '付费', rename: '命名改名' })[actionId] +
      '：它不是第二只宠物')
  }
  if (actionId !== 'talk' && actionId !== 'pat')
    throw new RangeError('与分身只接 talk/pat，收到：' + actionId)
  const entry = { date, actionId, note: note || null,
    owner: s.clone.petKey, via: s.clone.cloneId }
  s.homeInteractions.push(entry)
  return { state: s, entry }
}

// —— 分身在外面积攒游历事件（先攒着，归来时汇回本体记忆） ——
function recordTravelEvent(state, { date, name, text } = {}) {
  const s = cloneState(state)
  if (s.status !== 'clone_away') throw new Error('分身不在游历中')
  dayNumber(date)
  if (!name || !text) throw new TypeError('游历事件需要 name 与 text')
  const id = 'travel_' + hash(date + '|' + name + '|' + text).toString(36)
  if (!s.pendingTravelEvents.some(e => e.id === id)) {
    s.pendingTravelEvents.push({ id, date, name, text })
    s.pendingTravelEvents.sort((a, b) => a.date.localeCompare(b.date) ||
      a.id.localeCompare(b.id))
  }
  return { state: s, pending: s.pendingTravelEvents.length }
}

// —— 汇回：分身带回的事件按时间序转成 collection 条目，经 memory 的
//    既有沉淀口径生成「本体记忆」事件；已汇回的 id 记账，重复汇回
//    幂等（同事件第二次汇回新增 0 条）。 ——
function mergeTravelEvents(state, { date } = {}) {
  const s = cloneState(state)
  dayNumber(date)
  const fresh = s.pendingTravelEvents.filter(e => !s.mergedTravelIds.includes(e.id))
  const collection = fresh.map(e => ({ id: e.id, kind: TRAVEL_KIND,
    name: '游历带回 · ' + e.name, text: e.text, date: e.date, source: 'travel' }))
  const memoryEvents = memory.eventsFrom({ collection })
    .filter(e => e.type === 'bring' && e.detail.kind === TRAVEL_KIND)
  for (const e of fresh) s.mergedTravelIds.push(e.id)
  s.pendingTravelEvents = s.pendingTravelEvents
    .filter(e => !s.mergedTravelIds.includes(e.id))
  return { state: s, memoryEvents }
}

// —— 分身归来：汇回经历入本体记忆，分身消散，本体一直在主人身边 ——
// 归来寄回句按性格 feedback.style 分框、逐字回提最后一条带回原文；
// 无带回物时用同 style 的空手归来框。两条路都过禁词扫描。
function returnHome(state, { date, petName, rosterId, personaType } = {}) {
  const merged = mergeTravelEvents(state, { date })
  const s = merged.state
  if (s.status !== 'clone_away') throw new Error('分身不在游历中')
  const name = petName || (s.clone && s.clone.petName) || '小家伙'
  const profile = petPersona.assignmentFor(rosterId || (s.clone && s.clone.rosterId), personaType)
  const last = merged.memoryEvents[merged.memoryEvents.length - 1]
  const line = cloneReturnLine(profile, name, last ? last.quote : null)
  const hits = neverDisappoint.findForbidden(line)
  if (hits.length) throw new Error('归来话术命中禁词：' + hits.join(','))
  s.status = 'home'; s.mainAtHome = true; s.clone = null; s.trip = null
  return { state: s, memoryEvents: merged.memoryEvents, line }
}

// —— 效果关场景：分身出发 → 本体在家陪主人一天（分身在外一天） →
//    分身在外攒事件 → 分身归来汇回本体记忆。本体全程在家。
//    游历事件取 travel 目的地池的真实见闻句，不新编事实句。 ——
function runScenario({ rosterId, petName, personaType, startDate, destName } = {}) {
  const travel = commonJS ? require('./travel') : globalThis.DailyAvatar.travel
  const profile = petPersona.assignmentFor(rosterId, personaType)
  if (!profile) throw new Error('无此宠物的人格档案：' + rosterId)
  const petKey = rosterId
  let out = depart(initialState(), { date: startDate, petKey, rosterId,
    petName, personaType, destName })
  let s = out.state
  const pool = travel.poolFor(rosterId, profile)
  const dest = destName ? pool.find(d => d.name === destName) || pool[0]
    : pool[hash(petKey + '|' + startDate + '|clone_dest') % pool.length]
  const day = cloneDay(s, { date: addDays(startDate, 1), rosterId, personaType })
  const sightDates = [addDays(startDate, 1), addDays(startDate, 2)]
  const sightStart = hash(petKey + '|' + dest.id + '|clone_sights') % dest.sights.length
  const sights = [0, 1].map(i => dest.sights[(sightStart + i) % dest.sights.length])
  sights.forEach((text, i) => {
    const r = recordTravelEvent(s, { date: sightDates[i], name: dest.name, text })
    s = r.state
  })
  const back = returnHome(s, { date: addDays(startDate, 3), petName, rosterId, personaType })
  return { rosterId, type: profile.type, subType: profile.subType || null,
    style: profile.feedback.style, petName, destName: dest.name,
    departDate: startDate, cloneId: out.clone.cloneId,
    traveler: 'clone', mainAtHome: true,
    travelLine: day.travelLine, mainIdleLine: day.mainIdleLine,
    idleLine: day.idleLine, respondLine: day.respondLine,
    travelTexts: sights,
    memoryEvents: back.memoryEvents, returnLine: back.line,
    finalState: back.state }
}

const api = { CLONE_FIELDS, TRAVEL_ACTIONS, HOME_ACTIONS, FORBIDDEN_CLONE_FIELDS,
  TRAVEL_KIND, CLONE_RETURN_FRAMES, CLONE_RETURN_EMPTY_FRAMES, cloneReturnLine,
  initialState, depart, cloneDay, interactWithClone, recordTravelEvent,
  mergeTravelEvents, returnHome, runScenario, addDays }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).cloneTravel = api
})()
