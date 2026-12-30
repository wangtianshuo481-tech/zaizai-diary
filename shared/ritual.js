;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const autolife = commonJS ? require('./autolife') : globalThis.DailyAvatar.autolife
const daylife = commonJS ? require('./daylife') : globalThis.DailyAvatar.daylife
const travel = commonJS ? require('./travel') : globalThis.DailyAvatar.travel

// 晨晚仪式栈编排（docs/RETENTION_DESIGN.md 定版落地）：
// 仪式不是单点，是一栈——晨间状态卡、午间看它在干嘛、晚间明信片与手帐，
// 三个轻仪式各有自己的门，用户按当天的心情进不同的门。每个仪式按
// Three R's 设计：固定时点＋一个固定小动作，日子久了沉淀成节律。
// 状态只认真实锚动作（晨＝选了今天的状态、午＝陪过它、晚＝跟它说了
// 晚安），窗口走完就是走完——不记缺席账、不催、不清零、无连续计数。
// 触达面只走产品内：本模块不接订阅消息（与上架口径合并裁定中），
// 分享卡进聊天列表是既有 share 链的事，不在这里另开通道。

const RITUALS = [
  { id: 'morning', name: '晨间状态卡', fromMin: 5 * 60, toMin: 11 * 60,
    windowLabel: '清晨到午前', action: '看它迎你，选下今天的状态',
    entry: 'state', entryLabel: '去选今天的状态' },
  { id: 'midday', name: '午间看它在干嘛', fromMin: 11 * 60, toMin: 17 * 60 + 30,
    windowLabel: '午间到傍晚前', action: '瞄一眼它此刻在干嘛，想陪就陪它一下',
    entry: 'home', entryLabel: '回小屋看它' },
  { id: 'evening', name: '晚间明信片与手帐', fromMin: 17 * 60 + 30, toMin: 24 * 60,
    windowLabel: '傍晚到睡前', action: '翻今天的手帐，收它寄回的明信片，跟它说声晚安',
    entry: 'journal', entryLabel: '去翻成长手帐' }
]
const STATUS_LABELS = { done: '今天做过了', now: '现在就是这一格',
  later: '等会儿到它', passed: '今天已走完' }

// 一天的韵律段落：与 autolife 日程骨架同界（07:00 起、22:30 收），
// 段界对齐骨架切点，主人回来扫一眼就知道它的节奏走到哪一段了。
const PARTS = [
  { id: 'early', label: '晨间', fromMin: 7 * 60, toMin: 9 * 60 + 30 },
  { id: 'forenoon', label: '上午', fromMin: 9 * 60 + 30, toMin: 12 * 60 },
  { id: 'noon', label: '午间', fromMin: 12 * 60, toMin: 14 * 60 },
  { id: 'afternoon', label: '下午', fromMin: 14 * 60, toMin: 17 * 60 + 30 },
  { id: 'dusk', label: '傍晚', fromMin: 17 * 60 + 30, toMin: 20 * 60 + 30 },
  { id: 'night', label: '夜里', fromMin: 20 * 60 + 30, toMin: 22 * 60 + 30 }
]
const pad = n => String(n).padStart(2, '0')
const fmt = min => pad(Math.floor(min / 60)) + ':' + pad(min % 60)

function statusFor(def, minutes, done) {
  if (done) return 'done'
  if (minutes >= def.fromMin && minutes < def.toMin) return 'now'
  if (minutes < def.fromMin) return 'later'
  return 'passed'
}

// 节律自检法：一段日子算不算「有节律」，逐项可验——日程全覆盖无空洞、
// 格数够读、生活底线四样（爱好/打盹/串场景/发现）齐、首尾对齐骨架界。
// 任一项不过，节律不成立，先修排程再谈仪式。
function checkRhythm(schedule) {
  const problems = []
  const blocks = schedule?.blocks || []
  if (!blocks.length) return { ok: false, problems: ['没有日程格'] }
  if (blocks[0].startMin !== 7 * 60) problems.push('首格不始于 07:00')
  if (blocks[blocks.length - 1].endMin !== 22 * 60 + 30) problems.push('末格不终于 22:30')
  for (let i = 0; i + 1 < blocks.length; i++)
    if (blocks[i].endMin !== blocks[i + 1].startMin)
      problems.push('日程有空洞：' + blocks[i].end + ' 与下一格 ' + blocks[i + 1].start + ' 不接')
  if (blocks.length < 6) problems.push('格子太少（' + blocks.length + '），节奏读不出来')
  for (const need of ['hobby', 'nap', 'roam', 'discover'])
    if (!blocks.some(b => b.kind === need)) problems.push('生活底线缺：' + need)
  return { ok: !problems.length, problems }
}

// 它今天的节奏：逐段列出（走完的/正在的/还没到的），外加一句读数——
// 主人任何时候回来，都能一眼读出「它的日子过到哪一段了」。
function rhythmFor({ rosterId, petKey, petName, personaType, date, minutes = 12 * 60,
    travelState = null } = {}) {
  if (travelState?.status === 'away' && travelState.trip) {
    const bulletin = travel.bulletinFor(travelState, { date, petName })
    const destName = travel.DESTINATIONS.find(d => d.id === travelState.trip.destId)?.name || '远方'
    return { away: true, segments: [], bulletin,
      readout: bulletin
        ? '它今天在去「' + destName + '」的路上——' + bulletin.text
        : '它今天在去「' + destName + '」的路上，节奏在它脚下走着。' }
  }
  const schedule = autolife.scheduleFor({ rosterId, petKey, petName, date,
    personaType: personaType || null })
  const segments = PARTS.map(part => {
    const items = autolife.streamFor(schedule, { fromMin: part.fromMin, toMin: part.toMin })
      .slice(0, 2).map(b => ({ time: b.time, kindName: b.kindName, text: b.text }))
    return { id: part.id, label: part.label, from: fmt(part.fromMin), to: fmt(part.toMin),
      items, state: minutes >= part.toMin ? 'past' : minutes >= part.fromMin ? 'now' : 'next' }
  })
  const now = segments.find(s => s.state === 'now')
  let readout
  if (minutes < 7 * 60) readout = '它还在睡呢——它的日子，要等天亮才接着过。'
  else if (minutes >= 22 * 60 + 30) readout = '它今天的节奏走完了，这会儿已经睡下了。'
  else if (now) readout = '它今天的节奏走到「' + now.label + '」了' +
    (now.items[0] ? '——' + now.items[0].text : '。')
  else readout = '它今天的节奏走完了。'
  return { away: false, segments, readout, check: checkRhythm(schedule) }
}

function stackFor(ctx = {}) {
  const { rosterId, petKey, petName, personaType, date, minutes = 12 * 60,
    hasStateToday = false, interactedToday = false, saidGoodnight = false,
    travelState = null, collection = [] } = ctx
  if (!date) throw new RangeError('日期应为 YYYY-MM-DD')
  const away = travelState?.status === 'away' && !!travelState.trip
  const name = petName || '它'
  const schedule = away ? null : autolife.scheduleFor({ rosterId, petKey, petName,
    date, personaType: personaType || null })
  const doneFlags = { morning: !!hasStateToday, midday: !!interactedToday, evening: !!saidGoodnight }
  const content = {}
  // —— 晨间：它迎你（daylife 的迎接是它自己的日子派生），再看它一早在干嘛。
  if (away) {
    content.morning = { headline: name + '出门了，字条留在了小屋里。',
      text: travelState.trip.note || '它去看看外面的世界，回来讲给你听。' }
  } else {
    const day = daylife.dayFor({ rosterId, petKey, petName, date })
    const first = schedule.blocks[0]
    content.morning = { headline: day.greeting,
      text: '它一早在「' + first.sceneName + '」' + first.kindName + '：' + first.text }
  }
  // —— 午间：在家看此刻，出门看沿途播报。
  if (away) {
    const bulletin = travel.bulletinFor(travelState, { date, petName })
    const destName = travel.DESTINATIONS.find(d => d.id === travelState.trip.destId)?.name || '远方'
    content.midday = { headline: '它在去「' + destName + '」的路上',
      text: bulletin ? bulletin.text : '明信片还在路上——它安顿下来就会寄。' }
  } else {
    const def = RITUALS[1]
    const atMin = minutes >= def.fromMin && minutes < def.toMin ? minutes : 13 * 60
    const act = autolife.activityAt(schedule, atMin)
    content.midday = { headline: '它此刻正在' + act.kindName, text: act.text }
  }
  // —— 晚间：今天到的明信片优先，没卡就翻它这一天的代表格；收尾是说晚安。
  const card = (collection || []).find(e => e && e.kind === 'postcard' && e.date === date)
  if (card) {
    content.evening = { headline: '今天有一张明信片到家了', text: card.text }
  } else if (away) {
    content.evening = { headline: '它在外面过夜，日子记在路上了',
      text: '等它回来，明信片和纪念品都会收进手帐——睡前在心里跟它说声晚安吧。' }
  } else {
    const stream = autolife.streamFor(schedule)
    const pickBlock = stream.find(e => e.kind === 'discover') || stream[stream.length - 1]
    content.evening = { headline: '它的一天，都记在手帐里了',
      text: pickBlock.time + ' ' + pickBlock.text + ' 睡前跟它说声晚安吧。' }
  }
  const rituals = RITUALS.map(def => {
    const status = statusFor(def, minutes, doneFlags[def.id])
    return { ...def, status, statusLabel: STATUS_LABELS[status],
      headline: content[def.id].headline, text: content[def.id].text }
  })
  const current = rituals.find(r => r.status === 'now') || rituals.find(r => r.status === 'later')
  return { date, rituals, currentId: current ? current.id : null,
    rhythm: rhythmFor({ rosterId, petKey, petName, personaType, date, minutes, travelState }) }
}

const api = { RITUALS, STATUS_LABELS, PARTS, stackFor, rhythmFor, checkRhythm }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).ritual = api
})()
