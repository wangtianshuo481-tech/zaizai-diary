;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const shop = commonJS ? require('./shop') : (globalThis.DailyAvatar || {}).shop
const statesMod = commonJS ? require('./states') : (globalThis.DailyAvatar || {}).states
const questionsMod = commonJS ? require('./questions') : (globalThis.DailyAvatar || {}).questions
const analyticsMod = commonJS ? require('./analytics') : (globalThis.DailyAvatar || {}).analytics

function copy(v) { return JSON.parse(JSON.stringify(v)) }

// ── 危机提示文案（#28 专项）──
// 号码核对（2026-12-28 浏览器搜索）：12356 为国家卫生健康委设置的全国统一心理
// 援助热线（国卫医政函〔2024〕259号，2025-05-01 前全国开通）；希望24热线
// 400-161-9995 为 24 小时全国公益心理危机干预热线。
const crisisNotice = Object.freeze({
  title: '如果你正处在危机中，请先联系专业援助',
  text: '你不是一个人。若你有伤害自己或结束生命的念头，请立刻拨打全国统一心理援助热线 12356，或希望24热线 400-161-9995（24 小时）；情况紧急时请拨打 110 或 120，或前往最近的医院急诊。',
  hotlines: Object.freeze([
    { name: '全国统一心理援助热线', number: '12356', hours: '24 小时' },
    { name: '希望24热线', number: '400-161-9995', hours: '24 小时' }
  ]),
  // 触发场景：留言/反馈/举报内容命中危机词时，审核区优先展示本提示并置顶该条。
  triggerScene: '留言、反馈或举报内容包含自伤/自杀等危机词时优先展示，审核员先确认安全提示已触达再做其他处理',
  keywords: Object.freeze(['自杀', '自伤', '不想活', '结束生命', '轻生', '伤害自己', '活不下去', '割腕'])
})

function detectCrisis(text) {
  if (typeof text !== 'string') return false
  return crisisNotice.keywords.some(k => text.includes(k))
}

// ── 举报/反馈审核状态机 ──
// 记录结构对齐 cloudfunctions/submitFeedback：{id|_id, userId, type:'反馈'|'举报',
// message, createdAt, status:'pending'}。本地状态机：
// pending(待处理) → taken_down(已下架) / rejected(已驳回) / banned(已封禁)，终态不可再流转。
const FEEDBACK_FLOW = Object.freeze({
  pending: Object.freeze(['taken_down', 'rejected', 'banned']),
  taken_down: Object.freeze([]), rejected: Object.freeze([]), banned: Object.freeze([])
})
const ACTION_TO_STATUS = Object.freeze({ takedown: 'taken_down', reject: 'rejected', ban: 'banned' })
const STATUS_LABEL = Object.freeze({ pending: '待处理', taken_down: '已下架', rejected: '已驳回', banned: '已封禁' })

// ── 订单退款流转（对齐 shared/shop 的 refundStatus 口径）──
// none(无退款) → refunding(退款中) → refunded(已退款)；沙箱口径，只标记不真扣款。
const REFUND_FLOW = Object.freeze({ none: ['refunding'], refunding: ['refunded'], refunded: [] })

function createAdmin(options = {}) {
  const now = options.now || (() => new Date().toISOString())
  const defaultOperator = options.operator || 'admin'
  const feedbacks = new Map()
  const orders = new Map()
  const takenDown = new Map() // contentId -> {contentId, operator, at, reason}
  const bannedUsers = new Set()

  // ---- 审核队列 ----
  function ingestFeedback(records) {
    const list = Array.isArray(records) ? records : [records]
    return list.map(r => {
      if (!r || !['反馈', '举报'].includes(r.type) || typeof r.message !== 'string' || !r.message.trim()) {
        throw new Error('反馈记录无效：须含 type(反馈/举报) 与非空 message')
      }
      const id = r.id ?? r._id
      if (id == null || id === '') throw new Error('反馈记录缺少 id')
      if (feedbacks.has(id)) throw new Error('反馈记录重复：' + id)
      const rec = {
        id, userId: r.userId ?? null, type: r.type, message: r.message,
        targetId: r.targetId ?? r.contentId ?? null,
        createdAt: r.createdAt || now(), status: 'pending',
        crisis: detectCrisis(r.message), history: []
      }
      feedbacks.set(id, rec)
      return copy(rec)
    })
  }
  // 危机条目置顶，其余按创建时间升序（先来先审）。
  function listFeedback(filter = {}) {
    let out = Array.from(feedbacks.values())
    if (filter.status) out = out.filter(r => r.status === filter.status)
    out.sort((a, b) => (b.crisis - a.crisis) || String(a.createdAt).localeCompare(String(b.createdAt)))
    return copy(out)
  }
  function getFeedback(id) {
    const rec = feedbacks.get(id)
    if (!rec) throw new Error('反馈不存在：' + id)
    return copy(rec)
  }
  function reviewFeedback(id, action, opts = {}) {
    const rec = feedbacks.get(id)
    if (!rec) throw new Error('反馈不存在：' + id)
    const to = ACTION_TO_STATUS[action]
    if (!to) throw new Error('未知审核动作：' + action)
    if (!FEEDBACK_FLOW[rec.status].includes(to)) {
      throw new Error('状态不可流转：' + rec.status + ' → ' + to)
    }
    const entry = { operator: opts.operator || defaultOperator, at: now(), action, from: rec.status, to, note: opts.note || '' }
    rec.status = to
    rec.history.push(entry)
    if (to === 'taken_down') {
      const cid = opts.contentId ?? rec.targetId
      if (cid != null) takenDown.set(cid, { contentId: cid, operator: entry.operator, at: entry.at, reason: opts.note || '审核下架' })
    }
    if (to === 'banned' && rec.userId != null) bannedUsers.add(rec.userId)
    return copy(rec)
  }

  // ---- 内容下架登记 ----
  function takedown(contentId, opts = {}) {
    if (contentId == null || contentId === '') throw new Error('内容 id 无效')
    takenDown.set(contentId, { contentId, operator: opts.operator || defaultOperator, at: now(), reason: opts.reason || '' })
    return listTakenDown()
  }
  function restore(contentId) { takenDown.delete(contentId); return listTakenDown() }
  function isTakenDown(id) { return takenDown.has(id) }
  function listTakenDown() { return copy(Array.from(takenDown.values())) }
  function isBanned(userId) { return bannedUsers.has(userId) }
  function listBanned() { return Array.from(bannedUsers) }

  // ---- 商品/订单/退款（结构对齐 shared/shop）----
  function listProducts() { return copy(shop ? shop.products : []) }
  function addOrder(order) {
    if (!order || !order.orderNo) throw new Error('订单缺少 orderNo')
    if (orders.has(order.orderNo)) throw new Error('订单重复：' + order.orderNo)
    const rec = { refundStatus: 'none', paymentStatus: 'pending', ...copy(order), refundHistory: [] }
    orders.set(rec.orderNo, rec)
    return copy(rec)
  }
  function createDemoOrder(productId, userId) {
    if (!shop) throw new Error('shop 模块未加载')
    return addOrder(shop.sandboxPay(shop.createOrder(productId, userId)))
  }
  function listOrders(filter = {}) {
    let out = Array.from(orders.values())
    if (filter.refundStatus) out = out.filter(o => o.refundStatus === filter.refundStatus)
    if (filter.paymentStatus) out = out.filter(o => o.paymentStatus === filter.paymentStatus)
    return copy(out)
  }
  function markRefund(orderNo, to, opts = {}) {
    const rec = orders.get(orderNo)
    if (!rec) throw new Error('订单不存在：' + orderNo)
    if (!(REFUND_FLOW[rec.refundStatus] || []).includes(to)) {
      throw new Error('退款状态不可流转：' + rec.refundStatus + ' → ' + to)
    }
    rec.refundHistory.push({ operator: opts.operator || defaultOperator, at: now(), from: rec.refundStatus, to, note: opts.note || '', sandbox: true })
    rec.refundStatus = to
    return copy(rec)
  }

  // ---- 文案/题目 overlay（不改 states.js / questions.js 原文件）----
  const baseStates = copy(statesMod ? statesMod.states : [])
  const baseQuestions = copy(questionsMod ? questionsMod.questions : [])
  const overlay = { states: {}, questions: {}, addedStates: [], addedQuestions: [] }
  function effectiveStates() {
    const out = []
    for (const s of baseStates) {
      const patch = overlay.states[s.id]
      if (patch === null) continue
      out.push(patch ? { ...copy(s), ...copy(patch), id: s.id } : copy(s))
    }
    return out.concat(copy(overlay.addedStates))
  }
  function effectiveQuestions() {
    const out = []
    for (const q of baseQuestions) {
      const patch = overlay.questions[q.id]
      if (patch === null) continue
      out.push(patch ? { ...copy(q), ...copy(patch), id: q.id } : copy(q))
    }
    return out.concat(copy(overlay.addedQuestions))
  }
  function upsertState(item) {
    if (!item || !item.id) throw new Error('状态缺少 id')
    if (baseStates.some(s => s.id === item.id)) { overlay.states[item.id] = copy(item); return effectiveStates() }
    const i = overlay.addedStates.findIndex(s => s.id === item.id)
    if (i >= 0) overlay.addedStates[i] = copy(item); else overlay.addedStates.push(copy(item))
    return effectiveStates()
  }
  function deleteState(id) {
    if (baseStates.some(s => s.id === id)) overlay.states[id] = null
    overlay.addedStates = overlay.addedStates.filter(s => s.id !== id)
    return effectiveStates()
  }
  function upsertQuestion(item) {
    if (!item || !item.id || !Array.isArray(item.options)) throw new Error('题目缺少 id/options')
    if (baseQuestions.some(q => q.id === item.id)) { overlay.questions[item.id] = copy(item); return effectiveQuestions() }
    const i = overlay.addedQuestions.findIndex(q => q.id === item.id)
    if (i >= 0) overlay.addedQuestions[i] = copy(item); else overlay.addedQuestions.push(copy(item))
    return effectiveQuestions()
  }
  function deleteQuestion(id) {
    if (baseQuestions.some(q => q.id === id)) overlay.questions[id] = null
    overlay.addedQuestions = overlay.addedQuestions.filter(q => q.id !== id)
    return effectiveQuestions()
  }
  function rollbackContent() {
    overlay.states = {}; overlay.questions = {}; overlay.addedStates = []; overlay.addedQuestions = []
    return { states: effectiveStates(), questions: effectiveQuestions() }
  }
  function hasOverlayChanges() {
    return Object.keys(overlay.states).length > 0 || Object.keys(overlay.questions).length > 0 ||
      overlay.addedStates.length > 0 || overlay.addedQuestions.length > 0
  }

  // ---- 基础数据统计（复用 shared/analytics 的 summarize/metrics 口径）----
  function summarizeAdmin(events = []) {
    if (!analyticsMod) throw new Error('analytics 模块未加载')
    const orderList = Array.from(orders.values())
    const fb = Array.from(feedbacks.values())
    const byStatus = {}
    for (const r of fb) byStatus[r.status] = (byStatus[r.status] || 0) + 1
    const paid = orderList.filter(o => o.paymentStatus === 'paid')
    return {
      events: analyticsMod.summarize(events),
      metrics: analyticsMod.metrics(events),
      feedback: { total: fb.length, byStatus, crisis: fb.filter(r => r.crisis).length },
      moderation: { takenDown: takenDown.size, bannedUsers: bannedUsers.size },
      orders: {
        total: orderList.length, paid: paid.length,
        refunding: orderList.filter(o => o.refundStatus === 'refunding').length,
        refunded: orderList.filter(o => o.refundStatus === 'refunded').length,
        // 沙箱口径：已支付且未退款订单金额合计，不代表真实收款。
        sandboxRevenue: paid.filter(o => o.refundStatus !== 'refunded').reduce((s, o) => s + (o.price || 0), 0)
      }
    }
  }

  return {
    ingestFeedback, listFeedback, getFeedback, reviewFeedback,
    takedown, restore, isTakenDown, listTakenDown, isBanned, listBanned,
    listProducts, addOrder, createDemoOrder, listOrders, markRefund,
    getStates: effectiveStates, getQuestions: effectiveQuestions,
    upsertState, deleteState, upsertQuestion, deleteQuestion,
    rollbackContent, hasOverlayChanges, getOverlay: () => copy(overlay),
    summarizeAdmin
  }
}

const api = { createAdmin, crisisNotice, detectCrisis, FEEDBACK_FLOW, REFUND_FLOW, STATUS_LABEL, ACTION_TO_STATUS }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).admin = api
})()
