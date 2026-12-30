;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const lifeStage = commonJS ? require('./life_stage') : globalThis.DailyAvatar.lifeStage
const memory = commonJS ? require('./memory') : globalThis.DailyAvatar.memory

// 生命阶段正式接线第一步（适配层）：把真实账本里的记录，翻成
// shared/life_stage.js 能直接消费的共同经历口径，再提供入口。
//
// 为什么要这一层：life_stage 本体只认它合同里的事件形状（见其
// 文件头），而真实记录散在三处账本里，形状各不相同——
//   宝物      —— treasure 留下的收藏条目（kind='treasure'），
//                经 memory 沉淀后是 bring＋detail.kind='treasure'；
//   游历归来  —— 游历带回的见闻，经 memory 沉淀后是 bring＋
//                detail.kind='travel'（分身游历汇回也是同一口径，
//                汇回之前攒着的记录还不算，要等汇回入记忆才算）；
//   好友结伴  —— petlink 的共同经历，经 memory 沉淀后是
//                type='link'（原始条目形状是 {date, title, text}）。
// 本层只做翻译，不改判定：阶段怎么算、到了哪一段、呈现什么，
// 全部仍由 life_stage 本体说了算；本层不自己读账本文件、不落盘、
// 不接界面。真实记录里对不上的，一律不算数（计 0），不新造计数面。
//
// 只增不减经本层仍成立：stageForPet 是纯算，advanceForPet 走
// life_stage.advance 的合段——已到的段是地板，记录变短、隔久
// 回来，都拉不回去。本层没有任何收费或跳段的入口：日子是过
// 出来的，买不到。

function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date)
    throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}
function validDate(date) {
  if (typeof date !== 'string') return false
  const ms = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date
}

// —— 单条翻译：真实记录 → 规范事件（或 null＝不算数） ——
// 规范事件恰是 life_stage.kindOf 认的那三种形状：
//   宝物      { type:'bring', detail:{ kind:'treasure' } }
//   游历归来  { type:'bring', detail:{ kind:'travel' } }
//   好友结伴  { type:'link',  detail:{} }
// 返回时带上 date 与来源注记（wireKind／from），life_stage 计数
// 只看 type 与 detail.kind，多出的注记字段不影响它的判定。
function kindOfRecord(record) {
  if (!record || typeof record !== 'object') return null
  const detailKind = record.detail && record.detail.kind
  // 已沉淀的 memory 事件与原始收藏条目共用这两条（与本体同源）。
  if (detailKind === 'treasure' || record.kind === 'treasure') return 'treasure'
  if (detailKind === 'travel' || record.kind === 'travel') return 'travel_return'
  // petlink 原始条目：dayLines 形状带 kind='petlink'，账本条目
  // 带 sceneName／summary，journalEntries 形状只有 title＋text，
  // 由 collectRecords 的来源通道标明，不在这里靠猜。
  if (record.kind === 'petlink' || record.type === 'petlink') return 'companion_outing'
  if (record.type === 'link') return 'companion_outing'
  // 本体旧口径保留：bring 且没有任何 detail.kind 的，算游历归来。
  // 注意顺序——detail.kind 是别的值（story／object／postcard／
  // souvenir／milestone 等）时走不到这里，那些都不算共同经历。
  if (record.type === 'bring' && !detailKind) return 'travel_return'
  return null
}

const CANONICAL = {
  treasure: () => ({ type: 'bring', detail: { kind: 'treasure' } }),
  travel_return: () => ({ type: 'bring', detail: { kind: 'travel' } }),
  companion_outing: () => ({ type: 'link', detail: {} })
}

function normalizeRecord(record, from) {
  const kind = kindOfRecord(record)
  if (!kind) return null
  const base = CANONICAL[kind]()
  return { ...base, date: validDate(record.date) ? record.date : null,
    wireKind: kind, from: from || record.from || 'record' }
}

// 一条记录的稳定身份：有身份字段才谈去重（同一件宝物既以原始
// 收藏条目出现、又以 memory 沉淀事件出现时，只算一件）；纯
// 本体形状的匿名事件没有身份，不去重、逐条照算。
function identityOf(record, kind) {
  if (!record || typeof record !== 'object') return null
  const detail = record.detail || {}
  const name = detail.name || record.name || null
  const text = record.quote || record.text || null
  const title = detail.title || record.title || null
  // 宝物先认日期＋名字：memory 沉淀会丢掉 treasureId，只剩这两样，
  // 原始条目与沉淀事件必须落到同一个身份上，才不会双计。
  if (kind === 'treasure' && name) return kind + '|' + (record.date || '') + '|' + name
  if (record.treasureId || detail.treasureId)
    return kind + '|treasureId|' + (record.treasureId || detail.treasureId)
  if (kind === 'travel_return' && (name || text))
    return kind + '|' + (record.date || '') + '|' + (name || '') + '|' + (text || '')
  if (kind === 'companion_outing' && (title || text))
    return kind + '|' + (record.date || '') + '|' + (title || '') + '|' + (text || '')
  if (record.id && (name || text || title))
    return kind + '|id|' + record.id
  return null
}

function normalizeRecords(records, from) {
  const out = []
  const seen = new Set()
  for (const record of records || []) {
    const ev = normalizeRecord(record, from)
    if (!ev) continue
    const identity = identityOf(record, ev.wireKind)
    if (identity) {
      if (seen.has(identity)) continue
      seen.add(identity)
    }
    out.push(ev)
  }
  return out
}

// —— 账本包翻译：吃数组，或吃一份账本包对象 ——
// 账本包字段（全部可选）：memoryEvents／events（已沉淀事件）、
// collection（原始收藏）、treasures（原始宝物条目）、
// petlinkEntries／journalEntries（petlink 原始条目）、
// history／chatFacts（与上面几项一起经 memory.eventsFrom 沉淀）。
// 同一件经两条通道进来，按稳定身份去重，只算一次。
function collectRecords(input) {
  if (!input) return []
  if (Array.isArray(input)) return normalizeRecords(input, 'array')
  const out = []
  const seen = new Set()
  const addAll = (records, from) => {
    for (const record of records || []) {
      const ev = normalizeRecord(record, from)
      if (!ev) continue
      const identity = identityOf(record, ev.wireKind)
      if (identity) {
        if (seen.has(identity)) continue
        seen.add(identity)
      }
      out.push(ev)
    }
  }
  addAll(input.memoryEvents, 'memory')
  addAll(input.events, 'memory')
  addAll(input.treasures, 'treasure')
  // 原始收藏：只有宝物与游历两类 kind 算数，其余 kind 在
  // normalizeRecord 里自然落空；gift／visit 来源的条目不是它
  // 和主人的共同经历（与 memory 沉淀口径一致），先剔除。
  addAll((input.collection || []).filter(e => e && e.source !== 'gift' && e.source !== 'visit'),
    'collection')
  // petlink 原始条目：journalEntries 形状 {date, title, text}
  // 本身没有 type／kind 标记——通道即口径，进这条通道的都按
  // 好友结伴翻译；dayLines 形状带 kind='petlink' 与 date 缺失，
  // 也走这条通道（date 记 null，计数不看日期）。
  const petlinkRaw = [...(input.petlinkEntries || []), ...(input.journalEntries || [])]
  for (const entry of petlinkRaw) {
    if (!entry || typeof entry !== 'object') continue
    const marked = entry.type || entry.kind ? entry
      : { ...entry, type: 'link' }
    const ev = normalizeRecord(marked, 'petlink')
    if (!ev) continue
    const identity = identityOf(marked, ev.wireKind)
    if (identity) {
      if (seen.has(identity)) continue
      seen.add(identity)
    }
    out.push(ev)
  }
  addAll(input.petlinkChats, 'petlink')
  addAll(input.petlinkOutings, 'petlink')
  // 照料史等原始账本：先经 memory 的既有沉淀口径归一，再翻译。
  // 沉淀只吃它认的四源，这里把包里已给的 collection 与
  // petlinkEntries 一并喂入，与单独传 memoryEvents 等价。
  if (input.history || input.chatFacts) {
    const derived = memory.eventsFrom({
      history: input.history || [],
      collection: input.collection || [],
      chatFacts: input.chatFacts || [],
      petlinkEntries: petlinkRaw
    })
    addAll(derived, 'memory')
  }
  return out
}

function countSharedEvents(records) {
  return lifeStage.countSharedEvents(collectRecords(records))
}

// —— 相处天数：口径优先级写死 ——
// 1) pet.daysTogether（调用方既有 days 口径）；
// 2) pet.adoptDate（或 adoptedDate／startDate）到 date 的自然日差
//    ——中间没打开的日子照样是日子本身；
// 3) pet.days（derivePet 的既有 days 口径）。
// 三样都没有就抛 TypeError，与本体缺日子时的口径一致。
function daysForPet(pet, date) {
  const p = pet || {}
  if (Number.isFinite(p.daysTogether)) return { days: p.daysTogether, source: 'daysTogether' }
  const adopt = p.adoptDate || p.adoptedDate || p.startDate || null
  if (adopt) {
    if (!date) throw new TypeError('需要 date 才能按 adoptDate 算相处天数')
    return { days: dayNumber(date) - dayNumber(adopt), source: 'adoptDate' }
  }
  if (Number.isFinite(p.days)) return { days: p.days, source: 'pet.days' }
  throw new TypeError('需要 daysTogether 或 adoptDate＋date 或 days')
}

function styleOf(pet) {
  const p = pet || {}
  return p.personalityStyle || p.style || p.feedbackStyle || null
}

// —— wire 层入口 ——
// 给一只宠物、一份真实记录（数组或账本包）、一个日期，返回
// 本体 phaseFor 的全部字段，外加翻译后的事件清单、天数来源与
// 这一段的呈现（有性格口径时）。pet 上可带 phaseId／
// lifeStageState.phaseId 作为已到的段：stageForPet 只做纯算并
// 如实报告，合段守地板是 advanceForPet 的事，两者不混。
function stageForPet(pet, records, date) {
  const when = typeof date === 'string' ? date : (date && date.date) || (pet && pet.date) || null
  const events = collectRecords(records)
  const { days, source } = daysForPet(pet, when)
  const result = lifeStage.phaseFor({ daysTogether: days, events })
  const style = styleOf(pet)
  return { ...result, daysSource: source, events,
    presentation: lifeStage.presentationFor(style, result.phaseId) }
}

// 带状态的推进入口：状态形状与本体一致（{ phaseId }），可直接
// 传 pet.lifeStageState 或 pet.phaseId 组成的状态；返回的 state
// 永远是已存段与新算段里更靠后的那一段。
function advanceForPet(state, pet, records, date) {
  const when = typeof date === 'string' ? date : (date && date.date) || (pet && pet.date) || null
  const events = collectRecords(records)
  const { days, source } = daysForPet(pet, when)
  const start = state || (pet && pet.lifeStageState) ||
    (pet && pet.phaseId ? { phaseId: pet.phaseId } : undefined)
  const out = lifeStage.advance(start, { daysTogether: days, events })
  const style = styleOf(pet)
  return { ...out, daysSource: source, events,
    presentation: lifeStage.presentationFor(style, out.phaseId) }
}

function presentationForPet(pet, records, date) {
  return stageForPet(pet, records, date).presentation
}

const api = { kindOfRecord, normalizeRecord, normalizeRecords,
  collectRecords, countSharedEvents, daysForPet, stageForPet,
  advanceForPet, presentationForPet }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).lifeStageWire = api
})()
