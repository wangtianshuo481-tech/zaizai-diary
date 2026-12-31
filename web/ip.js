'use strict'
// IP 档案页（IP 平台 W5，两层档案的上层）：一个 IP 一页——世界观、旗下
// 角色列表、故事线总览、领养数据、出场史。数据全部走 store.ipArchiveView
// （ip.js 实体＋story.js 故事线＋chart.js 账本现算），本页不自算任何数字。
// 无 ?id= 时是入驻 IP 列表；IP 不存在如实显示不存在，不拿别的数据顶替。
// 世界观/身世类文本只有 IP 方供稿才有：没有就如实标未提供，绝不代编。
const P = ZaizaiPlatform
const { store, t, esc, join, price, day } = P
const params = new URLSearchParams(location.search)
const ipId = params.get('id') || ''
const charId = params.get('char') || ''

function rightsBadge(ip) {
  const status = (ip.rights && ip.rights.status) || 'unregistered'
  return `<span class="badge">${esc(t('ip_rights_' + status))}</span>`
}
function demoBadge(ip) {
  const demo = store.demoIp()
  return demo && ip && demo.id === ip.id ? ` <span class="badge official">${esc(t('ip_demo_badge'))}</span>` : ''
}
// 展示件（web/showcase.js）：按名册 id 查主图/场景件；查不到如实无素材。
function showcaseOf(rosterId) {
  if (typeof ZaizaiShowcase === 'undefined') return null
  return ZaizaiShowcase.find(x => x.id === 'official-' + rosterId) || null
}
function showcaseMedia(item) {
  const lang = P.I.lang === 'en' ? 'en' : 'zh'
  const scenes = (item.scenes || []).map(s => s.type === 'video'
    ? `<video class="chart-master" src="${esc(s.src)}" autoplay muted loop playsinline></video>`
    : `<img class="chart-master" src="${esc(s.src)}" alt="${esc(item.title[lang])}" loading="lazy">`).join('')
  return `<img class="chart-master" src="${esc(item.master)}" alt="${esc(item.title[lang])}">
    <p class="story">「${esc(item.story[lang])}」</p>${scenes}`
}

function renderList(el) {
  const ips = store.listIps()
  el.innerHTML = `<section>
    <p><a href="chart.html">← ${esc(t('nav_chart'))}</a></p>
    <h1>${esc(t('ip_list_title'))}</h1>
    ${ips.length ? `<div class="chart-grid">${join(ips, ip => `<a class="chart-card" href="ip.html?id=${esc(ip.id)}">
      <h3>${esc(ip.name)} ${rightsBadge(ip)}${demoBadge(ip)}</h3>
      <p class="chart-meta">${esc(t('ip_holder_line', { name: ip.rightsHolder }))}</p>
      <p class="chart-meta">${esc(t('ip_list_meta', { c: (ip.characters || []).length, w: (ip.workIds || []).length }))}</p>
    </a>`)}</div>` : `<p>${esc(t('ip_list_empty'))}</p>`}
  </section>`
}

function charName(view, ref) {
  const c = view.characters.find(x => x.ref === ref)
  if (!c) return ref
  if (c.kind === 'work') return c.work ? c.work.title : ref
  return c.name || ref
}

function renderArchive(el) {
  let view = null
  try { view = store.ipArchiveView(ipId) } catch { view = null }
  if (!view) {
    el.innerHTML = `<section><h1>${esc(t('ip_not_found'))}</h1>
      <p>${esc(t('ip_not_found_sub'))}</p>
      <p><a class="btn" href="chart.html">${esc(t('work_back_chart'))}</a></p></section>`
    return
  }
  const ip = view.ip
  const totals = view.appearances.totals
  const charRow = c => {
    if (c.kind === 'work') {
      if (!c.work) return `<li>${esc(t('ip_work_missing'))}</li>`
      const w = c.work
      return `<li><a href="work.html?id=${esc(w.id)}"><b>${esc(w.title)}</b></a>
        <span class="chart-meta">${w.rank ? esc(t('rank_n', { n: w.rank })) + ' · ' : ''}${esc(t('adopters', { n: w.adopters }))} · ${esc(t('cheers_n', { n: w.cheers }))}</span></li>`
    }
    return `<li><a href="ip.html?id=${esc(ip.id)}&char=${esc(c.rosterId)}"><b>${esc(c.name)}</b></a> <span class="badge">${esc(t('ip_roster_tag'))}</span>
      <a class="chart-meta" href="ip.html?id=${esc(ip.id)}&char=${esc(c.rosterId)}">${esc(t('char_archive_link'))} →</a></li>`
  }
  const storyRow = s => {
    const name = charName(view, s.characterRef)
    if (s.pendingSupply) {
      return `<li><b>${esc(name)}</b> · ${esc(t('story_pending'))}</li>`
    }
    const p = s.progress || { total: 0, unlocked: 0, read: 0 }
    return `<li><b>${esc(name)}</b>${s.storyline && s.storyline.title ? ' · ' + esc(s.storyline.title) : ''}
      <span class="chart-meta">${esc(t('story_progress', { u: p.unlocked, t: p.total, r: p.read }))}${p.nextUnlockDate ? ' · ' + esc(t('story_next_unlock', { d: p.nextUnlockDate })) : (p.finished ? ' · ' + esc(t('story_finished')) : '')}</span></li>`
  }
  const hist = view.appearances
  const hasHistory = hist.seasons.length || hist.titles.length || hist.debuts.length
  el.innerHTML = `<section class="work-head">
    <p><a href="chart.html">← ${esc(t('nav_chart'))}</a> · <a href="ip.html">${esc(t('ip_list_title'))}</a></p>
    <h1>${esc(ip.name)} ${rightsBadge(ip)}</h1>
    <p class="chart-meta">${esc(t('ip_holder_line', { name: ip.rightsHolder }))} · ${esc(day(ip.createdAt))}</p>
  </section>
  <section class="trust-zone">
    <h2>${esc(t('ip_worldview_zone'))}</h2>
    ${ip.worldview ? `<p>${esc(ip.worldview)}</p>` : `<p>${esc(t('ip_worldview_missing'))}</p>`}
  </section>
  ${demoBadge(ip) && typeof ZaizaiShowcase !== 'undefined' ? `<section class="trust-zone">
    <h2>${esc(t('ip_demo_zone'))}</h2>
    <p><small>${esc(t('ip_demo_note'))}</small></p>
    ${join(ZaizaiShowcase, item => `<div class="showcase-card">
      <p><span class="badge official">${esc(t('showcase_badge'))}</span><b>${esc(item.title[P.I.lang === 'en' ? 'en' : 'zh'])}</b></p>
      ${showcaseMedia(item)}
    </div>`)}
  </section>` : ''}
  <section class="trust-zone">
    <h2>${esc(t('ip_chars_zone'))}</h2>
    ${view.characters.length ? `<ul class="pf-ledger">${join(view.characters, charRow)}</ul>` : `<p>${esc(t('ip_chars_empty'))}</p>`}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('ip_stories_zone'))}</h2>
    ${view.storylines.length ? `<ul class="pf-ledger">${join(view.storylines, storyRow)}</ul>` : `<p>${esc(t('ip_stories_empty'))}</p>`}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('ip_adopt_zone'))}</h2>
    <p class="chart-meta">${esc(t('ip_adopt_total', { n: totals.adopters }))} · ${esc(t('ip_cheers_total', { n: totals.cheers }))}</p>
    ${totals.grossCents ? `<p class="chart-meta">${esc(t('ip_money_line', { gross: price(totals.grossCents), creator: price(totals.creatorCents), platform: price(totals.platformCents) }))}</p>` : `<p class="chart-meta">${esc(t('ip_money_none'))}</p>`}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('ip_history_zone'))}</h2>
    ${hasHistory ? `
    ${hist.seasons.length ? `<ul class="pf-ledger">${join(hist.seasons, s => `<li>${esc(t('ip_hist_season', { name: s.name, n: s.works }))} · ${esc(t(s.status === 'open' ? 'ip_hist_season_open' : 'ip_hist_season_settled'))}</li>`)}</ul>` : ''}
    ${hist.titles.length ? `<ul class="pf-ledger">${join(hist.titles, x => `<li>${esc(t('ip_hist_title', { work: x.workTitle, label: x.label, season: x.seasonName }))}</li>`)}</ul>` : ''}
    ${hist.debuts.length ? `<ul class="pf-ledger">${join(hist.debuts, d => `<li>${esc(t('ip_hist_debut', { work: d.workTitle, season: d.seasonName || '' }))}</li>`)}</ul>` : ''}`
    : `<p>${esc(t('ip_history_empty'))}</p>`}
  </section>`
}

// 名册角色档案页（W7）：示范 IP 旗下 17 只的完整档案——主视觉（有展示
// 素材才出图）、性格（profiles 口吻＋facets 双面谱）、偏爱场景与小动作、
// 日常片段样本、身世（无供稿正本如实标待供稿，与作品页同一口径）、
// 故事线（空槽统一标待供稿）、出场记录（展示位出场或如实为空）。
// 数据全部来自 store.ipArchiveView 的 archive 现算，不在页面拼造。
function renderChar(el) {
  let view = null
  try { view = store.ipArchiveView(ipId) } catch { view = null }
  const entry = view && view.characters.find(c => c.kind === 'roster' && c.rosterId === charId)
  if (!view || !entry || !entry.archive) {
    el.innerHTML = `<section><h1>${esc(t('ip_not_found'))}</h1>
      <p>${esc(t('ip_not_found_sub'))}</p>
      <p><a class="btn" href="chart.html">${esc(t('work_back_chart'))}</a></p></section>`
    return
  }
  const ip = view.ip
  const a = entry.archive
  const item = showcaseOf(charId)
  const slot = view.storylines.find(s => s.characterRef === 'roster:' + charId)
  el.innerHTML = `<section class="work-head">
    <p><a href="ip.html?id=${esc(ip.id)}">← ${esc(ip.name)}</a>${demoBadge(ip)}</p>
    <h1>${esc(a.name)} <span class="badge">${esc(t('ip_roster_tag'))}</span></h1>
    <p class="chart-meta">${esc(t('work_ip_line'))} · <a href="ip.html?id=${esc(ip.id)}">${esc(ip.name)}</a> · ${esc(t('ip_holder_line', { name: ip.rightsHolder }))}</p>
  </section>
  <section class="trust-zone">
    ${item ? showcaseMedia(item) : `<p>${esc(t('char_media_missing'))}</p>`}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('char_persona_zone'))}</h2>
    ${a.voice ? `<p><b>${esc(t('char_voice'))}</b>：${esc(a.voice.tone)}</p>
    <p><b>${esc(t('char_quirk'))}</b>：${esc(a.voice.quirk)}</p>` : ''}
    ${a.facets ? `<p><b>${esc(t('char_signature'))} · ${esc(a.facets.signature.name)}</b>：${esc(a.facets.signature.desc)}</p>
    ${a.facets.contrast ? `<p><b>${esc(t('char_contrast'))} · ${esc(a.facets.contrast.name)}</b>：${esc(a.facets.contrast.desc)}</p>` : ''}` : ''}
    ${a.micro.length ? `<p><b>${esc(t('char_micro'))}</b>：${esc(a.micro.join('、'))}</p>` : ''}
    ${a.scenes.length ? `<p><b>${esc(t('char_scenes'))}</b>：${esc(a.scenes.join('、'))}</p>` : ''}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('bs_zone'))}</h2>
    <p>${esc(t('bs_missing'))}</p>
    <p><small>${esc(t('bs_missing_sub'))}</small></p>
  </section>
  <section class="trust-zone">
    <h2>${esc(t('char_story_zone'))}</h2>
    ${!slot ? `<p>${esc(t('ip_stories_empty'))}</p>` : slot.pendingSupply
      ? `<p>${esc(t('story_pending'))}</p>`
      : `<p>${slot.storyline && slot.storyline.title ? esc(slot.storyline.title) + ' · ' : ''}${esc(t('story_progress', { u: slot.progress ? slot.progress.unlocked : 0, t: slot.progress ? slot.progress.total : 0, r: slot.progress ? slot.progress.read : 0 }))}</p>`}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('char_daily_zone'))}</h2>
    ${a.greetSample ? `<p><b>${esc(t('char_greet'))}</b>：${esc(a.greetSample)}</p>` : ''}
    ${a.eventSamples.length ? `<ul class="pf-ledger">${join(a.eventSamples, e => `<li>${esc(e)}</li>`)}</ul>` : ''}
  </section>
  <section class="trust-zone">
    <h2>${esc(t('app_zone'))}</h2>
    ${item ? `<p>${esc(t('char_appear_showcase'))}</p>` : `<p>${esc(t('char_appear_none'))}</p>`}
  </section>`
}

function render() {
  const el = P.$('#pf-ip')
  if (!ipId) { renderList(el); return }
  if (charId) { renderChar(el); return }
  renderArchive(el)
}
P.boot('ip', render, () => false)
