;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const chartApi = commonJS ? require('./chart') : (globalThis.DailyAvatar || {}).chart
const ipApi = commonJS ? require('./ip') : (globalThis.DailyAvatar || {}).ip
const profiles = commonJS ? require('./profiles') : (globalThis.DailyAvatar || {}).profiles
const autolife = commonJS ? require('./autolife') : (globalThis.DailyAvatar || {}).autolife

// 故事引擎 v1（IP 平台 W3，线 A：IP 自有故事线）：分集正传的唯一口径源。
//
// 结构口径（IP_PLATFORM_GAPMAP W3／PRODUCT_DEFINITION_V2）：
//   故事线挂在 IP 维度下、落在某个角色身上：
//   Storyline = { id, ipId, characterRef, title, synopsis, status,
//                 startDate, episodes[], pendingSupply, supply, createdAt, updatedAt }
//   characterRef 与 ip.js 同口径：'roster:<rosterId>'（名册角色）或
//   'work:<workId>'（榜上参赛角色件）。一个角色至多一条线 A 故事线。
//   Episode = { seq, title, points, sceneId }——解锁日不落账存字段，
//   由 startDate + (seq-1) 天纯函数推导：改开始日即全线平移，不许逐集写日期。
//
// 推进器口径（写死）：
//   按天解锁、全网同进度、确定性——unlockedCount 只吃 (storyline, date)，
//   不吃用户、不吃领养关系、不吃任何付费状态；同一角色的所有领养者在
//   同一天看到同一集。错过可补看：已解锁的集永远可读，解锁只增不减。
//   没有任何「加速解锁」入口：本模块不存在按次/按钱推进的函数。
//
// 收费红线（SPEC_V3 §9.4，与 paywall.js 同源）：
//   故事内容是情感内容，不进付费墙、不锁集、不卖加速——建线与供稿入参
//   里出现价格/付费类字段直接抛错（FORBIDDEN_KEYS），分集对象上结构性
//   不存在价格字段。推进节奏只由日历决定。
//
// 供稿口径：
//   IP 方按集供稿，结构化文本格式见 parseSupply 的注释（单一正本）。
//   导入是原子的：任一行校验不过，整批不落账并回报逐行错误。
//   已存在的集不许覆盖（seq 必须从现有集数+1 连续接上），防误改已发布集。
//   本模块不生产故事正文：示范 IP 只建「待供稿」空槽（title/synopsis 为
//   null、episodes 为空、pendingSupply=true），正文等 IP 方供稿。

const TITLE_MAX = 40
const SYNOPSIS_MAX = 600
const EPISODE_TITLE_MAX = 40
const POINTS_MAX = 2000
const IMPORT_MAX_EPISODES = 200
const PENDING_SUPPLY_LABEL = '故事待供稿'
const FORBIDDEN_KEYS = ['price', 'priceCents', 'paid', 'paywall', 'unlockPrice', 'cost', 'fee', 'accelerate', 'skipPrice']

function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}
function addDays(date, n) {
  return new Date((dayNumber(date) + n) * 86400000).toISOString().slice(0, 10)
}
function cleanText(value, max, label) {
  if (typeof value !== 'string') throw new TypeError(label + '须为文字')
  const v = value.trim()
  if (!v) throw new Error('先写' + label + '再提交')
  if (Array.from(v).length > max) throw new Error(label + '最多 ' + max + ' 字')
  return v
}
function optText(value, max, label) {
  if (value == null || value === '') return null
  return cleanText(value, max, label)
}
function assertNoForbidden(input, where) {
  if (!input || typeof input !== 'object') return
  for (const k of FORBIDDEN_KEYS) {
    if (k in input) throw new Error(where + '不许带付费字段「' + k + '」：故事内容不进付费墙、不卖加速（SPEC_V3 §9.4）')
  }
}

function ensureStory(chart) {
  chartApi.ensureChart({ chart })
  if (!Array.isArray(chart.storylines)) chart.storylines = []
  return chart.storylines
}
function getStoryline(chart, storylineId) {
  const s = (chart.storylines || []).find(x => x.id === storylineId)
  if (!s) throw new Error('故事线不存在')
  return s
}
function findStoryline(chart, storylineId) {
  return (chart.storylines || []).find(x => x.id === storylineId) || null
}
function characterRefOf(ref) {
  if (typeof ref === 'string' && /^(roster|work):.+/.test(ref)) return ref
  if (!ref || typeof ref !== 'object') throw new TypeError('角色引用无效')
  if (ref.kind === 'roster' && ref.id) return 'roster:' + ref.id
  if (ref.kind === 'work' && ref.id) return 'work:' + ref.id
  throw new RangeError('角色引用须为 roster 或 work')
}
function storylineFor(chart, characterRef) {
  const key = characterRefOf(characterRef)
  return (chart.storylines || []).find(x => x.characterRef === key) || null
}
function storylinesOfIp(chart, ipId) {
  return (chart.storylines || []).filter(x => x.ipId === ipId)
}

// 建故事线：只建结构与排期，正文（分集）只能经供稿导入进来。
// episodes 初始为空、pendingSupply=true——「有线无稿」是如实状态，不是缺陷。
function createStoryline(chart, { ipId, ref, workId, rosterId, title, synopsis, startDate, at } = {}) {
  ensureStory(chart)
  assertNoForbidden(arguments[1] || {}, '故事线')
  const characterRef = ref ? characterRefOf(ref)
    : workId ? 'work:' + workId
    : rosterId ? 'roster:' + rosterId
    : (() => { throw new RangeError('故事线须指明角色（work 或 roster）') })()
  let ip = null
  if (characterRef.startsWith('work:')) {
    const w = chartApi.getWork(chart, characterRef.slice(5))
    if (ipId && w.ipId && w.ipId !== ipId) throw new Error('角色所属 IP 与指定 IP 不一致')
    if (!ipId) ipId = w.ipId || null
  }
  if (ipId) ip = ipApi.getIp(chart, ipId)
  if (storylineFor(chart, characterRef)) throw new Error('该角色已有一条故事线')
  if (startDate != null && startDate !== '') dayNumber(startDate) // 格式校验
  const t = at || new Date().toISOString()
  const storyline = {
    id: chartApi.nextId(chart, 'story'),
    ipId: ipId || null,
    characterRef,
    title: optText(title, TITLE_MAX, '故事线标题'),
    synopsis: optText(synopsis, SYNOPSIS_MAX, '故事大纲'),
    status: 'pending_supply',
    startDate: startDate || null,
    episodes: [],
    pendingSupply: true,
    supply: null,
    createdAt: t, updatedAt: t
  }
  chart.storylines.push(storyline)
  return storyline
}

// 示范 IP 供稿位：给官方示范 IP 的门面角色（卷卷）建一条空故事线——
// 只留结构与「待供稿」标记，标题/大纲/正文一律不代写（不许编造）。
// 幂等：槽已存在直接返回。示范 IP 未建时抛错（先跑 W1 attachDemoIp）。
function ensureDemoStorySlot(chart, { rosterId = 'juanjuan', at } = {}) {
  ensureStory(chart)
  const existing = storylineFor(chart, 'roster:' + rosterId)
  if (existing) return { storyline: existing, created: false }
  const demo = (chart.ips || []).find(x => x.name === ipApi.DEMO_IP.name && x.rightsHolder === ipApi.DEMO_IP.rightsHolder)
  if (!demo) throw new Error('示范 IP 尚未建立，先执行 attachDemoIp')
  const storyline = createStoryline(chart, { ipId: demo.id, rosterId, at })
  return { storyline, created: true }
}

// —— 供稿导入 ——
// 结构化文本格式（单一正本，IP 方按此供稿）：
//
//   # 故事线标题：<标题，可选；与既有标题冲突即报错>
//   开始日：2027-01-05            （可选；未给则沿用故事线既有开始日）
//   完结：是                      （可选；整线供完时标）
//   ## 第1集 <集标题>
//   场景：beach_sunset                   （可选；场景 id 或场景中文名，须在场景表内）
//   要点：<本集正文要点，可多行>
//   ---
//   ## 第2集 <集标题>
//   ……
//
// 规则：集序号必须从（现有集数+1）起连续递增、不许跳号/重号/覆盖旧集；
// 每集须有标题与要点；「---」是集间分隔（可有可无，下一集标题行自动收口）。
function sceneIdOf(value) {
  if (value == null || value === '') return null
  const v = String(value).trim()
  const names = (profiles && profiles.SCENE_NAMES) || {}
  if (names[v]) return v
  for (const [id, name] of Object.entries(names)) if (name === v) return id
  throw new Error('场景不在场景表内：' + v)
}
function parseSupply(text) {
  if (typeof text !== 'string' || !text.trim()) throw new TypeError('供稿文本为空')
  const meta = { title: null, startDate: null, completed: false }
  const episodes = []
  const errors = []
  let cur = null
  const flush = () => { if (cur) { episodes.push(cur); cur = null } }
  const lines = text.split(/\r?\n/)
  lines.forEach((raw, i) => {
    const lineNo = i + 1
    const line = raw.trim()
    if (!cur && line.startsWith('# ') && !line.startsWith('## ')) {
      const m = line.match(/^#\s*故事线标题[:：]\s*(.+)$/)
      if (m) meta.title = m[1].trim()
      return
    }
    if (!cur && /^开始日[:：]/.test(line)) {
      const v = line.replace(/^开始日[:：]\s*/, '')
      try { dayNumber(v); meta.startDate = v } catch { errors.push({ line: lineNo, message: '开始日应为 YYYY-MM-DD' }) }
      return
    }
    if (!cur && /^完结[:：]/.test(line)) { meta.completed = /是|yes|true/i.test(line); return }
    const head = line.match(/^##\s*第\s*(\d+)\s*集\s*(.*)$/)
    if (head) {
      flush()
      cur = { seq: Number(head[1]), title: (head[2] || '').trim(), sceneId: null, pointsLines: [], line: lineNo }
      return
    }
    if (line === '---') { flush(); return }
    if (!cur) {
      if (line) errors.push({ line: lineNo, message: '正文出现在分集标题之前' })
      return
    }
    const scene = line.match(/^场景[:：]\s*(.+)$/)
    if (scene) {
      try { cur.sceneId = sceneIdOf(scene[1]) } catch (e) { errors.push({ line: lineNo, message: e.message }) }
      return
    }
    const pts = line.match(/^要点[:：]\s*(.*)$/)
    if (pts) { if (pts[1]) cur.pointsLines.push(pts[1]); return }
    if (line) cur.pointsLines.push(line)
  })
  flush()
  return { meta, episodes, errors }
}

function importSupply(chart, { storylineId, text, at } = {}) {
  const storyline = getStoryline(chart, storylineId)
  const { meta, episodes, errors } = parseSupply(text)
  if (meta.title != null) {
    try {
      const t = cleanText(meta.title, TITLE_MAX, '故事线标题')
      if (storyline.title && storyline.title !== t) errors.push({ line: 1, message: '供稿标题与故事线既有标题不一致' })
    } catch (e) { errors.push({ line: 1, message: e.message }) }
  }
  if (!episodes.length && !errors.length) errors.push({ line: 1, message: '供稿里没有分集' })
  if (episodes.length > IMPORT_MAX_EPISODES) errors.push({ line: 1, message: '单次供稿最多 ' + IMPORT_MAX_EPISODES + ' 集' })
  const base = storyline.episodes.length
  episodes.forEach((ep, idx) => {
    const want = base + idx + 1
    if (ep.seq !== want) errors.push({ line: ep.line, message: '集序号应从第 ' + (base + 1) + ' 集连续接上，本集写的是第 ' + ep.seq + ' 集' })
    if (!ep.title) errors.push({ line: ep.line, message: '第 ' + ep.seq + ' 集缺标题' })
    else if (Array.from(ep.title).length > EPISODE_TITLE_MAX) errors.push({ line: ep.line, message: '集标题最多 ' + EPISODE_TITLE_MAX + ' 字' })
    const points = ep.pointsLines.join('\n').trim()
    if (!points) errors.push({ line: ep.line, message: '第 ' + ep.seq + ' 集缺要点' })
    else if (Array.from(points).length > POINTS_MAX) errors.push({ line: ep.line, message: '要点最多 ' + POINTS_MAX + ' 字' })
    ep.points = points
  })
  if (errors.length) {
    const err = new Error('供稿校验未过（' + errors.length + ' 处），整批未导入')
    err.code = 'supply_invalid'
    err.errors = errors
    throw err
  }
  // 校验全过才落账（原子）：标题/开始日补登记，分集按序追加。
  if (meta.title && !storyline.title) storyline.title = meta.title
  if (meta.startDate && !storyline.startDate) storyline.startDate = meta.startDate
  for (const ep of episodes) {
    storyline.episodes.push({ seq: ep.seq, title: ep.title, points: ep.points, sceneId: ep.sceneId || null })
  }
  storyline.pendingSupply = false
  storyline.status = meta.completed ? 'completed' : 'serializing'
  const t = at || new Date().toISOString()
  storyline.supply = { importedAt: t, episodesTotal: storyline.episodes.length, lastBatch: episodes.length }
  storyline.updatedAt = t
  return { storyline, imported: episodes.length }
}

// —— 推进器（纯函数，确定性） ——
function unlockDateOf(storyline, seq) {
  if (!storyline || !storyline.startDate) return null
  return addDays(storyline.startDate, seq - 1)
}
function unlockedCount(storyline, date) {
  if (!storyline || !storyline.startDate || !storyline.episodes.length) return 0
  const diff = dayNumber(date) - dayNumber(storyline.startDate)
  if (diff < 0) return 0
  return Math.min(diff + 1, storyline.episodes.length)
}
function episodeState(storyline, seq, date) {
  if (!storyline || seq < 1 || seq > storyline.episodes.length) return 'missing'
  if (seq > unlockedCount(storyline, date)) return 'locked'
  return unlockDateOf(storyline, seq) === date ? 'today' : 'available'
}
function unlockedEpisodes(storyline, date) {
  const n = unlockedCount(storyline, date)
  return storyline.episodes.slice(0, n)
}
function todayEpisode(storyline, date) {
  const n = unlockedCount(storyline, date)
  if (!n) return null
  const ep = storyline.episodes[n - 1]
  return ep && unlockDateOf(storyline, ep.seq) === date ? ep : null
}
function progressFor(storyline, date) {
  const total = storyline ? storyline.episodes.length : 0
  const unlocked = unlockedCount(storyline, date)
  const today = todayEpisode(storyline, date)
  return { total, unlocked, locked: total - unlocked,
    todaySeq: today ? today.seq : null,
    finished: total > 0 && unlocked >= total,
    nextUnlockDate: total > unlocked && storyline.startDate ? unlockDateOf(storyline, unlocked + 1) : null,
    started: unlocked > 0 }
}

// —— 已读进度（按用户一份 reads 对象：{ [characterRef]: { seqs, updatedAt } }） ——
// 已读只是用户自己的书签：不影响解锁、不影响他人、不产生任何计数权益。
function markRead(reads, { storyline, seq, date, at } = {}) {
  if (!reads || typeof reads !== 'object') throw new TypeError('reads 须为对象')
  const state = episodeState(storyline, seq, date)
  if (state === 'missing') throw new Error('这一集不存在')
  if (state === 'locked') throw new Error('这一集还没解锁，到了日子自然能看（不许付费加速）')
  const key = storyline.characterRef
  const entry = reads[key] || (reads[key] = { seqs: [], updatedAt: null })
  if (!entry.seqs.includes(seq)) { entry.seqs.push(seq); entry.seqs.sort((a, b) => a - b) }
  entry.updatedAt = at || new Date().toISOString()
  return entry
}
function readProgress(reads, { storyline, date } = {}) {
  const p = progressFor(storyline, date)
  const entry = (reads && reads[storyline.characterRef]) || { seqs: [] }
  const readSeqs = entry.seqs.filter(s => s <= p.unlocked)
  const pendingReadSeqs = []
  for (let s = 1; s <= p.unlocked; s++) if (!entry.seqs.includes(s)) pendingReadSeqs.push(s)
  return { ...p, read: readSeqs.length, readSeqs,
    pendingRead: pendingReadSeqs.length, pendingReadSeqs,
    lastReadSeq: readSeqs.length ? Math.max(...readSeqs) : 0,
    hasNewToday: p.todaySeq != null && !entry.seqs.includes(p.todaySeq) }
}

// 对外呈现：未解锁的集只露序号/标题/解锁日（要点不露，防剧透兼防把
// 未到日的供稿当已发布内容）；已解锁的集全量呈现并带已读标记。
function publicEpisode(storyline, ep, date, readSeqs = []) {
  const state = episodeState(storyline, ep.seq, date)
  if (state === 'locked') return { seq: ep.seq, title: ep.title, state, unlockDate: unlockDateOf(storyline, ep.seq) }
  return { seq: ep.seq, title: ep.title, points: ep.points, sceneId: ep.sceneId || null,
    state, unlockDate: unlockDateOf(storyline, ep.seq), read: readSeqs.includes(ep.seq) }
}
function storylineView(storyline, { date, reads } = {}) {
  if (!storyline) return { hasStoryline: false, pendingSupply: false, storyline: null, progress: null, todayEpisode: null, episodes: [] }
  const rp = readProgress(reads || {}, { storyline, date })
  const readSeqs = rp.readSeqs
  const today = todayEpisode(storyline, date)
  return { hasStoryline: true, pendingSupply: !!storyline.pendingSupply,
    storyline: { id: storyline.id, ipId: storyline.ipId, characterRef: storyline.characterRef,
      title: storyline.title, synopsis: storyline.synopsis, status: storyline.status, startDate: storyline.startDate },
    progress: rp,
    todayEpisode: today ? publicEpisode(storyline, today, date, readSeqs) : null,
    episodes: storyline.episodes.map(ep => publicEpisode(storyline, ep, date, readSeqs)) }
}

// —— 与 autolife 融合 ——
// 一天的故事面 = 线 A 今日新集（有则置顶）＋线 B 日常碎片流（autolife
// 日程的生活流，正传集间隙与无新集的日子都由它填充）。无故事线的角色
// 只跑日常、视图如实降级，不崩不编。
function dayFeed({ storyline, date, rosterId, petKey, petName, personaType } = {}) {
  const schedule = autolife.scheduleFor({ rosterId, petKey, petName, date, personaType })
  const filler = autolife.streamFor(schedule)
  const today = storyline ? todayEpisode(storyline, date) : null
  return { date, hasStoryline: !!storyline,
    kind: today ? 'episode' : 'daily',
    todayEpisode: today ? { seq: today.seq, title: today.title, points: today.points, sceneId: today.sceneId || null } : null,
    unlocked: storyline ? unlockedCount(storyline, date) : 0,
    filler }
}

const api = { TITLE_MAX, SYNOPSIS_MAX, EPISODE_TITLE_MAX, POINTS_MAX, PENDING_SUPPLY_LABEL, FORBIDDEN_KEYS,
  ensureStory, createStoryline, getStoryline, findStoryline, storylineFor, storylinesOfIp,
  ensureDemoStorySlot, parseSupply, importSupply,
  unlockDateOf, unlockedCount, episodeState, unlockedEpisodes, todayEpisode, progressFor,
  markRead, readProgress, publicEpisode, storylineView, dayFeed }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).story = api
})()
