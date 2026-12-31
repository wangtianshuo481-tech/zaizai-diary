;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const chartApi = commonJS ? require('./chart') : (globalThis.DailyAvatar || {}).chart

// IP 实体层（IP 平台 W1，地基件）：IP 从「散装 creatorId 字符串」升为一等实体。
//
// 实体口径（PRODUCT_DEFINITION_V2／IP_PLATFORM_GAPMAP W1）：
//   IP = { id, name, rightsHolder, worldview, characters[], workIds[],
//          rights: { declarant, declarationRef, scope, status }, status,
//          createdAt, updatedAt }
//   characters[] 是归属引用串：'roster:<rosterId>'（我方名册角色）或
//   'work:<workId>'（榜上参赛角色件）；workIds[] 与 work.ipId 互为索引。
//   世界观简介 worldview 是 IP 级字段（不是单只角色的一句话故事）。
//
// 权利登记口径（硬门）：
//   rights.status 三态：unregistered（未登记）→ declared（权利方已声明：
//   声明人＋授权范围＋材料引用齐备）→ registered（平台已确认登记）。
//   未登记者不得上架：status=unregistered 或声明字段缺失的 IP，旗下作品
//   一律不许 live——chart.createWork 建件时即守门（回 draft＋listingBlocked），
//   本模块的 assertIpListable 是同一口径的显式接口，供 W2 向导与 W8 审核复用。
//
// 数据迁移口径：
//   migrateChartV2 —— v1→v2 懒迁移的显式版：补 ips[]、works 补 ipId/backstory
//   字段；无 ipId 的存量作品如实归「未归属」桶（UNATTRIBUTED），不许假装有 IP。
//   attachDemoIp —— 把存量作品与 17 只名册角色挂到官方示范 IP 名下（示范 IP
//   的权利方就是平台自己，登记为 registered，声明引用指向内部正本）。
//   rollbackMigration —— 回滚：摘除全部 ipId 归属、ips 与 backstory 字段，
//   chart 版本退回 1；迁移前的原始对象由调用方备份（脚本层 .bak 文件）。

const RIGHTS_STATUSES = ['unregistered', 'declared', 'registered']
const UNATTRIBUTED = { id: null, name: '未归属', unattributed: true }
const NAME_MAX = 40
const HOLDER_MAX = 80
const WORLDVIEW_MAX = 300
const DECLARANT_MAX = 80
const SCOPE_MAX = 200
const REF_MAX = 200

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

function ensureRegistry(chart) {
  chartApi.ensureChart({ chart })
  if (!Array.isArray(chart.ips)) chart.ips = []
  return chart.ips
}

function getIp(chart, ipId) {
  const ip = (chart.ips || []).find(x => x.id === ipId)
  if (!ip) throw new Error('IP 不存在')
  return ip
}
function findIp(chart, ipId) {
  return (chart.ips || []).find(x => x.id === ipId) || null
}

// 权利可上架判定：与 chart.ipRightsListable 同一口径（单一事实源在此定义，
// chart 层是无依赖的数据级镜像实现，两边由 tests/ip_platform.test.js 锁同值）。
function rightsListable(ip) {
  return chartApi.ipRightsListable(ip)
}
function assertIpListable(chart, ipId) {
  const ip = getIp(chart, ipId)
  if (!rightsListable(ip)) {
    const e = new Error('该 IP 权利尚未登记（未登记者不得上架）：须先完成权利方声明与授权范围登记')
    e.code = 'rights_unregistered'
    throw e
  }
  return ip
}

function createIp(chart, { name, rightsHolder, worldview, ownerId, at } = {}) {
  ensureRegistry(chart)
  const cleanName = cleanText(name, NAME_MAX, 'IP 名称')
  const cleanHolder = cleanText(rightsHolder, HOLDER_MAX, '权利方')
  if (chart.ips.some(x => x.name === cleanName && x.rightsHolder === cleanHolder)) {
    throw new Error('该权利方名下已有同名 IP')
  }
  const t = at || new Date().toISOString()
  const ip = {
    id: chartApi.nextId(chart, 'ip'),
    name: cleanName,
    rightsHolder: cleanHolder,
    // ownerId＝注册该 IP 的平台账号（W6 工作台归属硬门的事实源，由 store
    // 在 registerIp 时写入当前账号 id）；直调本函数未给则为 null，归属
    // 判定走 ownsIp 的存量回退口径。rightsHolder 是权利方名称字符串，
    // 与账号归属是两回事，不许拿名称字符串冒充账号归属。
    ownerId: typeof ownerId === 'string' && ownerId ? ownerId : null,
    worldview: optText(worldview, WORLDVIEW_MAX, '世界观简介'),
    characters: [],
    workIds: [],
    rights: { declarant: null, declarationRef: null, scope: null, status: 'unregistered' },
    status: 'active',
    createdAt: t, updatedAt: t
  }
  chart.ips.push(ip)
  return ip
}

// IP 档案编辑（W6 工作台）：改名与世界观简介。改名与同权利方名下其他
// IP 撞名即拒；worldview 传空串＝清空（页面如实显示未提供）。
function updateIpProfile(chart, { ipId, name, worldview, at } = {}) {
  const ip = getIp(chart, ipId)
  if (name !== undefined) {
    const cleanName = cleanText(name, NAME_MAX, 'IP 名称')
    if (chart.ips.some(x => x.id !== ip.id && x.name === cleanName && x.rightsHolder === ip.rightsHolder)) {
      throw new Error('该权利方名下已有同名 IP')
    }
    ip.name = cleanName
  }
  if (worldview !== undefined) ip.worldview = optText(worldview, WORLDVIEW_MAX, '世界观简介')
  ip.updatedAt = at || new Date().toISOString()
  return ip
}

// 归属判定（W6 工作台硬门的单一事实源）：这个账号是不是这个 IP 的
// IP 方。有 ownerId（W6 起注册的 IP）只认 ownerId 严格相等；存量 IP
// （ownerId 为空）回退到「该账号是这个 IP 名下至少一件作品的创作者」
// ——作品 creatorId 是建件时落账的账号 id，不是名称字符串。
function ownsIp(chart, ip, userId) {
  if (!ip || !userId) return false
  if (ip.ownerId) return ip.ownerId === userId
  return (chart.works || []).some(w => w.ipId === ip.id && w.creatorId === userId)
}

// 权利方声明：声明人＋授权范围必填，材料引用可选（W8 审核再核材料真伪）。
// 声明齐备 → status=declared（已达上架门槛）；字段缺失抛错，不许半登记。
function declareRights(chart, { ipId, declarant, scope, declarationRef, at } = {}) {
  const ip = getIp(chart, ipId)
  ip.rights.declarant = cleanText(declarant, DECLARANT_MAX, '权利声明人')
  ip.rights.scope = cleanText(scope, SCOPE_MAX, '授权范围')
  ip.rights.declarationRef = optText(declarationRef, REF_MAX, '授权材料引用')
  if (ip.rights.status === 'unregistered') ip.rights.status = 'declared'
  ip.updatedAt = at || new Date().toISOString()
  return ip
}

// 平台确认登记：declared → registered（W8 审核队列的落账口，未声明不许确认）。
function confirmRegistration(chart, { ipId, at } = {}) {
  const ip = getIp(chart, ipId)
  if (ip.rights.status === 'unregistered') throw new Error('尚未提交权利声明，不能确认登记')
  ip.rights.status = 'registered'
  ip.updatedAt = at || new Date().toISOString()
  return ip
}

function characterRefOf(ref) {
  if (!ref || typeof ref !== 'object') throw new TypeError('角色引用无效')
  if (ref.kind === 'roster' && ref.id) return 'roster:' + ref.id
  if (ref.kind === 'work' && ref.id) return 'work:' + ref.id
  throw new RangeError('角色引用须为 roster 或 work')
}

// 角色挂 IP：幂等。kind='work' 时同步写 work.ipId 并过权利门校验存在性；
// kind='roster' 只登记归属引用（名册数据本身不改写，归属以 IP 实体为准）。
function attachCharacter(chart, { ipId, ref, at } = {}) {
  const ip = getIp(chart, ipId)
  const key = characterRefOf(ref)
  if (ref.kind === 'work') {
    const w = chartApi.getWork(chart, ref.id)
    w.ipId = ip.id
    if (!ip.workIds.includes(w.id)) ip.workIds.push(w.id)
  }
  if (!ip.characters.includes(key)) ip.characters.push(key)
  ip.updatedAt = at || new Date().toISOString()
  return ip
}
function attachWork(chart, { ipId, workId, at } = {}) {
  return attachCharacter(chart, { ipId, ref: { kind: 'work', id: workId }, at })
}
function detachWork(chart, { ipId, workId, at } = {}) {
  const ip = getIp(chart, ipId)
  const w = chartApi.getWork(chart, workId)
  if (w.ipId === ip.id) w.ipId = null
  ip.workIds = ip.workIds.filter(x => x !== workId)
  ip.characters = ip.characters.filter(x => x !== 'work:' + workId)
  ip.updatedAt = at || new Date().toISOString()
  return ip
}

// 任一作品查所属 IP：无归属如实返回未归属桶，不许拿创作者名冒充 IP。
function ipForWork(chart, work) {
  if (!work || !work.ipId) return { ...UNATTRIBUTED }
  return findIp(chart, work.ipId) || { ...UNATTRIBUTED }
}
function worksOfIp(chart, ipId) {
  const ip = getIp(chart, ipId)
  return chart.works.filter(w => w.ipId === ip.id)
}
function ipsByRightsStatus(chart, status) {
  if (!RIGHTS_STATUSES.includes(status)) throw new RangeError('权利登记状态无效')
  return (chart.ips || []).filter(x => x.rights && x.rights.status === status)
}

// —— 数据迁移（v1 → v2） ——
// 懒迁移的显式、可测版：补 ips[]、每件作品补 ipId/backstory 字段（已有值不覆盖）。
// 幂等：重复执行 changed=0。返回实数账，调用方据此回报，不许口头估。
function migrateChartV2(chart, { at } = {}) {
  const before = { version: chart.version || 1, works: (chart.works || []).length }
  if (!Array.isArray(chart.ips)) chart.ips = []
  let worksTouched = 0
  for (const w of chart.works || []) {
    let touched = false
    if (!('ipId' in w)) { w.ipId = null; touched = true }
    if (!('backstory' in w)) { w.backstory = null; touched = true }
    if (!('listingBlocked' in w)) { w.listingBlocked = null; touched = true }
    if (touched) worksTouched++
  }
  chart.version = 2
  chart.migration = { ...(chart.migration || {}), ipV2: { at: at || new Date().toISOString(), fromVersion: before.version, worksTouched } }
  return { fromVersion: before.version, toVersion: 2, worksTotal: before.works, worksTouched, ipsTotal: chart.ips.length }
}

// 回滚 v2 迁移：摘除 W1 引入的全部字段与 IP 实体，chart 退回 v1 形状。
// 注意：回滚后作品的 IP 归属信息即消失——只许在迁移未被上层消费前使用，
// 脚本层另有 .bak 原文件备份兜底。
function rollbackMigration(chart) {
  let worksTouched = 0
  for (const w of chart.works || []) {
    let touched = false
    for (const k of ['ipId', 'backstory', 'listingBlocked']) {
      if (k in w) { delete w[k]; touched = true }
    }
    if (touched) worksTouched++
  }
  const ipsRemoved = (chart.ips || []).length
  delete chart.ips
  if (chart.migration) { delete chart.migration.ipV2; if (!Object.keys(chart.migration).length) delete chart.migration }
  chart.version = 1
  return { worksTouched, ipsRemoved, toVersion: 1 }
}

// —— 示范 IP（我方 17 只的承接实体） ——
// 17 只终版名册（docs/shots_roster_restore 正本）：10 物种＋7 原创。
// 揪团（jiutuan）是第 18 位可选款、不在 17 只门面名册内，不挂示范 IP 门面集。
const DEMO_ROSTER_IDS = ['cat', 'dog', 'spoon_rabbit', 'koala', 'hedgehog', 'elephant', 'owl', 'otter', 'hamster', 'parrot', 'juanjuan', 'doudou', 'mitata', 'tuanjiu', 'mianmian', 'wenwen', 'pengpeng']
const DEMO_IP = {
  name: '崽崽 Diary 官方',
  rightsHolder: '崽崽 Diary 运营方',
  worldview: '住在手机里的原创小家伙们：每只都有自己的性子、日子和想去的地方，被领养后在主人的手机上过自己的生活，也站上崽崽榜的舞台。',
  rights: {
    declarant: '崽崽 Diary 运营方',
    scope: '全量自有权利：角色形象、名称、设定与衍生开发由权利方自有并授权本平台展示、领养与竞选使用',
    declarationRef: 'internal://zaizai-diary/official-roster',
    status: 'registered'
  }
}

// 示范 IP 运行时播种（W7）：只建实体＋挂 17 只名册角色，绝不碰作品——
// 存量作品各有归属（别家 IP／未归属），运行时播种把它们抢挂到官方名下
// 就是冒领。作品挂靠只属于 W1 的文件级迁移场景（attachDemoIp）。
// 幂等：重复执行 created=false、charactersAttached=0。
function ensureDemoRosterIp(chart, { at } = {}) {
  ensureRegistry(chart)
  let ip = chart.ips.find(x => x.name === DEMO_IP.name && x.rightsHolder === DEMO_IP.rightsHolder)
  let created = false
  if (!ip) {
    ip = createIp(chart, { name: DEMO_IP.name, rightsHolder: DEMO_IP.rightsHolder, worldview: DEMO_IP.worldview, at })
    created = true
  }
  ip.rights = { ...DEMO_IP.rights }
  if (!ip.worldview) ip.worldview = DEMO_IP.worldview
  let charactersAttached = 0
  for (const rid of DEMO_ROSTER_IDS) {
    const key = 'roster:' + rid
    if (!ip.characters.includes(key)) { attachCharacter(chart, { ipId: ip.id, ref: { kind: 'roster', id: rid }, at }); charactersAttached++ }
  }
  ip.updatedAt = at || new Date().toISOString()
  return { ip, created, charactersAttached, rosterTotal: DEMO_ROSTER_IDS.length }
}

// 建示范 IP 实体（幂等：同名同权利方已存在则复用）并把存量作品与
// 17 只名册角色挂到其名下。返回实数账：作品挂靠数、角色挂靠数。
function attachDemoIp(chart, { at } = {}) {
  ensureRegistry(chart)
  let ip = chart.ips.find(x => x.name === DEMO_IP.name && x.rightsHolder === DEMO_IP.rightsHolder)
  let created = false
  if (!ip) {
    ip = createIp(chart, { name: DEMO_IP.name, rightsHolder: DEMO_IP.rightsHolder, worldview: DEMO_IP.worldview, at })
    created = true
  }
  ip.rights = { ...DEMO_IP.rights }
  if (!ip.worldview) ip.worldview = DEMO_IP.worldview
  let worksAttached = 0
  for (const w of chart.works || []) {
    if (w.ipId !== ip.id) { attachWork(chart, { ipId: ip.id, workId: w.id, at }); worksAttached++ }
  }
  let charactersAttached = 0
  for (const rid of DEMO_ROSTER_IDS) {
    const key = 'roster:' + rid
    if (!ip.characters.includes(key)) { attachCharacter(chart, { ipId: ip.id, ref: { kind: 'roster', id: rid }, at }); charactersAttached++ }
  }
  ip.updatedAt = at || new Date().toISOString()
  return { ip, created, worksAttached, charactersAttached, worksTotal: (chart.works || []).length, rosterTotal: DEMO_ROSTER_IDS.length }
}

const api = { RIGHTS_STATUSES, UNATTRIBUTED, DEMO_IP, DEMO_ROSTER_IDS, ensureRegistry, createIp, getIp, findIp, updateIpProfile, ownsIp, declareRights, confirmRegistration, rightsListable, assertIpListable, attachCharacter, attachWork, detachWork, ipForWork, worksOfIp, ipsByRightsStatus, migrateChartV2, rollbackMigration, attachDemoIp, ensureDemoRosterIp }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).ip = api
})()
