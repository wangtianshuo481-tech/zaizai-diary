;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const memory = commonJS ? require('./memory') : (globalThis.DailyAvatar || {}).memory
const journal = commonJS ? require('./journal') : (globalThis.DailyAvatar || {}).journal
const storyApi = commonJS ? require('./story') : (globalThis.DailyAvatar || {}).story

// 主人互动故事线（IP 平台 W4，线 B）：只属于「这一位主人 × 这一只宠物」的
// 互动故事。它不是 IP 方供稿的正传（线 A，shared/story.js），而是两个人
// 一起过出来的日子被故事化聚合后的时间线——素材只来自这对主宠自己的
// 账本：照料、结伴、游历带回、纪念，全是既有账本里真实发生过的事。
//
// 铁律（写死）：
//   1. 不编造：每条条目的正文逐字来自账本原文——memory 事件的 quote
//      （话术原句/主人亲口答的话/带回物与纪念原文/petlink 账本摘要）、
//      journal 手帐条目的 title/text、petlink 共同记忆的 title/text。
//      本模块只做聚合、去重、排序与来源标注，不生产任何事实句；
//      无原句的照料类事件（陪玩/喂食/摸头）只落结构化事实（玩法名/
//      动作名/次数，照账本数），正文留空由呈现层按事实拼，不许在本层
//      编一句「那天它很开心」式的话出来。
//   2. 不可迁移、不可买卖：时间线是 (ownerId, petKey) 的纯派生函数，
//      条目自带 ownerId/petKey 与 transferable=false；本模块没有任何
//      导出/转让/交易入口，store 读取口只读当前账号自己的账本——
//      别人打开同一只角色的页面，也看不到这一对的故事。
//   3. 不进付费墙、不做关系估值：入参带付费字段直接抛错（与 story.js
//      同一张 FORBIDDEN_KEYS）；条目结构里不存在亲密度/关系分/等级
//      类字段——共同经历只按时间排，不折算成数值呈现。
//
// 三源口径（GAPMAP W4）：
//   memory —— memory.eventsFrom 沉淀的记忆事件（回提素材层）；
//   journal —— journal.buildJournal 的手帐条目（回放叙事层）；
//   petlink —— petlink.journalEntries 的共同记忆原文（好友结伴层）。
//   同一件事在多源出现时按（日期＋正文）合并为一条，sources 逐源登记
//   （溯源不丢），不重复计数——例如 petlink 结伴原文会同时出现在
//   petlink 源、journal 的 petlink 条目与 memory 的 link 事件里，只算一条。
//
// 与线 A 的关系：combinedView 把线 A 已解锁分集（按解锁日）与线 B 条目
// 合成一条按日排序的视图，每项强制带 line: 'A' | 'B'，两线在角色页与
// 小屋分开呈现、互不冒充：线 A 是 IP 的故事，全网同进度；线 B 是
// 「我们的故事」，只长在这一对主宠身上，换个主人就是空的。

const FORBIDDEN_KEYS = storyApi ? storyApi.FORBIDDEN_KEYS
  : ['price', 'priceCents', 'paid', 'paywall', 'unlockPrice', 'cost', 'fee', 'accelerate', 'skipPrice']
const KIND_TITLES = {
  words: '记在小本本上的一句话',
  play: '一起玩的这一天',
  care: '你照顾它的这一天',
  bring: '它带回来的东西',
  link: '和好朋友的共同经历',
  stage: '值得记下的日子'
}

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function validDate(date) {
  if (typeof date !== 'string') return false
  const ms = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date
}
function assertNoForbidden(input, where) {
  if (!input || typeof input !== 'object') return
  for (const k of FORBIDDEN_KEYS) {
    if (k in input) throw new Error(where + '不许带付费字段「' + k + '」：主人互动故事不进付费墙（SPEC_V3 §9.4）')
  }
}

// —— 单源归一 ——
// memory 事件 → 条目：quote 逐字保留；无 quote 的事件只落 facts（照账本数）。
function fromMemoryEvent(event) {
  if (!event || !validDate(event.date)) return null
  return {
    date: event.date,
    kind: event.type,
    title: KIND_TITLES[event.type] || '共同经历',
    text: event.quote || null,
    quote: event.quote || null,
    facts: event.quote ? null : (event.detail || null),
    sources: [{ source: 'memory', ref: event.id }]
  }
}
// journal 条目 → 条目：title/text 逐字保留；'life' 是它自己过的日子
// （autolife 底噪，不是共同经历），不入线 B。
function fromJournalEntry(entry) {
  if (!entry || !validDate(entry.date) || entry.kind === 'life') return null
  const ref = 'j_' + hash(entry.date + '|' + entry.kind + '|' + (entry.title || '') + '|' + (entry.text || '')).toString(36)
  return {
    date: entry.date,
    kind: entry.kind,
    title: entry.title || '共同经历',
    text: entry.text || null,
    quote: null,
    facts: entry.cause ? { cause: entry.cause } : null,
    sources: [{ source: 'journal', ref }]
  }
}
// petlink 共同记忆 → 条目：title/text 是账本摘要原文，逐字保留。
function fromPetlinkEntry(entry) {
  if (!entry || !validDate(entry.date) || !entry.text) return null
  const ref = 'p_' + hash(entry.date + '|' + (entry.title || '') + '|' + entry.text).toString(36)
  return {
    date: entry.date,
    kind: 'link',
    title: entry.title || '和好朋友的共同经历',
    text: entry.text,
    quote: entry.text,
    facts: null,
    sources: [{ source: 'petlink', ref }]
  }
}

function entryIdentity(entry) {
  return entry.ownerId + '|' + entry.petKey + '|' + entry.date + '|' + entry.kind + '|' +
    entry.sources.map(s => s.source + ':' + s.ref).sort().join(',')
}

// —— 聚合：三源 → 线 B 时间线（确定性、幂等、按日升序） ——
// 入参 bundle 与 store 账本包同形：{ history, collection, chatFacts,
// petlinkEntries }；也可直接给已算好的 { memoryEvents, journalEntries }
// （store 走预计算路径时用）。journalEntries 缺省时由 bundle 现算手帐
// （需要 petName/rosterId/personaType 拼 journal 的 account 形状）。
function buildTimeline(opts = {}) {
  assertNoForbidden(opts, '主人互动故事')
  const { ownerId, petKey, petName, rosterId, personaType,
    history = [], collection = [], chatFacts = [], petlinkEntries = [],
    memoryEvents = null, journalEntries = null } = opts
  if (!ownerId) throw new TypeError('线 B 时间线必须指明主人（ownerId）')
  if (!petKey) throw new TypeError('线 B 时间线必须指明宠物（petKey）')
  const memEvents = memoryEvents || memory.eventsFrom({ history, collection, chatFacts, petlinkEntries })
  let jEntries = journalEntries
  if (!jEntries) {
    const account = { illustrated: { cubName: petName || '小家伙', libraryId: rosterId || null },
      pet: { history, collection, chatMemory: { facts: chatFacts }, personaType: personaType || null },
      _petlink: petlinkEntries }
    jEntries = journal.buildJournal(account).entries
  }
  const raw = []
  for (const e of petlinkEntries || []) { const r = fromPetlinkEntry(e); if (r) raw.push(r) }
  for (const e of memEvents || []) { const r = fromMemoryEvent(e); if (r) raw.push(r) }
  for (const e of jEntries || []) { const r = fromJournalEntry(e); if (r) raw.push(r) }
  // 合并：同日同正文只算一条，sources 逐源登记（溯源不丢）；无正文的
  // 事实条目（陪玩/照料）按自身来源身份独立成条，不与别条合并。
  const entries = []
  const byText = new Map()
  for (const r of raw) {
    const key = r.text ? r.date + '|' + r.text : null
    const existing = key ? byText.get(key) : null
    if (existing) {
      for (const s of r.sources) {
        if (!existing.sources.some(x => x.source === s.source && x.ref === s.ref)) existing.sources.push(s)
      }
      if (!existing.quote && r.quote) existing.quote = r.quote
      continue
    }
    const entry = { ...r, line: 'B', ownerId, petKey, transferable: false }
    entry.id = 'our_' + hash(entryIdentity(entry)).toString(36)
    entries.push(entry)
    if (key) byText.set(key, entry)
  }
  entries.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
  return entries
}

// 归属判定：条目只属于它长出来的那一对主宠——换主人、换宠物都不是同一条线。
function belongsTo(entry, { ownerId, petKey } = {}) {
  return !!entry && entry.ownerId === ownerId && entry.petKey === petKey && entry.transferable === false
}

// —— 与线 A 合并视图（呈现层用）：两线同列一表、逐项标 line ——
// 线 A 只收已解锁分集（未解锁集不进合并视图，防把未发布供稿当已发生
// 的故事；线 A 的完整分集面仍归 story.storylineView 管）。
function combinedView(opts = {}) {
  assertNoForbidden(opts, '合并故事视图')
  const { storyline, date, timeline = [] } = opts
  const items = []
  if (storyline) {
    for (const ep of storyApi.unlockedEpisodes(storyline, date)) {
      items.push({ line: 'A', date: storyApi.unlockDateOf(storyline, ep.seq),
        seq: ep.seq, title: ep.title, text: ep.points, sceneId: ep.sceneId || null,
        id: 'linea_' + storyline.id + '_' + ep.seq })
    }
  }
  for (const e of timeline || []) items.push({ ...e, line: 'B' })
  items.sort((a, b) => a.date.localeCompare(b.date) ||
    (a.line === b.line ? 0 : a.line === 'A' ? -1 : 1) ||
    ((a.seq || 0) - (b.seq || 0)) || String(a.id).localeCompare(String(b.id)))
  return { date, items,
    counts: { a: items.filter(i => i.line === 'A').length, b: items.filter(i => i.line === 'B').length } }
}

const api = { FORBIDDEN_KEYS, KIND_TITLES, buildTimeline, belongsTo, combinedView,
  fromMemoryEvent, fromJournalEntry, fromPetlinkEntry }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).ourstory = api
})()
