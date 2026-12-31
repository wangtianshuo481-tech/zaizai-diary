;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const chartApi = commonJS ? require('./chart') : (globalThis.DailyAvatar || {}).chart
const ipApi = commonJS ? require('./ip') : (globalThis.DailyAvatar || {}).ip

// 权利审核与下架流（IP 平台 W8，上线前最后一件）：平台侧运营状态机。
//
// 构成四件：
//   ① 审核队列：rights.status=declared 的 IP 进队列；平台审核口只有两个
//      动作——确认登记（approve → registered，走 ip.confirmRegistration）
//      与驳回（reject → 回 unregistered，理由必填并留痕给 IP 方看，旗下
//      已上架作品一律打回 draft＋listingBlocked，与 W1 硬门同一口径）。
//   ② 材料核真登记：declarationRef 的核验结论逐件登记（verified／
//      unverifiable／mismatch），处理人＋结论＋依据说明三者缺一不可。
//      本模块没有任何自动核真：不登记就没有结论，登记了也不自动改
//      rights.status——确认登记永远是审核员的显式动作，不许拿核真
//      登记冒充人工审核通过。
//   ③ 下架流：权利投诉案（rightsCases）→ 平台裁决（uphold 执行下架／
//      dismiss 驳回投诉）→ 误下架恢复（restore）。下架只改可见状态：
//      作品 status='taken_down'（出榜、不可领养/助力/推广，chart 层守口），
//      IP status='taken_down'（级联旗下作品、W1 门同步拦新作上架）。
//      已领养者权益口径写死：下架不动领养记录、不动小屋里的宠物，
//      只逐人落一条如实告知（adopterNotices）；恢复时再落一条恢复告知。
//   ④ 审计与冻结：全部处置进 moderationLog（处理人/理由/时间/对象齐全）；
//      分成账本历史永不改写——下架只在 ledgerFreezes 登记冻结范围，
//      冻结金额由 frozenLedger 从原账本现算，恢复即解冻（liftedAt 留痕）。
//
// 红线：审核是平台运营动作，本模块没有任何收费/加速参数与入口——
// 审核顺序只按进队列时间，钱买不到优先处理。

const VERDICTS = ['verified', 'unverifiable', 'mismatch']
const VERDICT_LABELS = { verified: '已核真', unverifiable: '无法核实', mismatch: '材料与声明不符' }
const REASON_MAX = 300
const NOTE_MAX = 300

function adopterTakedownText(title) {
  return '你领养的《' + title + '》因权利争议暂时下架：它仍在你的手机小屋里，照常陪伴你；只是暂时不在榜上展示，也暂时不能被新领养。平台核查处理后会再通知你。'
}
function adopterRestoreText(title) {
  return '你领养的《' + title + '》已经恢复上架：它重新回到榜上展示，也可以被新领养了。'
}

function ensureRights(chart) {
  chartApi.ensureChart({ chart })
  return chart
}
function needOperator(operator) {
  if (typeof operator !== 'string' || !operator.trim()) throw new Error('须登记处理人：平台审核是运营动作，不许匿名处置')
  return operator.trim()
}
function needText(value, max, label) {
  if (typeof value !== 'string') throw new TypeError(label + '须为文字')
  const v = value.trim()
  if (!v) throw new Error('先写' + label + '再提交')
  if (Array.from(v).length > max) throw new Error(label + '最多 ' + max + ' 字')
  return v
}
function log(chart, { action, targetKind, targetId, operator, reason = null, caseId = null, detail = null, at }) {
  const row = { id: chartApi.nextId(chart, 'ml'), action, targetKind, targetId, operator, reason, caseId, detail, at: at || new Date().toISOString() }
  chart.moderationLog.push(row)
  return row
}
function moderationLogFor(chart, { targetId, targetKind, action } = {}) {
  ensureRights(chart)
  return chart.moderationLog.filter(r =>
    (targetId == null || r.targetId === targetId) &&
    (targetKind == null || r.targetKind === targetKind) &&
    (action == null || r.action === action)).map(r => ({ ...r }))
}

// ── ① 审核队列 ──
// 队列口径：declared 即待审（W1 门允许 declared 上架，审核是平台对登记
// 真实性的事后确认面）；队列行带旗下作品计数、材料核验现状与历史处置，
// 审核员据此处置，不许只看一行状态就点确认。
function reviewQueue(chart) {
  ensureRights(chart)
  return chart.ips.filter(ip => ip.rights && ip.rights.status === 'declared').map(ip => {
    const works = chart.works.filter(w => w.ipId === ip.id)
    const verifs = chart.rightsVerifications.filter(v => v.ipId === ip.id)
    const latest = verifs.length ? verifs[verifs.length - 1] : null
    return {
      ip: { id: ip.id, name: ip.name, rightsHolder: ip.rightsHolder, status: ip.status, ownerId: ip.ownerId || null },
      rights: { ...ip.rights },
      works: { total: works.length, live: works.filter(w => w.status === 'live' || w.status === 'debut').length, draft: works.filter(w => w.status === 'draft').length, takenDown: works.filter(w => w.status === 'taken_down').length },
      verification: latest ? { verdict: latest.verdict, label: VERDICT_LABELS[latest.verdict], declarationRef: latest.declarationRef, operator: latest.operator, at: latest.at } : null,
      reviews: chart.rightsReviews.filter(r => r.ipId === ip.id).length,
      declaredAt: ip.updatedAt
    }
  })
}
function reviewHistory(chart, ipId) {
  ensureRights(chart)
  return chart.rightsReviews.filter(r => ipId == null || r.ipId === ipId).map(r => ({ ...r }))
}

function approveRegistration(chart, { ipId, operator, note, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const ip = ipApi.getIp(chart, ipId)
  if (ip.rights.status !== 'declared') throw new Error('只有待审核（已声明）的 IP 能确认登记，当前状态：' + ip.rights.status)
  const t = at || new Date().toISOString()
  ipApi.confirmRegistration(chart, { ipId, at: t })
  const row = { id: chartApi.nextId(chart, 'rv'), ipId, action: 'approve', operator: op, reason: null, note: note ? needText(note, NOTE_MAX, '审核说明') : null, forcedWorkIds: [], at: t }
  chart.rightsReviews.push(row)
  log(chart, { action: 'rights_approve', targetKind: 'ip', targetId: ipId, operator: op, at: t })
  return { review: { ...row }, ip }
}

// 驳回：回 unregistered＋理由必填。旗下已上架作品打回 draft 并写明
// listingBlocked（与 W1 建件硬门同值）——驳回不是删作品，IP 方补正
// 材料重新声明后，新作按 W1 门重新上架，旧作保持 draft 如实呈现。
function rejectRegistration(chart, { ipId, operator, reason, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const cleanReason = needText(reason, REASON_MAX, '驳回理由')
  const ip = ipApi.getIp(chart, ipId)
  if (ip.rights.status !== 'declared') throw new Error('只有待审核（已声明）的 IP 能驳回，当前状态：' + ip.rights.status)
  const t = at || new Date().toISOString()
  ip.rights.status = 'unregistered'
  ip.rights.lastRejection = { reason: cleanReason, operator: op, at: t }
  ip.updatedAt = t
  const forcedWorkIds = []
  for (const w of chart.works) {
    if (w.ipId === ip.id && (w.status === 'live' || w.status === 'debut')) {
      w.status = 'draft'
      w.listingBlocked = 'rights_unregistered'
      w.updatedAt = t
      forcedWorkIds.push(w.id)
    }
  }
  const row = { id: chartApi.nextId(chart, 'rv'), ipId, action: 'reject', operator: op, reason: cleanReason, note: null, forcedWorkIds, at: t }
  chart.rightsReviews.push(row)
  log(chart, { action: 'rights_reject', targetKind: 'ip', targetId: ipId, operator: op, reason: cleanReason, detail: { forcedWorkIds }, at: t })
  return { review: { ...row }, ip }
}

// ── ② 材料核真登记 ──
// 逐件＝逐 declarationRef：登记的引用必须与 IP 当前声明材料一致，
// 换了材料要重新核。结论只登记、不驱动任何状态流转（见模块头注）。
function recordVerification(chart, { ipId, verdict, note, operator, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  if (!VERDICTS.includes(verdict)) throw new RangeError('核验结论须为 ' + VERDICTS.join('／'))
  const cleanNote = needText(note, NOTE_MAX, '核验依据')
  const ip = ipApi.getIp(chart, ipId)
  const ref = ip.rights && ip.rights.declarationRef
  if (!ref) throw new Error('该 IP 未登记授权材料引用，无材料可核')
  const row = { id: chartApi.nextId(chart, 'vf'), ipId, declarationRef: ref, verdict, label: VERDICT_LABELS[verdict], note: cleanNote, operator: op, at: at || new Date().toISOString() }
  chart.rightsVerifications.push(row)
  log(chart, { action: 'rights_verify', targetKind: 'ip', targetId: ipId, operator: op, reason: cleanNote, detail: { declarationRef: ref, verdict }, at: row.at })
  return { ...row }
}
function verificationsFor(chart, ipId) {
  ensureRights(chart)
  return chart.rightsVerifications.filter(v => ipId == null || v.ipId === ipId).map(v => ({ ...v }))
}

// ── 分成冻结（只登记范围，金额现算，账本不改） ──
function addFreeze(chart, { scopeKind, scopeId, reason, caseId, operator, at }) {
  const row = { id: chartApi.nextId(chart, 'fz'), scopeKind, scopeId, reason, caseId: caseId || null, by: operator, at: at || new Date().toISOString(), liftedAt: null, liftedBy: null, liftNote: null }
  chart.ledgerFreezes.push(row)
  return row
}
function liftFreeze(chart, freezeId, { operator, note, at } = {}) {
  if (!freezeId) return null
  const row = chart.ledgerFreezes.find(f => f.id === freezeId)
  if (!row || row.liftedAt) return null
  row.liftedAt = at || new Date().toISOString()
  row.liftedBy = operator
  row.liftNote = note || null
  return row
}
function activeFreezes(chart) {
  ensureRights(chart)
  return chart.ledgerFreezes.filter(f => !f.liftedAt).map(f => ({ ...f }))
}
function freezeHistory(chart) {
  ensureRights(chart)
  return chart.ledgerFreezes.map(f => ({ ...f }))
}
function frozenWorkIds(chart) {
  const ids = new Set()
  for (const f of chart.ledgerFreezes) {
    if (f.liftedAt) continue
    if (f.scopeKind === 'work') ids.add(f.scopeId)
    else if (f.scopeKind === 'ip') for (const w of chart.works) if (w.ipId === f.scopeId) ids.add(w.id)
  }
  return ids
}
// 冻结金额视图：从原账本现算被冻结作品的未结算分成（沙箱口径下账本
// 只记账不结算，未冻结部分的读取与合计与 chart.creatorLedger 一致）。
// 本函数只读，调用前后 ledger 逐字不变。
function frozenLedger(chart, { workId, ipId, creatorId } = {}) {
  ensureRights(chart)
  const frozen = frozenWorkIds(chart)
  const inScope = w => !!w &&
    (workId == null || w.id === workId) &&
    (ipId == null || w.ipId === ipId) &&
    (creatorId == null || w.creatorId === creatorId)
  const byId = new Map(chart.works.map(w => [w.id, w]))
  const entries = chart.ledger.filter(l => frozen.has(l.workId) && inScope(byId.get(l.workId)))
  const total = entries.reduce((s, l) => ({ gross: s.gross + l.grossCents, creator: s.creator + l.creatorCents, platform: s.platform + l.platformCents }), { gross: 0, creator: 0, platform: 0 })
  return { entries: entries.map(e => ({ ...e })), total, frozenWorkIds: [...frozen].filter(id => inScope(byId.get(id))) }
}

// ── 已领养者告知 ──
function notifyAdopters(chart, { work, kind, caseId, at }) {
  const text = kind === 'takedown' ? adopterTakedownText(work.title) : adopterRestoreText(work.title)
  const seen = new Set()
  const rows = []
  for (const a of chart.adoptions) {
    if (a.workId !== work.id || seen.has(a.userId)) continue
    seen.add(a.userId)
    const row = { id: chartApi.nextId(chart, 'nt'), userId: a.userId, workId: work.id, ipId: work.ipId || null, kind, text, caseId: caseId || null, at: at || new Date().toISOString(), readAt: null }
    chart.adopterNotices.push(row)
    rows.push(row)
  }
  return rows
}
function noticesForUser(chart, userId) {
  ensureRights(chart)
  return chart.adopterNotices.filter(n => n.userId === userId).map(n => ({ ...n }))
}

// ── ③ 下架与恢复（作品级） ──
function takedownWork(chart, { workId, operator, reason, caseId = null, cascadeFromIpId = null, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const cleanReason = needText(reason, REASON_MAX, '下架原因')
  const w = chartApi.getWork(chart, workId)
  if (w.status === 'taken_down') throw new Error('作品已经是下架状态')
  if (w.status !== 'live' && w.status !== 'debut') throw new Error('只有已上架作品能下架，当前状态：' + w.status)
  const t = at || new Date().toISOString()
  const freeze = addFreeze(chart, { scopeKind: 'work', scopeId: w.id, reason: cleanReason, caseId, operator: op, at: t })
  w.statusBeforeTakedown = w.status
  w.status = 'taken_down'
  w.takedown = { by: op, reason: cleanReason, at: t, caseId, cascadeFromIpId, freezeId: freeze.id }
  w.updatedAt = t
  const notices = notifyAdopters(chart, { work: w, kind: 'takedown', caseId, at: t })
  log(chart, { action: 'work_takedown', targetKind: 'work', targetId: w.id, operator: op, reason: cleanReason, caseId, detail: { cascadeFromIpId, freezeId: freeze.id, adoptersNotified: notices.length }, at: t })
  return { work: w, freeze: { ...freeze }, notices: notices.map(n => ({ ...n })) }
}
function restoreWork(chart, { workId, operator, note, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const w = chartApi.getWork(chart, workId)
  if (w.status !== 'taken_down') throw new Error('作品不在下架状态，无需恢复')
  const td = w.takedown || {}
  if (td.cascadeFromIpId) {
    const ip = ipApi.findIp(chart, td.cascadeFromIpId)
    if (ip && ip.status === 'taken_down') throw new Error('所属 IP 仍在下架中：先恢复 IP，再恢复这件作品')
  }
  const t = at || new Date().toISOString()
  liftFreeze(chart, td.freezeId, { operator: op, note, at: t })
  w.status = w.statusBeforeTakedown || 'live'
  w.statusBeforeTakedown = null
  w.takedown = null
  w.updatedAt = t
  const notices = notifyAdopters(chart, { work: w, kind: 'restore', caseId: td.caseId || null, at: t })
  log(chart, { action: 'work_restore', targetKind: 'work', targetId: w.id, operator: op, reason: note || null, caseId: td.caseId || null, detail: { restoredTo: w.status, adoptersNotified: notices.length }, at: t })
  return { work: w, notices: notices.map(n => ({ ...n })) }
}

// ── ③ 下架与恢复（IP 级，级联旗下作品） ──
function takedownIp(chart, { ipId, operator, reason, caseId = null, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const cleanReason = needText(reason, REASON_MAX, '下架原因')
  const ip = ipApi.getIp(chart, ipId)
  if (ip.status === 'taken_down') throw new Error('该 IP 已经是下架状态')
  const t = at || new Date().toISOString()
  const freeze = addFreeze(chart, { scopeKind: 'ip', scopeId: ip.id, reason: cleanReason, caseId, operator: op, at: t })
  ip.statusBeforeTakedown = ip.status
  ip.status = 'taken_down'
  ip.takedown = { by: op, reason: cleanReason, at: t, caseId, freezeId: freeze.id }
  ip.updatedAt = t
  const cascaded = []
  for (const w of chart.works) {
    if (w.ipId !== ip.id) continue
    if (w.status !== 'live' && w.status !== 'debut') continue   // draft/已单独下架的作品不动，恢复时也不连带
    cascaded.push(takedownWork(chart, { workId: w.id, operator: op, reason: cleanReason, caseId, cascadeFromIpId: ip.id, at: t }).work.id)
  }
  log(chart, { action: 'ip_takedown', targetKind: 'ip', targetId: ip.id, operator: op, reason: cleanReason, caseId, detail: { freezeId: freeze.id, cascadedWorkIds: cascaded }, at: t })
  return { ip, freeze: { ...freeze }, cascadedWorkIds: cascaded }
}
function restoreIp(chart, { ipId, operator, note, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const ip = ipApi.getIp(chart, ipId)
  if (ip.status !== 'taken_down') throw new Error('该 IP 不在下架状态，无需恢复')
  const t = at || new Date().toISOString()
  const td = ip.takedown || {}
  liftFreeze(chart, td.freezeId, { operator: op, note, at: t })
  ip.status = ip.statusBeforeTakedown || 'active'
  ip.statusBeforeTakedown = null
  ip.takedown = null
  ip.updatedAt = t
  const restored = []
  for (const w of chart.works) {
    if (w.ipId !== ip.id || w.status !== 'taken_down') continue
    if (!w.takedown || w.takedown.cascadeFromIpId !== ip.id) continue   // 只恢复被本次级联下架的件
    restored.push(restoreWork(chart, { workId: w.id, operator: op, note, at: t }).work.id)
  }
  log(chart, { action: 'ip_restore', targetKind: 'ip', targetId: ip.id, operator: op, reason: note || null, caseId: td.caseId || null, detail: { restoredWorkIds: restored }, at: t })
  return { ip, restoredWorkIds: restored }
}

// ── ③ 权利投诉案 ──
// 投诉只立案、不自动下架：下架是平台看过投诉后的裁决动作（uphold）。
// 案状态机：open → dismissed（投诉不成立）／upheld_takedown（裁决下架）
// → restored（误下架恢复，终态）。全程 history 留痕。
function fileRightsComplaint(chart, { targetKind, workId, ipId, complainantId, reason, evidenceRef, at } = {}) {
  ensureRights(chart)
  if (!['work', 'ip'].includes(targetKind)) throw new RangeError('投诉对象须为 work 或 ip')
  if (!complainantId) throw new Error('缺少投诉人')
  const cleanReason = needText(reason, REASON_MAX, '投诉理由')
  let cleanWorkId = null, cleanIpId = null
  if (targetKind === 'work') { cleanWorkId = chartApi.getWork(chart, workId).id }
  else { cleanIpId = ipApi.getIp(chart, ipId).id }
  const t = at || new Date().toISOString()
  const row = { id: chartApi.nextId(chart, 'rc'), targetKind, workId: cleanWorkId, ipId: cleanIpId,
    complainantId, reason: cleanReason, evidenceRef: evidenceRef ? needText(evidenceRef, 200, '证据引用') : null,
    status: 'open', createdAt: t, history: [{ action: 'file', operator: complainantId, note: cleanReason, at: t }] }
  chart.rightsCases.push(row)
  log(chart, { action: 'complaint_file', targetKind, targetId: cleanWorkId || cleanIpId, operator: complainantId, reason: cleanReason, caseId: row.id, at: t })
  return { ...row }
}
function getCase(chart, caseId) {
  const row = chart.rightsCases.find(x => x.id === caseId)
  if (!row) throw new Error('投诉案不存在')
  return row
}
function rightsCasesFor(chart, { status, ipId, workId } = {}) {
  ensureRights(chart)
  return chart.rightsCases.filter(c =>
    (status == null || c.status === status) &&
    (ipId == null || c.ipId === ipId) &&
    (workId == null || c.workId === workId)).map(c => ({ ...c, history: c.history.map(h => ({ ...h })) }))
}
function dismissRightsCase(chart, { caseId, operator, note, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const row = getCase(chart, caseId)
  if (row.status !== 'open') throw new Error('只有待裁决的投诉案能驳回，当前状态：' + row.status)
  const t = at || new Date().toISOString()
  row.status = 'dismissed'
  row.history.push({ action: 'dismiss', operator: op, note: note || null, at: t })
  log(chart, { action: 'complaint_dismiss', targetKind: row.targetKind, targetId: row.workId || row.ipId, operator: op, reason: note || null, caseId: row.id, at: t })
  return { ...row }
}
function upholdRightsCase(chart, { caseId, operator, note, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const row = getCase(chart, caseId)
  if (row.status !== 'open') throw new Error('只有待裁决的投诉案能裁决下架，当前状态：' + row.status)
  const t = at || new Date().toISOString()
  const reason = '权利投诉案 ' + row.id + ' 裁决下架：' + row.reason
  const detail = row.targetKind === 'work'
    ? takedownWork(chart, { workId: row.workId, operator: op, reason, caseId: row.id, at: t })
    : takedownIp(chart, { ipId: row.ipId, operator: op, reason, caseId: row.id, at: t })
  row.status = 'upheld_takedown'
  row.history.push({ action: 'uphold', operator: op, note: note || null, at: t })
  log(chart, { action: 'complaint_uphold', targetKind: row.targetKind, targetId: row.workId || row.ipId, operator: op, reason: note || null, caseId: row.id, at: t })
  return { case: { ...row }, detail }
}
function restoreRightsCase(chart, { caseId, operator, note, at } = {}) {
  ensureRights(chart)
  const op = needOperator(operator)
  const row = getCase(chart, caseId)
  if (row.status !== 'upheld_takedown') throw new Error('只有已裁决下架的投诉案能恢复，当前状态：' + row.status)
  const t = at || new Date().toISOString()
  const detail = row.targetKind === 'work'
    ? restoreWork(chart, { workId: row.workId, operator: op, note, at: t })
    : restoreIp(chart, { ipId: row.ipId, operator: op, note, at: t })
  row.status = 'restored'
  row.history.push({ action: 'restore', operator: op, note: note || null, at: t })
  log(chart, { action: 'complaint_restore', targetKind: row.targetKind, targetId: row.workId || row.ipId, operator: op, reason: note || null, caseId: row.id, at: t })
  return { case: { ...row }, detail }
}

const api = { VERDICTS, VERDICT_LABELS, adopterTakedownText, adopterRestoreText, ensureRights, reviewQueue, reviewHistory, approveRegistration, rejectRegistration, recordVerification, verificationsFor, fileRightsComplaint, getCase, rightsCasesFor, dismissRightsCase, upholdRightsCase, restoreRightsCase, takedownWork, restoreWork, takedownIp, restoreIp, activeFreezes, freezeHistory, frozenLedger, noticesForUser, moderationLogFor }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).rights = api
})()
