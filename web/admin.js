// 后台管理页逻辑：独立于 SPA（web/app.js），只依赖 shared/* 与 shared/admin.js。
;(function () {
const A = globalThis.DailyAvatar
const admin = A.admin.createAdmin({ operator: '演示管理员' })
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// ── 本地演示数据 ──
admin.ingestFeedback([
  { id: 'fb-1', userId: 'user-a', type: '举报', message: '这张状态卡内容不合适', targetId: 'card-101', createdAt: '2026-12-28T08:00:00.000Z' },
  { id: 'fb-2', userId: 'user-b', type: '反馈', message: '希望增加更多发型', createdAt: '2026-12-28T08:05:00.000Z' },
  { id: 'fb-3', userId: 'user-c', type: '反馈', message: '最近压力很大，有时候不想活了', createdAt: '2026-12-28T08:10:00.000Z' }
])
const demoOrder = admin.createDemoOrder('pack_limited', 'user-a')
admin.createDemoOrder('pack_all', 'user-b')
const tracker = A.analytics.createAnalytics({ userId: 'user-a' })
tracker.track('app_launch'); tracker.track('card_save_success'); tracker.track('share_tap'); tracker.track('shop_view')

function renderReview() {
  const rows = admin.listFeedback().map(r => {
    const actions = r.status === 'pending'
      ? `<button data-act="takedown" data-id="${esc(r.id)}">下架</button>
         <button class="alt" data-act="reject" data-id="${esc(r.id)}">驳回</button>
         <button class="alt" data-act="ban" data-id="${esc(r.id)}">封禁</button>` : ''
    const trail = r.history.map(h => `${esc(h.at)} ${esc(h.operator)}：${esc(h.from)}→${esc(h.to)}`).join('<br>')
    return `<tr><td>${esc(r.id)}${r.crisis ? ' <span class="warn">⚠ 危机词</span>' : ''}</td><td>${esc(r.type)}</td>` +
      `<td>${esc(r.message)}</td><td>${esc(A.admin.STATUS_LABEL[r.status])}</td><td>${trail}</td><td>${actions}</td></tr>`
  }).join('')
  const crisisBox = `<div class="crisis"><strong>${esc(A.admin.crisisNotice.title)}</strong><br>${esc(A.admin.crisisNotice.text)}<br>` +
    `<span>触发场景：${esc(A.admin.crisisNotice.triggerScene)}</span></div>`
  document.getElementById('review').innerHTML =
    crisisBox + `<table><tr><th>编号</th><th>类型</th><th>内容</th><th>状态</th><th>处理留痕</th><th>操作</th></tr>${rows}</table>`
}
function renderTakedown() {
  const list = admin.listTakenDown()
  document.getElementById('takedown').innerHTML =
    `<div class="row"><input id="td-id" placeholder="内容 id，如 card-202"><button id="td-add">下架</button></div>` +
    (list.length ? `<table><tr><th>内容 id</th><th>处理人</th><th>时间</th><th>原因</th><th>操作</th></tr>` +
      list.map(t => `<tr><td>${esc(t.contentId)}</td><td>${esc(t.operator)}</td><td>${esc(t.at)}</td><td>${esc(t.reason)}</td>` +
        `<td><button class="alt" data-restore="${esc(t.contentId)}">恢复</button></td></tr>`).join('') + '</table>'
      : '<p>暂无下架内容。</p>')
  document.getElementById('td-add').onclick = () => {
    const v = document.getElementById('td-id').value.trim()
    if (v) { admin.takedown(v, { reason: '管理页手动下架' }); renderAll() }
  }
  document.querySelectorAll('[data-restore]').forEach(b => b.onclick = () => { admin.restore(b.dataset.restore); renderAll() })
}
const PAY_LABEL = { paid: '已支付', pending: '待支付', unpaid: '未支付' }
const REFUND_LABEL = { none: '未退款', refunding: '退款中', refunded: '已退款' }
function renderOrders() {
  const rows = admin.listOrders().map(o => {
    const next = o.refundStatus === 'none' ? `<button data-refund="refunding" data-no="${esc(o.orderNo)}">标记退款中</button>`
      : o.refundStatus === 'refunding' ? `<button data-refund="refunded" data-no="${esc(o.orderNo)}">标记已退款</button>` : ''
    return `<tr><td>${esc(o.orderNo)}</td><td>${esc(o.name)}</td><td>¥${esc(o.price)}</td><td>${esc(PAY_LABEL[o.paymentStatus] || o.paymentStatus)}</td><td>${esc(REFUND_LABEL[o.refundStatus] || o.refundStatus)}</td><td>${next}</td></tr>`
  }).join('')
  document.getElementById('orders').innerHTML =
    `<p>商品：${admin.listProducts().map(p => esc(p.name) + ' ¥' + p.price).join(' · ')}（沙箱支付，不真扣款）</p>` +
    `<table><tr><th>订单号</th><th>商品</th><th>金额</th><th>支付</th><th>退款</th><th>操作</th></tr>${rows}</table>`
  document.querySelectorAll('[data-refund]').forEach(b => b.onclick = () => { admin.markRefund(b.dataset.no, b.dataset.refund); renderAll() })
}
function renderContent() {
  const states = admin.getStates(), qs = admin.getQuestions()
  document.getElementById('content').innerHTML =
    `<p>状态文案（overlay 覆盖层，不改原数据）：</p>` +
    states.map(s => `<div class="row"><span class="tag">${esc(s.id)}</span><span>${esc(s.zh)}</span>` +
      `<input data-state="${esc(s.id)}" value="${esc((s.texts || [])[0] || '')}" size="18">` +
      `<button data-save-state="${esc(s.id)}">保存</button><button class="alt" data-del-state="${esc(s.id)}">删除</button></div>`).join('') +
    `<p>问答题目：</p>` + qs.map(q => `<div class="row"><span class="tag">${esc(q.id)}</span><span>${esc(q.title)}</span>` +
      `<button class="alt" data-del-q="${esc(q.id)}">删除</button></div>`).join('') +
    `<div class="row"><button id="rollback">回滚到原版</button><span>${admin.hasOverlayChanges() ? '有未回滚的覆盖修改' : '当前为原版'}</span></div>`
  document.querySelectorAll('[data-save-state]').forEach(b => b.onclick = () => {
    const id = b.dataset.saveState
    const input = document.querySelector(`[data-state="${CSS.escape(id)}"]`)
    const cur = admin.getStates().find(s => s.id === id)
    admin.upsertState({ ...cur, texts: [input.value] }); renderAll()
  })
  document.querySelectorAll('[data-del-state]').forEach(b => b.onclick = () => { admin.deleteState(b.dataset.delState); renderAll() })
  document.querySelectorAll('[data-del-q]').forEach(b => b.onclick = () => { admin.deleteQuestion(b.dataset.delQ); renderAll() })
  document.getElementById('rollback').onclick = () => { admin.rollbackContent(); renderAll() }
}
function renderStats() {
  const s = admin.summarizeAdmin(tracker.log())
  const feedback = { ...s.feedback, byStatus: Object.fromEntries(
    Object.entries(s.feedback.byStatus || {}).map(([k, v]) => [A.admin.STATUS_LABEL[k] || k, v])) }
  const orders = { ...s.orders, 已支付: s.orders.paid, 退款中: s.orders.refunding, 已退款: s.orders.refunded }
  delete orders.paid; delete orders.refunding; delete orders.refunded
  document.getElementById('stats').innerHTML =
    `<pre>${esc(JSON.stringify({ 事件总数: s.events.total, 激活用户: s.events.activation.activatedUsers,
      反馈: feedback, 下架与封禁: s.moderation, 订单: orders }, null, 2))}</pre>` +
    `<p>演示订单号：${esc(demoOrder.orderNo)}（统计口径复用 shared/analytics 的 summarize/metrics）</p>`
}
// ── 6 · IP 权利审核与下架（W8）：状态机正本 shared/rights.js，本区是
// 它在后台页的演示面（内存演示数据，处置口径与线上同一套函数）。
// 演示种子：一家正常待审 IP（已声明、旗下作品已上架且有人领养）＋
// 一家冒名待审 IP（冒充官方名义注册，等审核驳回）。
const rchart = A.chart.emptyChart()
const OP = '演示管理员'
const demoIpA = A.ip.createIp(rchart, { name: '雾岛工坊', rightsHolder: '雾岛工坊合同会社', worldview: '雾里的山间小兽', at: '2026-12-31T01:00:00.000Z' })
A.ip.declareRights(rchart, { ipId: demoIpA.id, declarant: '雾岛代表', scope: '角色形象与名称的展示、领养与竞选使用', declarationRef: 'doc://rights/mist-2026-001', at: '2026-12-31T01:05:00.000Z' })
const demoWork = A.chart.createWork(rchart, { creatorId: 'mist-owner', creatorName: '雾岛工坊', title: '雾丸', story: '从雾里滚出来的小家伙', channel: 'self', design: { master: 'm.png', scenes: ['s1.gif'] }, priceCents: 1200, ipId: demoIpA.id, at: '2026-12-31T01:10:00.000Z' })
A.chart.adopt(rchart, { workId: demoWork.id, userId: 'user-a', at: '2026-12-31T02:00:00.000Z' })
const demoIpB = A.ip.createIp(rchart, { name: '崽崽 Diary 官方旗舰', rightsHolder: '李某', worldview: '官方同款', at: '2026-12-31T03:00:00.000Z' })
A.ip.declareRights(rchart, { ipId: demoIpB.id, declarant: '李某', scope: '全部权利', declarationRef: 'doc://rights/fake-001', at: '2026-12-31T03:05:00.000Z' })
let rightsMsg = ''
function renderRights() {
  const R = A.rights
  const queue = R.reviewQueue(rchart)
  const queueRows = queue.map(q => {
    const v = q.verification ? `${esc(q.verification.label)}（${esc(q.verification.operator)}）` : '未核真登记'
    return `<tr><td>${esc(q.ip.name)}<br><span class="tag">${esc(q.ip.id)}</span></td><td>${esc(q.ip.rightsHolder)}</td>` +
      `<td>${esc(q.rights.declarant)}<br>${esc(q.rights.scope)}<br>材料：${esc(q.rights.declarationRef || '无')}</td>` +
      `<td>共 ${q.works.total} 件 · 上架 ${q.works.live} · 草稿 ${q.works.draft}</td><td>${v}</td>` +
      `<td><input data-reason="${esc(q.ip.id)}" placeholder="驳回理由（驳回必填）" size="16"><br>` +
      `<button data-approve="${esc(q.ip.id)}">确认登记</button> <button class="alt" data-reject="${esc(q.ip.id)}">驳回</button><br>` +
      `<select data-verdict="${esc(q.ip.id)}"><option value="verified">核真：已核真</option><option value="unverifiable">核真：无法核实</option><option value="mismatch">核真：材料不符</option></select> ` +
      `<input data-vnote="${esc(q.ip.id)}" placeholder="核验依据" size="12"> <button class="alt" data-verify="${esc(q.ip.id)}">登记核验</button></td></tr>`
  }).join('')
  const workRows = rchart.works.map(w => `<tr><td>${esc(w.title)}</td><td>${esc(w.status)}</td><td>${A.chart.adopterCount(rchart, w.id)} 人</td>` +
    `<td>${w.status === 'live' || w.status === 'debut' ? `<button class="alt" data-complain="${esc(w.id)}">以权利方名义投诉</button>` : ''}` +
    `${w.status === 'taken_down' ? `<button data-restore-work="${esc(w.id)}">恢复上架</button>` : ''}</td></tr>`).join('')
  const caseRows = R.rightsCasesFor(rchart, {}).map(c => {
    const acts = c.status === 'open' ? `<button data-uphold="${esc(c.id)}">裁决下架</button> <button class="alt" data-dismiss="${esc(c.id)}">驳回投诉</button>`
      : c.status === 'upheld_takedown' ? `<button data-restore-case="${esc(c.id)}">恢复（误下架）</button>` : ''
    return `<tr><td>${esc(c.id)}</td><td>${esc(c.targetKind)} ${esc(c.workId || c.ipId)}</td><td>${esc(c.reason)}</td><td>${esc(c.status)}</td><td>${acts}</td></tr>`
  }).join('')
  const logRows = R.moderationLogFor(rchart, {}).slice(-8).reverse().map(l =>
    `<tr><td>${esc(l.at)}</td><td>${esc(l.action)}</td><td>${esc(l.targetKind)} ${esc(l.targetId)}</td><td>${esc(l.operator)}</td><td>${esc(l.reason || '')}</td></tr>`).join('')
  document.getElementById('rights').innerHTML =
    `<p>审核队列（已声明待审，确认登记与驳回都是平台运营动作，无付费加速）：</p>` +
    (queue.length ? `<table><tr><th>IP</th><th>权利方</th><th>声明与材料</th><th>旗下作品</th><th>材料核真</th><th>操作</th></tr>${queueRows}</table>` : '<p>队列已清空。</p>') +
    `<p>作品与下架：</p><table><tr><th>作品</th><th>状态</th><th>领养</th><th>操作</th></tr>${workRows}</table>` +
    (caseRows ? `<p>权利投诉案：</p><table><tr><th>案号</th><th>对象</th><th>理由</th><th>状态</th><th>操作</th></tr>${caseRows}</table>` : '') +
    `<p>处置审计（最近 8 条）：</p><table><tr><th>时间</th><th>动作</th><th>对象</th><th>处理人</th><th>理由</th></tr>${logRows}</table>` +
    (rightsMsg ? `<p class="warn">${esc(rightsMsg)}</p>` : '')
  const run = fn => { try { rightsMsg = ''; fn() } catch (e) { rightsMsg = e.message } renderAll() }
  document.querySelectorAll('[data-approve]').forEach(b => b.onclick = () => run(() => R.approveRegistration(rchart, { ipId: b.dataset.approve, operator: OP, note: '管理页确认' })))
  document.querySelectorAll('[data-reject]').forEach(b => b.onclick = () => run(() => R.rejectRegistration(rchart, { ipId: b.dataset.reject, operator: OP, reason: document.querySelector(`[data-reason="${CSS.escape(b.dataset.reject)}"]`).value })))
  document.querySelectorAll('[data-verify]').forEach(b => b.onclick = () => run(() => R.recordVerification(rchart, { ipId: b.dataset.verify, operator: OP, verdict: document.querySelector(`[data-verdict="${CSS.escape(b.dataset.verify)}"]`).value, note: document.querySelector(`[data-vnote="${CSS.escape(b.dataset.verify)}"]`).value })))
  document.querySelectorAll('[data-complain]').forEach(b => b.onclick = () => run(() => R.fileRightsComplaint(rchart, { targetKind: 'work', workId: b.dataset.complain, complainantId: '雾岛工坊（演示投诉人）', reason: '该角色形象与我方在先作品实质相似', evidenceRef: 'doc://evidence/demo-001' })))
  document.querySelectorAll('[data-uphold]').forEach(b => b.onclick = () => run(() => R.upholdRightsCase(rchart, { caseId: b.dataset.uphold, operator: OP })))
  document.querySelectorAll('[data-dismiss]').forEach(b => b.onclick = () => run(() => R.dismissRightsCase(rchart, { caseId: b.dataset.dismiss, operator: OP, note: '证据不足' })))
  document.querySelectorAll('[data-restore-case]').forEach(b => b.onclick = () => run(() => R.restoreRightsCase(rchart, { caseId: b.dataset.restoreCase, operator: OP, note: '复核后认定误下架' })))
  document.querySelectorAll('[data-restore-work]').forEach(b => b.onclick = () => run(() => R.restoreWork(rchart, { workId: b.dataset.restoreWork, operator: OP })))
}
function renderAll() { renderReview(); renderTakedown(); renderOrders(); renderContent(); renderStats(); renderRights() }
document.getElementById('review').addEventListener('click', e => {
  const b = e.target.closest('[data-act]')
  if (b) { admin.reviewFeedback(b.dataset.id, b.dataset.act, { note: '管理页处理' }); renderAll() }
})
renderAll()
})()
