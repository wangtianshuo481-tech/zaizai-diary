'use strict'
// 投稿页（双通道，统一参赛件）：
// 通道一 平台创作——任意创作引用 → store.submitPlatformWork（photoGen
// 管线＋审美门＋不过门自动重 roll ≤3），结果如实回显 gateScore/rolls 与
// live/draft 状态，不冒充真实 3D 生成（provider 未接入时为 demo 产出）。
// 通道二 自带投稿——自有设计主图＋动态场景图（1–6）＋一句话故事 →
// store.submitSelfWork 直接上榜。两通道进同一榜，名次只数真实领养人数。
const P = ZaizaiPlatform
const { store, t, esc } = P
const state = {
  tab: 'platform',
  platform: { title: '', story: '', price: '', sourceRef: '', provider: 'demo' },
  self: { title: '', story: '', price: '', master: '', scenes: '' },
  result: null // { ok, html }
}
const yuanToCents = v => {
  const n = parseFloat(String(v || '').trim())
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}
function readForm() {
  const f = state[state.tab]
  f.title = P.$('#f-title').value
  f.story = P.$('#f-story').value
  f.price = P.$('#f-price').value
  if (state.tab === 'platform') { f.sourceRef = P.$('#f-source').value; const pv = P.$('#f-provider'); if (pv) f.provider = pv.value }
  else { f.master = P.$('#f-master').value; f.scenes = P.$('#f-scenes').value }
}
function field(label, id, value, ph, extra) {
  return `<label>${esc(label)}<input type="text" id="${id}" value="${esc(value)}" placeholder="${esc(ph)}" ${extra || ''}></label>`
}
function render() {
  const f = state[state.tab]
  const platform = state.tab === 'platform'
  P.$('#pf-submit').innerHTML = `<section>
    <small>${esc(t('submit_kicker'))}</small>
    <h1>${esc(t('submit_title'))}</h1>
    <p>${esc(t('submit_intro'))}</p>
    <div class="pf-tabs">
      <button type="button" data-do="tab" data-value="platform" class="${platform ? 'primary' : ''}">${esc(t('tab_platform'))}</button>
      <button type="button" data-do="tab" data-value="self" class="${!platform ? 'primary' : ''}">${esc(t('tab_self'))}</button>
    </div>
    <div class="pf-form">
      ${field(t('f_title'), 'f-title', f.title, t('f_title_ph'), 'maxlength="24"')}
      ${field(t('f_story'), 'f-story', f.story, t('f_story_ph'), 'maxlength="60"')}
      ${field(t('f_price'), 'f-price', f.price, t('f_price_ph'), 'inputmode="decimal"')}
      ${platform
        ? field(t('f_source'), 'f-source', f.sourceRef, t('f_source_ph')) +
          `<label>${esc(t('f_pick'))}<input type="file" id="f-file" accept="image/*"></label>
           <label>${esc(t('gen_source_label'))}<select id="f-provider">
             <option value="demo" ${f.provider !== 'pollinations' ? 'selected' : ''}>${esc(t('gen_demo'))}</option>
             <option value="pollinations" ${f.provider === 'pollinations' ? 'selected' : ''}>${esc(t('gen_real'))}</option>
           </select></label>
           <p class="hint">${esc(t('submit_platform_note'))} ${esc(t('gen_real_note'))}</p>
           <div class="chart-actions"><button type="button" class="primary" data-do="submit-platform">${esc(t('submit_platform_btn'))}</button></div>`
        : field(t('f_master'), 'f-master', f.master, t('f_master_ph')) +
          `<label>${esc(t('f_scenes'))}<textarea id="f-scenes" placeholder="${esc(t('f_scenes_ph'))}">${esc(f.scenes)}</textarea></label>
           <p class="hint">${esc(t('submit_self_note'))}</p>
           <div class="chart-actions"><button type="button" class="primary" data-do="submit-self">${esc(t('submit_self_btn'))}</button></div>`}
    </div>
    ${state.result ? `<div class="pf-result${state.result.ok ? '' : ' err'}">${state.result.html}</div>` : ''}
  </section>`
}
document.addEventListener('change', event => {
  if (event.target && event.target.id === 'f-file' && event.target.files && event.target.files[0]) {
    const input = P.$('#f-source')
    if (input) input.value = 'upload/' + event.target.files[0].name
  }
})
P.boot('submit', render, (action, value) => {
  if (action === 'tab') { state.tab = value === 'self' ? 'self' : 'platform'; state.result = null; render(); return true }
  if (action === 'submit-platform') {
    readForm()
    const f = state.platform
    const finish = (r, sourceLabel) => {
      const src = sourceLabel ? ` ${esc(sourceLabel)}` : ''
      state.result = r.gatePassed
        ? { ok: true, html: `${esc(t('result_live', { rank: r.work.rank, score: r.gateScore, rolls: r.rolls }))}${src} <a href="work.html?id=${encodeURIComponent(r.work.id)}">${esc(t('result_view_work'))}</a> · <a href="chart.html">${esc(t('result_view_chart'))}</a>` }
        : { ok: false, html: `${esc(t('result_draft', { score: r.gateScore, rolls: r.rolls }))}${src}` }
      render()
    }
    const submitDemo = note => finish(store.submitPlatformWork({ title: f.title, story: f.story, sourceRef: f.sourceRef, priceCents: yuanToCents(f.price) }), note || t('result_source_demo'))
    if (f.provider === 'pollinations') {
      // 真实生成（免凭据 provider）：先预载主图，成功才以远程设计投稿并过
      // 同一审美门；加载失败如实回退 demo 并在结果里标注，不冒充真实生成。
      const pg = (window.DailyAvatar || {}).photoGen
      if (pg && typeof pg.remoteMasterUrl === 'function') {
        pg.setProvider('pollinations')
        const seedBase = Math.floor(Math.random() * 90000) + 1000
        const idea = (f.title + ' ' + f.story).trim()
        const master = pg.remoteMasterUrl(idea, seedBase)
        const scenes = [pg.remoteMasterUrl(idea, seedBase + 1), pg.remoteMasterUrl(idea, seedBase + 2)]
        state.result = { ok: true, html: esc(t('gen_working')) }
        render()
        const img = new Image()
        const timer = setTimeout(() => { img.src = ''; submitDemo(t('gen_fallback_note')) }, 45000)
        img.onload = () => {
          clearTimeout(timer)
          try {
            finish(store.submitPlatformWork({ title: f.title, story: f.story, sourceRef: f.sourceRef, priceCents: yuanToCents(f.price), designOverride: { master, scenes }, genSource: 'pollinations' }), t('result_source_real'))
          } catch (e) { submitDemo(t('gen_fallback_note')) }
        }
        img.onerror = () => { clearTimeout(timer); submitDemo(t('gen_fallback_note')) }
        img.src = master
        return true
      }
    }
    submitDemo()
    return true
  }
  if (action === 'submit-self') {
    readForm()
    const f = state.self
    const scenes = f.scenes.split('\n').map(s => s.trim()).filter(Boolean)
    const r = store.submitSelfWork({ title: f.title, story: f.story, master: f.master, scenes, priceCents: yuanToCents(f.price) })
    state.result = { ok: true, html: `${esc(t('result_self_live', { rank: r.work.rank }))} <a href="work.html?id=${encodeURIComponent(r.work.id)}">${esc(t('result_view_work'))}</a> · <a href="chart.html">${esc(t('result_view_chart'))}</a>` }
    render()
    return true
  }
  return false
})
