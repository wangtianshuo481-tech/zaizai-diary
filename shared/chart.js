;(function () {
const commonJS = typeof module !== 'undefined' && module.exports

// 榜单平台纯逻辑层（CHART_PLATFORM_SPEC 正本）：创作场＋常设榜的唯一口径源。
//
// 铁律（业主 2026-12-30/31 连环定版，写死在本模块里）：
//   主榜名次只数去重后的真实领养/使用人数——rankWorks 的排序键里没有金额、
//   没有票数购买、没有创作者自领；价格只标作品领养权、不进排序函数。
//   助力（投票）免费、每人每日全场封顶 CHEER_DAILY_CAP，真实计数。
//   推广位独立成轨：付费、明示「推广」，buyPromo 只写 promoSlots 与账本，
//   排序函数读不到 promoSlots——结构上不可能污染自然名次。
//   分成逐笔入账：gross = creator + platform，沙箱只记账不结算。
//   出道是赛季结算的产物：主榜第 1 → debut ＋ 生产/联名候选标记。
// 本模块全部函数对 chart 对象做确定性变换（id 由 chart.seq 确定性生成），
// 同输入同结果，可无头断言；持久化由 store 负责。

const PRICE_RANGE_CENTS = { min: 0, max: 9900 }        // 平台给的价格范围 ¥0–¥99
const CREATOR_SHARE = 0.7                               // 领养收入创作者分成 70%
const CHEER_DAILY_CAP = 3                               // 免费助力：每人每日全场 ≤3
const GATE_MIN = 80                                     // 审美门上架线（与 cute_science 同口径）
const GEN_MAX_ROLLS = 3                                 // 通道一生成不过门自动重 roll 上限
const STORY_MAX = 60
const TITLE_MAX = 24
const SCENES_MIN = 1
const SCENES_MAX = 6
// 叙事型称号（无战力数值）：结算口径见 settleSeason。
const TITLES = [
  { key: 'most_adopted', label: '本季最受欢迎' },
  { key: 'most_cheered', label: '本季最有故事' },
  { key: 'second_cheered', label: '本季最治愈' },
  { key: 'third_cheered', label: '本季最搞笑' },
  { key: 'best_new', label: '本季最佳新人' }
]

function emptyChart() {
  return { version: 2, seq: 0, works: [], seasons: [], adoptions: [], cheers: [], promoSlots: [], ledger: [], orders: [], appeals: [], anomalies: [], badgeGrants: [], ips: [],
    // W8 权利审核与下架流的账本面（状态机在 rights.js，本层只承接数据）：
    // rightsReviews 审核处置留痕、rightsVerifications 材料核真登记、
    // rightsCases 权利投诉案、moderationLog 全部平台处置审计日志、
    // ledgerFreezes 分成冻结登记（只登记冻结范围，ledger 历史永不改写）、
    // adopterNotices 已领养者告知。
    rightsReviews: [], rightsVerifications: [], rightsCases: [], moderationLog: [], ledgerFreezes: [], adopterNotices: [] }
}

function ensureChart(db) {
  if (!db.chart || typeof db.chart !== 'object') db.chart = emptyChart()
  const c = db.chart
  for (const k of ['works', 'seasons', 'adoptions', 'cheers', 'promoSlots', 'ledger', 'orders', 'appeals', 'anomalies', 'badgeGrants', 'ips', 'rightsReviews', 'rightsVerifications', 'rightsCases', 'moderationLog', 'ledgerFreezes', 'adopterNotices']) {
    if (!Array.isArray(c[k])) c[k] = []
  }
  if (!Number.isFinite(c.seq)) c.seq = 0
  if (!Number.isFinite(c.version) || c.version < 2) c.version = 2
  return c
}

// —— IP 权利硬门（IP 平台 W1）：作品挂靠 IP 时，该 IP 的权利登记未达
// 「已声明」即不许上架（live）。规范判定在 ip.js 的 rightsListable，
// 本函数是同一口径的数据级实现（chart 不反向依赖 ip，避免循环依赖）：
// rights.status ∈ {declared, registered} 且声明人＋授权范围齐备才算可上架。
function ipRightsListable(ip) {
  if (!ip || typeof ip !== 'object' || !ip.rights) return false
  if (ip.status === 'taken_down') return false   // W8：IP 被下架期间不许上架（与 rights.js 下架流联动）
  const r = ip.rights
  return (r.status === 'declared' || r.status === 'registered') &&
    typeof r.declarant === 'string' && !!r.declarant.trim() &&
    typeof r.scope === 'string' && !!r.scope.trim()
}

function findIp(chart, ipId) {
  return (chart.ips || []).find(x => x.id === ipId) || null
}

// 角色身世结构化字段（W1）：出身/年龄/来历/重要经历。IP 方供稿、我方不编造；
// 缺省 null（页面如实显示未提供）。只收文字字段并限长，结构外字段丢弃。
const BACKSTORY_MAX = { origin: 120, age: 40, background: 600, milestones: 600 }
function cleanBackstory(value) {
  if (value == null) return null
  if (typeof value !== 'object' || Array.isArray(value)) throw new TypeError('身世须为结构化对象')
  const out = {}
  for (const k of Object.keys(BACKSTORY_MAX)) {
    const v = value[k]
    if (v == null || v === '') { out[k] = null; continue }
    if (typeof v !== 'string') throw new TypeError('身世.' + k + ' 须为文字')
    const t = v.trim()
    if (Array.from(t).length > BACKSTORY_MAX[k]) throw new Error('身世.' + k + ' 最多 ' + BACKSTORY_MAX[k] + ' 字')
    out[k] = t || null
  }
  return Object.values(out).some(v => v) ? out : null
}

function nextId(chart, prefix) {
  chart.seq += 1
  return prefix + chart.seq.toString(36).padStart(4, '0')
}

function cleanText(value, max, label) {
  if (typeof value !== 'string') throw new TypeError(label + '须为文字')
  const v = value.trim()
  if (!v) throw new Error('先写' + label + '再提交')
  if (Array.from(v).length > max) throw new Error(label + '最多 ' + max + ' 字')
  return v
}

function clampPrice(cents) {
  if (!Number.isInteger(cents)) throw new TypeError('价格须为整数分')
  if (cents < PRICE_RANGE_CENTS.min || cents > PRICE_RANGE_CENTS.max) {
    throw new RangeError('价格须在平台范围 ¥' + (PRICE_RANGE_CENTS.min / 100) + '–¥' + (PRICE_RANGE_CENTS.max / 100) + ' 内')
  }
  return cents
}

function currentSeason(chart, at) {
  const t = at || new Date().toISOString()
  let s = chart.seasons.find(x => x.status === 'open')
  if (!s) {
    s = { id: nextId(chart, 's'), name: '第一季', theme: '出道季', startsAt: t, endsAt: null, status: 'open', titles: [], debutWorkId: null }
    chart.seasons.push(s)
  }
  return s
}

const STORYLINE_MAX = 300
// 线 A 故事大纲先行登记（IP 平台 W2）：IP 方在注册向导里登记的故事大纲
// 文本（可后补、可为空）。分集结构与推进器是 W3 故事引擎的事，本层只做
// 登记落账：限长清洗后存 work.storylineOutline，缺省 null（未登记如实为空）。
function cleanStorylineOutline(value) {
  if (value == null || value === '') return null
  if (typeof value !== 'string') throw new TypeError('故事大纲须为文字')
  const v = value.trim()
  if (!v) return null
  if (Array.from(v).length > STORYLINE_MAX) throw new Error('故事大纲最多 ' + STORYLINE_MAX + ' 字')
  return v
}

// 建参赛件。channel='platform' 须带 gateScore 且 ≥GATE_MIN 才许 live；
// 未过门只能 draft（重 roll 由 store 侧生成函数负责，本层只守门）。
function createWork(chart, { creatorId, creatorName, title, story, channel, sourceRef, design, genTaskId, gateScore, priceCents, at, species, persona, region, ipId, backstory, storylineOutline }) {
  if (!creatorId) throw new Error('缺少创作者')
  if (!['platform', 'self'].includes(channel)) throw new RangeError('投稿通道无效')
  const cleanTitle = cleanText(title, TITLE_MAX, '作品名')
  const cleanStory = cleanText(story, STORY_MAX, '一句话故事')
  if (!design || typeof design.master !== 'string' || !design.master) throw new Error('缺少角色设计主图')
  const scenes = Array.isArray(design.scenes) ? design.scenes.filter(x => typeof x === 'string' && x) : []
  if (scenes.length < SCENES_MIN || scenes.length > SCENES_MAX) throw new Error('动态场景图须 ' + SCENES_MIN + '–' + SCENES_MAX + ' 张')
  const price = clampPrice(priceCents == null ? 0 : priceCents)
  const season = currentSeason(chart, at)
  let status = 'live'
  if (channel === 'platform') {
    if (!Number.isFinite(gateScore)) throw new Error('平台创作须带审美门分数')
    if (gateScore < GATE_MIN) status = 'draft'
  }
  // IP 归属与权利硬门：挂靠 IP 必须真实存在；其权利未登记者不许上架——
  // 只回 draft 并在 listingBlocked 写明原因，不许静默放行也不冒充已上架。
  // 无 ipId 的存量/散件作品保持旧行为，归属如实为「未归属」（见 ip.js）。
  let listingBlocked = null
  let cleanIpId = null
  if (ipId != null && ipId !== '') {
    const ip = findIp(chart, ipId)
    if (!ip) throw new Error('所属 IP 不存在')
    cleanIpId = ip.id
    if (!ipRightsListable(ip)) {
      status = 'draft'
      listingBlocked = 'rights_unregistered'
    }
  }
  const work = {
    id: nextId(chart, 'w'), creatorId, creatorName: creatorName || '创作者',
    ipId: cleanIpId, backstory: cleanBackstory(backstory), storylineOutline: cleanStorylineOutline(storylineOutline), listingBlocked,
    title: cleanTitle, story: cleanStory, channel,
    sourceRef: sourceRef || null,
    design: { master: design.master, scenes },
    genTaskId: genTaskId || null,
    // 搜索矩阵维度（可选标注）：投稿管线未采集时为 null，矩阵页如实降级。
    species: typeof species === 'string' && species.trim() ? species.trim() : null,
    persona: typeof persona === 'string' && persona.trim() ? persona.trim() : null,
    region: typeof region === 'string' && region.trim() ? region.trim() : null,
    gateScore: Number.isFinite(gateScore) ? gateScore : null,
    status, priceCents: price, seasonId: season.id,
    createdAt: at || new Date().toISOString(), updatedAt: at || new Date().toISOString(),
    titles: [], debutAt: null, productionCandidate: false, collabCandidate: false
  }
  chart.works.push(work)
  return work
}

function getWork(chart, workId) {
  const w = chart.works.find(x => x.id === workId)
  if (!w) throw new Error('作品不存在')
  return w
}

function setPrice(chart, { workId, creatorId, priceCents, at }) {
  const w = getWork(chart, workId)
  if (w.creatorId !== creatorId) throw new Error('只有创作者本人能改价')
  w.priceCents = clampPrice(priceCents)
  w.updatedAt = at || new Date().toISOString()
  return w
}

// 身世供稿改稿（IP 平台 W6）：只有创作者本人能改自家角色的身世；
// 内容仍走 cleanBackstory 同一守门（四字段、限长、结构外字段丢弃），
// 传空对象/全空字段＝清空为 null（页面如实显示未提供，不编造）。
function setBackstory(chart, { workId, creatorId, backstory, at }) {
  const w = getWork(chart, workId)
  if (w.creatorId !== creatorId) throw new Error('只有创作者本人能改身世')
  w.backstory = cleanBackstory(backstory)
  w.updatedAt = at || new Date().toISOString()
  return w
}

// 去重领养人数：同一 (workId,userId) 只算一人；创作者自领不计名次人数。
function adopterCount(chart, workId) {
  const seen = new Set()
  for (const a of chart.adoptions) {
    if (a.workId === workId && !a.self) seen.add(a.userId)
  }
  return seen.size
}

function cheerCount(chart, workId) {
  return chart.cheers.filter(c => c.workId === workId).length
}

function workStats(chart, workId) {
  const w = getWork(chart, workId)
  return { workId, adopters: adopterCount(chart, workId), cheers: cheerCount(chart, workId), priceCents: w.priceCents, status: w.status }
}

// 唯一排序函数：领养人数 desc → 助力 desc → 创建序 asc → id asc。
// 注意：参数与闭包里都没有金额——价格、订单额、推广都进不了名次。
function rankWorks(chart, seasonId) {
  const sid = seasonId || (currentSeason(chart).id)
  const rows = chart.works
    .filter(w => w.seasonId === sid && w.status !== 'draft' && w.status !== 'taken_down')
    .map(w => ({ work: w, adopters: adopterCount(chart, w.id), cheers: cheerCount(chart, w.id) }))
  rows.sort((a, b) =>
    b.adopters - a.adopters ||
    b.cheers - a.cheers ||
    (a.work.createdAt < b.work.createdAt ? -1 : a.work.createdAt > b.work.createdAt ? 1 : 0) ||
    (a.work.id < b.work.id ? -1 : 1))
  return rows.map((r, i) => ({ rank: i + 1, workId: r.work.id, adopters: r.adopters, cheers: r.cheers }))
}

function splitCents(grossCents) {
  const creatorCents = Math.round(grossCents * CREATOR_SHARE)
  return { creatorCents, platformCents: grossCents - creatorCents }
}

function pushLedger(chart, entry) {
  chart.ledger.push({ id: nextId(chart, 'l'), ...entry })
}

// 异常计数日志（防刷战报的唯一事实源）：去重/自领排除/助力拦截每发生一次
// 就在此落一笔——这些计数都没有进入名次人数。数字全部来自真实发生的
// 拦截事件，没有事件就是空数组，公信区如实显示 0，不许任何地方编数。
const ANOMALY_KINDS = {
  duplicate_adoption: '重复领养（已去重，不重复计数）',
  self_adoption: '创作者自领（已排除，不计名次人数）',
  self_cheer: '给自己作品助力（已拦截）',
  cheer_cap: '助力超每日封顶（已拦截）'
}
function logAnomaly(chart, { kind, workId, userId, at }) {
  if (!ANOMALY_KINDS[kind]) throw new RangeError('异常类型无效')
  const row = { id: nextId(chart, 'x'), kind, label: ANOMALY_KINDS[kind], workId: workId || null, userId: userId || null, at: at || new Date().toISOString() }
  chart.anomalies.push(row)
  return row
}

// 领养：幂等。已领养返回既有记录（duplicate:true，不重复计数、不重复记账）。
// 沙箱订单由 store 侧先行结算，本层只在 paid=true 时落账。
function adopt(chart, { workId, userId, orderNo, at }) {
  const w = getWork(chart, workId)
  if (w.status === 'draft') throw new Error('作品尚未上榜，不能领养')
  if (w.status === 'taken_down') throw new Error('作品已下架，暂时不能领养')
  const existing = chart.adoptions.find(a => a.workId === workId && a.userId === userId)
  if (existing) {
    logAnomaly(chart, { kind: 'duplicate_adoption', workId, userId, at })
    return { adoption: existing, duplicate: true }
  }
  const self = w.creatorId === userId
  const adoption = { id: nextId(chart, 'a'), workId, userId, orderNo: orderNo || null, priceCents: w.priceCents, self, at: at || new Date().toISOString() }
  chart.adoptions.push(adoption)
  if (self) logAnomaly(chart, { kind: 'self_adoption', workId, userId, at: adoption.at })
  if (!self && w.priceCents > 0) {
    const { creatorCents, platformCents } = splitCents(w.priceCents)
    pushLedger(chart, { kind: 'adoption', workId, fromUserId: userId, grossCents: w.priceCents, creatorCents, platformCents, creatorId: w.creatorId, orderNo: adoption.orderNo, at: adoption.at })
  }
  return { adoption, duplicate: false }
}

// 免费助力：每人每日全场 ≤ CHEER_DAILY_CAP，超限抛错；自助（给自己的作品）不许。
function cheer(chart, { workId, userId, date, at }) {
  const w = getWork(chart, workId)
  if (w.status === 'draft') throw new Error('作品尚未上榜，不能助力')
  if (w.status === 'taken_down') throw new Error('作品已下架，暂时不能助力')
  if (w.creatorId === userId) {
    logAnomaly(chart, { kind: 'self_cheer', workId, userId, at })
    const e = new Error('不能给自己的作品助力')
    e.anomalyKind = 'self_cheer'   // store 侧抛错回滚后靠此标记补记（不会与本行重复落盘）
    throw e
  }
  const day = date || (at || new Date().toISOString()).slice(0, 10)
  const used = chart.cheers.filter(c => c.userId === userId && c.date === day).length
  if (used >= CHEER_DAILY_CAP) {
    logAnomaly(chart, { kind: 'cheer_cap', workId, userId, at })
    const e = new Error('今天的免费助力用完了，明天再来')
    e.anomalyKind = 'cheer_cap'
    throw e
  }
  const row = { id: nextId(chart, 'c'), workId, userId, date: day, at: at || new Date().toISOString() }
  chart.cheers.push(row)
  return row
}

// 推广位：只写 promoSlots＋ledger（收入全归平台），不触碰 works 任何排序字段。
// 推广时间隔离（全球榜合成第六节「时分开」，G2/Capterra 家族与 Product Hunt
// 同规）：作品在自己参赛当日（createdAt 的自然日）不许购买推广位——参赛与
// 推广必须隔日，防「上榜当天买量装热度」。次日起正常购买。
function buyPromo(chart, { workId, buyerId, days, priceCents, orderNo, at }) {
  const w = getWork(chart, workId)
  if (w.status === 'taken_down') throw new Error('作品已下架，不能购买推广位')
  const start = at || new Date().toISOString()
  if (String(start).slice(0, 10) === String(w.createdAt).slice(0, 10)) {
    throw new Error('参赛当日不许购买推广位：推广与参赛须隔日（时间隔离），明天再来')
  }
  if (!Number.isInteger(days) || days < 1 || days > 30) throw new RangeError('推广时长须 1–30 天')
  const gross = clampPrice(priceCents)
  const slot = {
    id: nextId(chart, 'p'), workId, buyerId, label: '推广',
    startsAt: start, endsAt: new Date(Date.parse(start) + days * 86400000).toISOString(),
    priceCents: gross, orderNo: orderNo || null
  }
  chart.promoSlots.push(slot)
  if (gross > 0) pushLedger(chart, { kind: 'promo', workId, fromUserId: buyerId, grossCents: gross, creatorCents: 0, platformCents: gross, creatorId: w.creatorId, orderNo: slot.orderNo, at: start })
  return slot
}

function activePromos(chart, at) {
  const t = at || new Date().toISOString()
  return chart.promoSlots.filter(p => p.startsAt <= t && p.endsAt > t)
    .map(p => ({ ...p, isPromo: true }))
}

// 赛季结算：主榜第 1 出道；叙事称号按固定口径评出并写回 work.titles。
// 口径（本期）：最受欢迎＝领养第 1（可与出道同件）；最有故事/最治愈/最搞笑＝
// 助力数前三依次授予（助力不分类型，用名次序分配，口径在此写死不冒充分类统计）；
// 最佳新人＝当季作品中领养第 1 的非出道件（无则空缺，不硬凑）。
function settleSeason(chart, seasonId, at) {
  const season = chart.seasons.find(s => s.id === seasonId) || currentSeason(chart)
  if (season.status === 'settled') return season
  const ranked = rankWorks(chart, season.id)
  season.status = 'settled'
  season.endsAt = at || new Date().toISOString()
  season.titles = []
  if (ranked.length) {
    const top = getWork(chart, ranked[0].workId)
    top.status = 'debut'
    top.debutAt = season.endsAt
    top.productionCandidate = true
    top.collabCandidate = true
    season.debutWorkId = top.id
    const award = (key, workId) => {
      if (!workId) return
      const label = TITLES.find(t => t.key === key).label
      season.titles.push({ key, label, workId })
      const w = getWork(chart, workId)
      if (!w.titles.includes(label)) w.titles.push(label)
    }
    award('most_adopted', ranked[0].workId)
    const byCheer = chart.works.filter(w => w.seasonId === season.id && w.status !== 'draft' && w.status !== 'taken_down')
      .map(w => ({ id: w.id, cheers: cheerCount(chart, w.id), adopters: adopterCount(chart, w.id), createdAt: w.createdAt }))
      .sort((a, b) => b.cheers - a.cheers || b.adopters - a.adopters || (a.createdAt < b.createdAt ? -1 : 1))
    award('most_cheered', byCheer[0] && byCheer[0].cheers > 0 ? byCheer[0].id : null)
    award('second_cheered', byCheer[1] && byCheer[1].cheers > 0 ? byCheer[1].id : null)
    award('third_cheered', byCheer[2] && byCheer[2].cheers > 0 ? byCheer[2].id : null)
    const nonTop = ranked.find(r => r.workId !== top.id && r.adopters > 0)
    award('best_new', nonTop ? nonTop.workId : null)
  }
  // 结算即开新季：常设榜不断档。
  const next = { id: nextId(chart, 's'), name: '第' + (chart.seasons.length + 1) + '季', theme: '出道季', startsAt: season.endsAt, endsAt: null, status: 'open', titles: [], debutWorkId: null }
  chart.seasons.push(next)
  return season
}

// —— 榜单公信（合成第七节第 6/7 条：防刷战报公开化＋申诉通道先行） ——
// 计数口径与异常剔除数全部由现有账本现算：领养人数走 adopterCount（去重、
// 自领排除），异常笔数走 anomalies 日志（拦截事件的真实记录）。无事件即 0。
function trustReport(chart) {
  const byKind = {}
  for (const a of chart.anomalies) byKind[a.kind] = (byKind[a.kind] || 0) + 1
  let countedAdoptions = 0
  for (const w of chart.works) countedAdoptions += adopterCount(chart, w.id)
  return {
    countingRule: '主榜名次只数去重后的真实领养人数：同一用户对同一作品只计 1 人，创作者自领不计；金额、推广位、助力都不进名次人数。付费与名次无关——推广只进明示推广区，永不改变自然名次。',
    countedAdoptions,
    anomaliesRemoved: chart.anomalies.length,
    anomaliesByKind: byKind,
    anomalyKinds: ANOMALY_KINDS,
    recentAnomalies: chart.anomalies.slice(-10).reverse().map(a => ({ ...a })),
    appealsTotal: chart.appeals.length,
    appealsOpen: chart.appeals.filter(a => a.status === 'open').length
  }
}

// —— 申诉通道（对名次/计数有异议可提交，本地账本记录、状态可查；
// 处理动作本期为本地模拟：resolveAppeal 写处理结论与状态，不改任何计数——
// 计数只由领养账产生，申诉处理不许直接改名次。） ——
const APPEAL_REASON_MAX = 200
function fileAppeal(chart, { workId, userId, reason, at }) {
  const w = getWork(chart, workId)
  if (!userId) throw new Error('缺少申诉人')
  const cleanReason = cleanText(reason, APPEAL_REASON_MAX, '申诉理由')
  const row = { id: nextId(chart, 'ap'), workId: w.id, userId, reason: cleanReason, status: 'open', resolution: null, createdAt: at || new Date().toISOString(), resolvedAt: null }
  chart.appeals.push(row)
  return row
}
function resolveAppeal(chart, { appealId, outcome, note, at }) {
  const row = chart.appeals.find(a => a.id === appealId)
  if (!row) throw new Error('申诉不存在')
  if (row.status !== 'open') throw new Error('这条申诉已经处理过了')
  if (!['resolved', 'rejected'].includes(outcome)) throw new RangeError('处理结论无效')
  row.status = outcome
  row.resolution = note ? cleanText(note, APPEAL_REASON_MAX, '处理说明') : (outcome === 'resolved' ? '已复核并处理' : '复核后维持原计数')
  row.resolvedAt = at || new Date().toISOString()
  return row
}
function appealsFor(chart, { workId, userId, creatorId } = {}) {
  return chart.appeals.filter(a =>
    (workId == null || a.workId === workId) &&
    (userId == null || a.userId === userId) &&
    (creatorId == null || (getWork(chart, a.workId).creatorId === creatorId))
  ).map(a => ({ ...a }))
}

// —— 崽崽榜认证徽章（合成第二节「徽章与报告授权」＋第七节第 4 条第二刀）：
// 出道或获叙事称号的作品可生成认证徽章：卖/授的是「拿去展示的传播权」，
// 名次本身是自然挣的。issueBadge 做授权登记（badgeGrants 逐笔、幂等），
// badgeFor 产出作品页展示数据＋可复制的静态展示代码片段（纯前端、无脚本）。
// 本期沙箱：只登记与展示，不真收费。
function badgeEligible(chart, workId) {
  const w = getWork(chart, workId)
  if (w.status === 'debut') return { kind: 'debut', label: '崽崽榜出道认证' }
  if ((w.titles || []).length) return { kind: 'title', label: '崽崽榜上榜认证 · ' + w.titles[0] }
  return null
}
function badgeSnippet(work, badge) {
  const escHtml = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  return '<a href="work.html?id=' + work.id + '" style="display:inline-block;padding:6px 12px;border:1px solid #b98a1c;border-radius:999px;color:#7a5a00;background:#fff8e1;font:600 13px/1.4 sans-serif;text-decoration:none">🏅 ' +
    escHtml(badge.label) + ' · 《' + escHtml(work.title) + '》 · 崽崽榜 Zaizai Chart</a>'
}
function issueBadge(chart, { workId, at }) {
  const w = getWork(chart, workId)
  if (w.status === 'taken_down') throw new Error('作品已下架，不能生成认证徽章')
  const eligible = badgeEligible(chart, workId)
  if (!eligible) throw new Error('这件作品还没有出道或称号，暂不能生成认证徽章')
  let grant = chart.badgeGrants.find(g => g.workId === workId)
  if (!grant) {
    grant = { id: nextId(chart, 'bg'), workId, creatorId: w.creatorId, kind: eligible.kind, label: eligible.label, license: 'display', sandbox: true, issuedAt: at || new Date().toISOString() }
    chart.badgeGrants.push(grant)
  }
  return { grant, work: w, label: eligible.label, snippet: badgeSnippet(w, eligible) }
}
function badgeFor(chart, workId) {
  const eligible = badgeEligible(chart, workId)
  if (!eligible) return null
  const w = getWork(chart, workId)
  const grant = chart.badgeGrants.find(g => g.workId === workId) || null
  return { workId, kind: eligible.kind, label: eligible.label, granted: !!grant, grant, snippet: badgeSnippet(w, eligible) }
}

// —— 搜索矩阵（合成第七节第 3 条：品种×性格×地区页面矩阵吃搜索流量）：
// 按作品现有字段拼维度：species/persona/region 是作品的可选标注字段，
// 自 IP 平台 W2 起在注册向导第 3 步采集落库；缺字段的存量作品如实归入
// 「未标注」桶并在视图里标注，绝不拿别的数据冒充。维度值只从真实作品里长出来。
const MATRIX_DIMS = [
  { key: 'species', label: '物种' },
  { key: 'persona', label: '性格' },
  { key: 'region', label: '地区' }
]
const MATRIX_UNSET = '未标注'
function matrixGroups(chart, seasonId) {
  const sid = seasonId || (currentSeason(chart).id)
  const works = chart.works.filter(w => w.seasonId === sid && w.status !== 'draft' && w.status !== 'taken_down')
  const dims = MATRIX_DIMS.map(d => {
    const values = new Map()
    let unset = 0
    for (const w of works) {
      const v = typeof w[d.key] === 'string' && w[d.key].trim() ? w[d.key].trim() : null
      if (v) values.set(v, (values.get(v) || 0) + 1)
      else unset++
    }
    return { key: d.key, label: d.label, collected: values.size > 0, values: [...values.entries()].map(([value, count]) => ({ value, count })), unset }
  })
  return { seasonId: sid, dims, totalWorks: works.length }
}
function matrixWorks(chart, { seasonId, species, persona, region } = {}) {
  const sid = seasonId || (currentSeason(chart).id)
  const match = (w, key, want) => {
    if (want == null || want === '') return true
    const v = typeof w[key] === 'string' && w[key].trim() ? w[key].trim() : MATRIX_UNSET
    return v === want
  }
  const ranked = rankWorks(chart, sid)
  const byId = new Map(chart.works.map(w => [w.id, w]))
  return ranked.filter(r => {
    const w = byId.get(r.workId)
    return match(w, 'species', species) && match(w, 'persona', persona) && match(w, 'region', region)
  })
}

// —— 出场记录聚合（IP 平台 W5）：档案页的只读视图，数据全部由现有账本
// 现算，不新建任何计数。口径：赛季归属取 work.seasonId（建件时落账的当季），
// 名次走该季 rankWorks 现算（草稿件不在榜面 → rank=null 如实）；称号以
// season.titles 的结算记录为准（带季名溯源），不从 work.titles 反推；
// 出道以 work.status/debutAt 与 season.debutWorkId 双向对账；钱面只汇
// ledger 里该作品的 adoption 逐笔（gross=creator+platform 逐笔对平），
// promo 收入全归平台、单列 promoCents，不混进领养分成。
function appearancesFor(chart, workId) {
  const w = getWork(chart, workId)
  const money = { adoptionEntries: 0, grossCents: 0, creatorCents: 0, platformCents: 0, promoCents: 0 }
  for (const l of chart.ledger) {
    if (l.workId !== workId) continue
    if (l.kind === 'adoption') {
      money.adoptionEntries += 1
      money.grossCents += l.grossCents
      money.creatorCents += l.creatorCents
      money.platformCents += l.platformCents
    } else if (l.kind === 'promo') {
      money.promoCents += l.grossCents
    }
  }
  const season = chart.seasons.find(s => s.id === w.seasonId) || null
  let seasonRow = null
  if (season) {
    const row = rankWorks(chart, season.id).find(r => r.workId === workId)
    seasonRow = { seasonId: season.id, name: season.name, theme: season.theme || null,
      status: season.status, startsAt: season.startsAt, endsAt: season.endsAt,
      rank: row ? row.rank : null, isDebut: season.debutWorkId === workId }
  }
  const titles = []
  for (const s of chart.seasons) {
    for (const t of (s.titles || [])) {
      if (t.workId === workId) titles.push({ key: t.key, label: t.label, seasonId: s.id, seasonName: s.name })
    }
  }
  const debut = w.status === 'debut'
    ? { at: w.debutAt, seasonId: w.seasonId, seasonName: season ? season.name : null,
        productionCandidate: !!w.productionCandidate, collabCandidate: !!w.collabCandidate }
    : null
  return { workId, adopters: adopterCount(chart, workId), cheers: cheerCount(chart, workId),
    season: seasonRow, titles, debut, money }
}

// IP 级出场史：旗下每件作品 appearancesFor 后汇总。领养/助力合计是
// 「逐角色去重计数之和」（同一人领养同 IP 两只角色计 2），呈现层须按
// 此口径标注，不许冒充 IP 级去重人数。
function ipAppearances(chart, ipId) {
  const works = chart.works.filter(w => w.ipId === ipId)
  const totals = { works: works.length, adopters: 0, cheers: 0, adoptionEntries: 0, grossCents: 0, creatorCents: 0, platformCents: 0 }
  const seasonMap = new Map()
  const titles = []
  const debuts = []
  for (const w of works) {
    const a = appearancesFor(chart, w.id)
    totals.adopters += a.adopters
    totals.cheers += a.cheers
    totals.adoptionEntries += a.money.adoptionEntries
    totals.grossCents += a.money.grossCents
    totals.creatorCents += a.money.creatorCents
    totals.platformCents += a.money.platformCents
    if (a.season) {
      const cur = seasonMap.get(a.season.seasonId) || { seasonId: a.season.seasonId, name: a.season.name, status: a.season.status, works: 0 }
      cur.works += 1
      seasonMap.set(a.season.seasonId, cur)
    }
    for (const t of a.titles) titles.push({ ...t, workId: w.id, workTitle: w.title })
    if (a.debut) debuts.push({ workId: w.id, workTitle: w.title, ...a.debut })
  }
  return { ipId, totals, seasons: [...seasonMap.values()], titles, debuts }
}

function creatorLedger(chart, creatorId) {
  const rows = chart.ledger.filter(l => l.creatorId === creatorId)
  const total = rows.reduce((s, l) => ({ gross: s.gross + l.grossCents, creator: s.creator + l.creatorCents, platform: s.platform + l.platformCents }), { gross: 0, creator: 0, platform: 0 })
  return { entries: rows, total }
}

const api = { PRICE_RANGE_CENTS, CREATOR_SHARE, CHEER_DAILY_CAP, GATE_MIN, GEN_MAX_ROLLS, TITLES, ANOMALY_KINDS, MATRIX_DIMS, MATRIX_UNSET, BACKSTORY_MAX, STORYLINE_MAX, emptyChart, ensureChart, nextId, currentSeason, createWork, getWork, setPrice, setBackstory, adopterCount, cheerCount, workStats, rankWorks, adopt, cheer, buyPromo, activePromos, settleSeason, creatorLedger, splitCents, clampPrice, logAnomaly, trustReport, fileAppeal, resolveAppeal, appealsFor, badgeEligible, issueBadge, badgeFor, matrixGroups, matrixWorks, ipRightsListable, findIp, cleanBackstory, appearancesFor, ipAppearances }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).chart = api
})()
