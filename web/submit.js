'use strict'
// IP 注册建模向导（IP 平台 W2）：投稿页升为四步向导——
// ① 注册 IP（选已有或新建）＋权利登记声明（声明人＋授权范围＋材料引用＋
//    确认勾选）；② 建模双通道（平台生成走 photoGen 管线＋审美门＋不过门
//    重 roll ≤3／自带成品上传引用）；③ 定故事（backstory 结构化供稿＋
//    线 A 故事大纲先行登记，可后补）＋三维标注（物种/性格/地区，进矩阵页）；
// ④ 定价上架（平台价格范围 ¥0–99 由 chart 层守）。
// 硬门：未做权利声明的 IP 旗下角色不能上架——store.ipWizardSubmit 只在
// 声明字段给齐时才登记声明，未登记者由 chart 层回 draft＋listingBlocked，
// 页面如实回显拦截原因，不冒充已上架。不挂 IP 的散件投稿保持旧行为，
// 归属如实显示「未归属」。
const P = ZaizaiPlatform
const { store, t, esc } = P
const state = {
  tab: 'platform',
  ipId: '',
  ipNote: null,
  ip: { name: '', holder: '', world: '', declarant: '', scope: '', ref: '', agree: false },
  platform: { title: '', story: '', sourceRef: '', provider: 'demo' },
  self: { title: '', story: '', master: '', scenes: '' },
  story: { origin: '', age: '', background: '', milestones: '', outline: '', species: '', persona: '', region: '' },
  genres: [],
  price: '',
  result: null // { ok, html }
}
const yuanToCents = v => {
  const n = parseFloat(String(v || '').trim())
  return Number.isFinite(n) ? Math.round(n * 100) : 0
}
const val = id => { const el = P.$('#' + id); return el ? el.value : '' }
function readForm() {
  const f = state[state.tab]
  f.title = val('f-title'); f.story = val('f-story')
  state.price = val('f-price')
  if (state.tab === 'platform') { f.sourceRef = val('f-source'); const pv = P.$('#f-provider'); if (pv) f.provider = pv.value }
  else { f.master = val('f-master'); f.scenes = val('f-scenes') }
  state.ip.name = val('ip-name'); state.ip.holder = val('ip-holder'); state.ip.world = val('ip-world')
  state.ip.declarant = val('ip-declarant'); state.ip.scope = val('ip-scope'); state.ip.ref = val('ip-ref')
  const ag = P.$('#ip-agree'); if (ag) state.ip.agree = !!ag.checked
  for (const k of Object.keys(state.story)) state.story[k] = val('st-' + k)
  const boxes = typeof document.querySelectorAll === 'function' ? document.querySelectorAll('input[data-genre]') : []
  if (boxes.length) state.genres = [...boxes].filter(b => b.checked).map(b => b.value)
}
function field(label, id, value, ph, extra) {
  return `<label>${esc(label)}<input type="text" id="${id}" value="${esc(value)}" placeholder="${esc(ph)}" ${extra || ''}></label>`
}
function rightsStatusText(ip) {
  if (!ip || !ip.rights) return t('wiz_rights_unregistered')
  if (ip.rights.status === 'registered') return t('wiz_rights_registered')
  if (ip.rights.status === 'declared') return t('wiz_rights_declared')
  return t('wiz_rights_unregistered')
}
function selectedIp() {
  if (!state.ipId) return null
  return store.listIps().find(x => x.id === state.ipId) || null
}
function render() {
  const f = state[state.tab]
  const platform = state.tab === 'platform'
  const ips = store.listIps()
  const sel = selectedIp()
  P.$('#pf-submit').innerHTML = `<section>
    <small>${esc(t('wiz_kicker'))}</small>
    <h1>${esc(t('wiz_title'))}</h1>
    <p>${esc(t('wiz_intro'))}</p>

    <h2>${esc(t('wiz_step1'))}</h2>
    <div class="pf-form">
      <label>${esc(t('wiz_ip_pick'))}<select id="ip-select">
        <option value="" ${!state.ipId ? 'selected' : ''}>${esc(t('wiz_ip_none'))}</option>
        ${ips.map(ip => `<option value="${esc(ip.id)}" ${state.ipId === ip.id ? 'selected' : ''}>${esc(ip.name)} · ${esc(ip.rightsHolder)}</option>`).join('')}
      </select></label>
      ${sel ? `<p class="hint">${esc(t('wiz_rights_status', { status: rightsStatusText(sel) }))}</p>` : ''}
      ${field(t('wiz_ip_new_name'), 'ip-name', state.ip.name, t('wiz_ip_new_name_ph'), 'maxlength="40"')}
      ${field(t('wiz_ip_holder'), 'ip-holder', state.ip.holder, t('wiz_ip_holder_ph'), 'maxlength="80"')}
      ${field(t('wiz_ip_world'), 'ip-world', state.ip.world, t('wiz_ip_world_ph'), 'maxlength="300"')}
      ${field(t('wiz_rights_declarant'), 'ip-declarant', state.ip.declarant, t('wiz_rights_declarant_ph'), 'maxlength="80"')}
      ${field(t('wiz_rights_scope'), 'ip-scope', state.ip.scope, t('wiz_rights_scope_ph'), 'maxlength="200"')}
      ${field(t('wiz_rights_ref'), 'ip-ref', state.ip.ref, t('wiz_rights_ref_ph'), 'maxlength="200"')}
      <label><input type="checkbox" id="ip-agree" ${state.ip.agree ? 'checked' : ''}> ${esc(t('wiz_rights_agree'))}</label>
      <div class="chart-actions"><button type="button" data-do="ip-register">${esc(t('wiz_ip_btn'))}</button></div>
      ${state.ipNote ? `<p class="hint">${state.ipNote}</p>` : ''}
    </div>

    <h2>${esc(t('wiz_step2'))}</h2>
    <div class="pf-tabs">
      <button type="button" data-do="tab" data-value="platform" class="${platform ? 'primary' : ''}">${esc(t('tab_platform'))}</button>
      <button type="button" data-do="tab" data-value="self" class="${!platform ? 'primary' : ''}">${esc(t('tab_self'))}</button>
    </div>
    <div class="pf-form">
      ${field(t('f_title'), 'f-title', f.title, t('f_title_ph'), 'maxlength="24"')}
      ${field(t('f_story'), 'f-story', f.story, t('f_story_ph'), 'maxlength="60"')}
      ${platform
        ? field(t('f_source'), 'f-source', f.sourceRef, t('f_source_ph')) +
          `<label>${esc(t('f_pick'))}<input type="file" id="f-file" accept="image/*"></label>
           <label>${esc(t('gen_source_label'))}<select id="f-provider">
             <option value="demo" ${f.provider !== 'pollinations' ? 'selected' : ''}>${esc(t('gen_demo'))}</option>
             <option value="pollinations" ${f.provider === 'pollinations' ? 'selected' : ''}>${esc(t('gen_real'))}</option>
           </select></label>
           <p class="hint">${esc(t('submit_platform_note'))} ${esc(t('gen_real_note'))}</p>`
        : field(t('f_master'), 'f-master', f.master, t('f_master_ph')) +
          `<label>${esc(t('f_scenes'))}<textarea id="f-scenes" placeholder="${esc(t('f_scenes_ph'))}">${esc(f.scenes)}</textarea></label>
           <p class="hint">${esc(t('submit_self_note'))}</p>`}
    </div>

    <h2>${esc(t('wiz_step3'))}</h2>
    <div class="pf-form">
      ${field(t('wiz_bs_origin'), 'st-origin', state.story.origin, t('wiz_bs_origin_ph'), 'maxlength="120"')}
      ${field(t('wiz_bs_age'), 'st-age', state.story.age, t('wiz_bs_age_ph'), 'maxlength="40"')}
      <label>${esc(t('wiz_bs_background'))}<textarea id="st-background" placeholder="${esc(t('wiz_bs_background_ph'))}" maxlength="600">${esc(state.story.background)}</textarea></label>
      ${field(t('wiz_bs_milestones'), 'st-milestones', state.story.milestones, t('wiz_bs_milestones_ph'), 'maxlength="600"')}
      <label>${esc(t('wiz_outline'))}<textarea id="st-outline" placeholder="${esc(t('wiz_outline_ph'))}" maxlength="300">${esc(state.story.outline)}</textarea></label>
      ${field(t('wiz_species'), 'st-species', state.story.species, t('wiz_species_ph'))}
      ${field(t('wiz_persona'), 'st-persona', state.story.persona, t('wiz_persona_ph'))}
      ${field(t('wiz_region'), 'st-region', state.story.region, t('wiz_region_ph'))}
      <p class="hint">${esc(t('wiz_tags_note'))}</p>
      <fieldset><legend>${esc(t('wiz_genres'))}</legend>
      ${((globalThis.DailyAvatar && globalThis.DailyAvatar.chart && globalThis.DailyAvatar.chart.STORY_GENRES) || []).map(g => `<label class="chk"><input type="checkbox" data-genre value="${esc(g)}"${state.genres.includes(g) ? ' checked' : ''}> ${esc(g)}</label>`).join('')}
      <p class="hint">${esc(t('wiz_genres_note'))}</p></fieldset>
    </div>

    <h2>${esc(t('wiz_step4'))}</h2>
    <div class="pf-form">
      ${field(t('f_price'), 'f-price', state.price, t('f_price_ph'), 'inputmode="decimal"')}
      <div class="chart-actions"><button type="button" class="primary" data-do="${platform ? 'submit-platform' : 'submit-self'}">${esc(platform ? t('submit_platform_btn') : t('submit_self_btn'))}</button></div>
    </div>
    ${state.result ? `<div class="pf-result${state.result.ok ? '' : ' err'}">${state.result.html}</div>` : ''}
  </section>`
}
function storyPayload() {
  const s = state.story
  const bs = {}
  if (s.origin) bs.origin = s.origin
  if (s.age) bs.age = s.age
  if (s.background) bs.background = s.background
  if (s.milestones) bs.milestones = s.milestones
  return {
    backstory: Object.keys(bs).length ? bs : undefined,
    storylineOutline: s.outline || undefined,
    species: s.species || undefined, persona: s.persona || undefined, region: s.region || undefined,
    genres: state.genres.length ? [...state.genres] : undefined
  }
}
function rightsPayload() {
  const r = state.ip
  return (r.declarant && r.scope && r.agree)
    ? { declarant: r.declarant, scope: r.scope, declarationRef: r.ref || undefined }
    : null
}
function newIpPayload() {
  return (!state.ipId && state.ip.name && state.ip.holder)
    ? { name: state.ip.name, rightsHolder: state.ip.holder, worldview: state.ip.world || undefined }
    : undefined
}
function blockedResult() {
  return { ok: false, html: esc(t('result_rights_blocked')) }
}
document.addEventListener('change', event => {
  if (!event.target) return
  if (event.target.id === 'f-file' && event.target.files && event.target.files[0]) {
    const input = P.$('#f-source')
    if (input) input.value = 'upload/' + event.target.files[0].name
  }
  if (event.target.id === 'ip-select') {
    readForm()
    state.ipId = event.target.value || ''
    state.ipNote = null
    render()
  }
})
P.boot('submit', render, (action, value) => {
  if (action === 'tab') { readForm(); state.tab = value === 'self' ? 'self' : 'platform'; state.result = null; render(); return true }
  if (action === 'ip-register') {
    readForm()
    let ip = selectedIp()
    if (!ip && state.ip.name && state.ip.holder) {
      ip = store.registerIp({ name: state.ip.name, rightsHolder: state.ip.holder, worldview: state.ip.world || undefined })
      state.ipId = ip.id
    }
    if (!ip) { state.ipNote = esc(t('wiz_ip_need')); render(); return true }
    const rp = rightsPayload()
    if (rp) ip = store.declareIpRights(ip.id, rp)
    state.ipNote = esc(t('wiz_ip_done', { name: ip.name, status: rightsStatusText(ip) }))
    render()
    return true
  }
  if (action === 'submit-platform') {
    readForm()
    const f = state.platform
    const finish = (r, sourceLabel) => {
      if (r.ip && r.ip.id) state.ipId = r.ip.id
      const src = sourceLabel ? ` ${esc(sourceLabel)}` : ''
      if (r.work.listingBlocked === 'rights_unregistered') state.result = blockedResult()
      else if (r.work.status === 'live' && r.gatePassed) {
        state.result = { ok: true, html: `${esc(t('result_live', { rank: r.work.rank, score: r.gateScore, rolls: r.rolls }))}${src} <a href="work.html?id=${encodeURIComponent(r.work.id)}">${esc(t('result_view_work'))}</a> · <a href="chart.html">${esc(t('result_view_chart'))}</a>` }
      } else {
        state.result = { ok: false, html: `${esc(t('result_draft', { score: r.gateScore, rolls: r.rolls }))}${src}` }
      }
      render()
    }
    const wizardCall = extra => store.ipWizardSubmit({
      newIp: newIpPayload(), ipId: state.ipId || null, rights: rightsPayload(), channel: 'platform',
      title: f.title, story: f.story, sourceRef: f.sourceRef, priceCents: yuanToCents(state.price),
      ...storyPayload(), ...(extra || {})
    })
    const submitDemo = note => finish(wizardCall(), note || t('result_source_demo'))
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
            finish(wizardCall({ designOverride: { master, scenes }, genSource: 'pollinations' }), t('result_source_real'))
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
    const r = store.ipWizardSubmit({
      newIp: newIpPayload(), ipId: state.ipId || null, rights: rightsPayload(), channel: 'self',
      title: f.title, story: f.story, master: f.master, scenes, priceCents: yuanToCents(state.price),
      ...storyPayload()
    })
    if (r.ip && r.ip.id) state.ipId = r.ip.id
    state.result = r.work.listingBlocked === 'rights_unregistered'
      ? blockedResult()
      : { ok: true, html: `${esc(t('result_self_live', { rank: r.work.rank }))} <a href="work.html?id=${encodeURIComponent(r.work.id)}">${esc(t('result_view_work'))}</a> · <a href="chart.html">${esc(t('result_view_chart'))}</a>` }
    render()
    return true
  }
  return false
})
