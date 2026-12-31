'use strict'
// 平台页共享骨架：页头（品牌/导航/演示账号/语言）、toast、格式化与作品
// 查找。四页（chart/work/submit/creator）只写自己的渲染与动作，数据一律
// 走 web/data.js 的同一 store（同一 localStorage key），不另写业务逻辑。
// 无微信专属依赖：不调微信登录/支付/分享，账号是本地演示账号，支付沙箱。
const ZaizaiPlatform = (() => {
  const { store } = data
  const I = ZaizaiI18n
  const t = (key, vars) => I.t(key, vars)
  const $ = selector => document.querySelector(selector)
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const join = (items, fn) => items.map(fn).join('')
  const price = cents => !cents ? t('free') : '¥' + (cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2))
  const day = iso => iso ? String(iso).slice(0, 10) : ''
  // demo 生成产出的路径以 photo_demo/ 开头（photoGen 正本口径，相对于
  // 小程序 assets/ 根）；Web 页在 web/ 下，真实文件在 web/assets/photo_demo/，
  // 渲染时补 assets/ 前缀，否则平台页作品图必然 404（2026-12-31 移动端修复波）。
  const media = s => typeof s === 'string' && s.startsWith('photo_demo/') ? 'assets/' + s : s
  let timer
  function toast(message) {
    const el = $('[role=status]')
    if (!el) return
    el.textContent = message
    el.hidden = false
    clearTimeout(timer)
    timer = setTimeout(() => { el.hidden = true }, 3200)
  }
  const BRAND_SVG = '<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#ffda62" stroke="currentColor" stroke-width="2" d="M20 5Q32 -4 32 10Q46 15 35 23Q39 37 26 33Q18 45 12 33Q-2 35 5 22Q-4 12 9 10Q10 -3 20 5Z"/><path d="M14 15v3m11-3v3m-11 5q6 6 11 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>'
  function renderHeader(active) {
    const users = store.listUsers()
    const me = store.getUser()
    $('#pf-header').innerHTML =
      `<a class="brand" href="index.html">${BRAND_SVG}${esc(t('brand'))}</a>` +
      `<nav class="pf-nav" aria-label="platform">` +
      `<a class="btn${active === 'chart' ? ' active' : ''}" href="chart.html">${esc(t('nav_chart'))}</a>` +
      `<a class="btn${active === 'matrix' ? ' active' : ''}" href="matrix.html">${esc(t('nav_matrix'))}</a>` +
      `<a class="btn${active === 'shelf' ? ' active' : ''}" href="shelf.html">${esc(t('nav_shelf'))}</a>` +
      `<a class="btn${active === 'submit' ? ' active' : ''}" href="submit.html">${esc(t('nav_submit'))}</a>` +
      `<a class="btn${active === 'creator' ? ' active' : ''}" href="creator.html">${esc(t('nav_creator'))}</a>` +
      `<a class="btn" href="index.html">${esc(t('nav_home'))}</a></nav>` +
      `<span class="pf-head-extra"><select id="user" aria-label="${esc(t('switch_user'))}">` +
      join(users, u => `<option value="${esc(u.id)}" ${me && u.id === me.id ? 'selected' : ''}>${esc(u.nickname)}</option>`) +
      `</select><button type="button" data-do="lang">${esc(t('lang_toggle'))}</button></span>`
  }
  // 作品查找：榜面（当前赛季）＋推广区作品＋我创作的（含草稿/往季）＋
  // 我领养的，四路并集按 id 取——详情页因此能打开往季与出道作品。
  function findWork(workId) {
    const view = store.chartView()
    const hit = view.works.find(w => w.id === workId) || (view.promos || []).map(p => p.work).find(w => w && w.id === workId)
    if (hit) return { work: hit, view }
    try {
      const own = store.creatorCenter().works.find(w => w.id === workId)
      if (own) return { work: own, view }
    } catch { /* 未登录演示账号时 creatorCenter 可能抛错，忽略走下一路 */ }
    try {
      const adopted = store.getAdoptedWorks().find(x => x.workId === workId)
      if (adopted) return { work: adopted.work, view }
    } catch { /* 同上 */ }
    return { work: null, view }
  }
  function isPromo(workId) {
    return (store.chartView().promos || []).some(p => p.workId === workId)
  }
  // boot(render, onAction)：统一接线。onAction(action, value, el) 处理页面
  // 自有 data-do；返回 true 表示已处理。语言切换/账号切换/刷新由骨架处理。
  function boot(active, render, onAction) {
    // 示范 IP 播种（W7）：平台页打开先确保「崽崽 Diary 官方」示范 IP
    // 与 17 只名册角色＋故事线空槽在账（幂等、已齐备只读不写）。播种
    // 失败不许拖垮页面渲染——榜与档案退回无示范 IP 的如实呈现。
    try { store.ensureDemoIp() } catch { /* 播种失败不阻塞渲染 */ }
    function fullRender() { renderHeader(active); render() }
    document.addEventListener('click', event => {
      const button = event.target && event.target.closest ? event.target.closest('[data-do]') : null
      if (!button || button.disabled) return
      const action = button.dataset.do
      const value = button.dataset.value
      try {
        if (action === 'lang') { I.setLang(I.lang === 'en' ? 'zh' : 'en'); fullRender(); return }
        if (action === 'refresh') { fullRender(); return }
        if (onAction && onAction(action, value, button)) return
      } catch (error) {
        toast((error && error.message) || t('op_failed'))
      }
    })
    document.addEventListener('change', event => {
      if (event.target && event.target.id === 'user') {
        try {
          store.switchUser(event.target.value)
          fullRender()
          toast(t('switched_user'))
        } catch (error) {
          toast((error && error.message) || t('op_failed'))
        }
      }
    })
    I.onLang(() => {})
    fullRender()
    const bootEl = $('#pf-boot')
    if (bootEl) bootEl.remove()
    window.__page = { render: fullRender }
    return { render: fullRender }
  }
  return { store, I, t, $, esc, join, price, day, media, toast, renderHeader, findWork, isPromo, boot }
})()
