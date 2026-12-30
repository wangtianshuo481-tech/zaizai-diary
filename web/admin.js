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
function renderAll() { renderReview(); renderTakedown(); renderOrders(); renderContent(); renderStats() }
document.getElementById('review').addEventListener('click', e => {
  const b = e.target.closest('[data-act]')
  if (b) { admin.reviewFeedback(b.dataset.id, b.dataset.act, { note: '管理页处理' }); renderAll() }
})
renderAll()
})()
