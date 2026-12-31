'use strict'
// IP 档案页（IP 平台 W5，两层档案的上层）：一个 IP 一页——世界观、旗下
// 角色列表、故事线总览、领养数据、出场史。数据全部走 store.ipArchiveView
// （ip.js 实体＋story.js 故事线＋chart.js 账本现算），本页不自算任何数字。
// 无 ?id= 时是入驻 IP 列表；IP 不存在如实显示不存在，不拿别的数据顶替。
// 世界观/身世类文本只有 IP 方供稿才有：没有就如实标未提供，绝不代编。
const P = ZaizaiPlatform
const { store, t, esc, join, price, day } = P
const ipId = new URLSearchParams(location.search).get('id') || ''

function rightsBadge(ip) {
  const status = (ip.rights && ip.rights.status) || 'unregistered'
  return `<span class="badge">${esc(t('ip_rights_' + status))}</span>`
}

function renderList(el) {
  const ips = store.listIps()
  el.innerHTML = `<section>
    <p><a href="chart.html">← ${esc(t('nav_chart'))}</a></p>
    <h1>${esc(t('ip_list_title'))}</h1>
    ${ips.length ? `<div class="chart-grid">${join(ips, ip => `<a class="chart-card" href="ip.html?id=${esc(ip.id)}">
      <h3>${esc(ip.name)} ${rightsBadge(ip)}</h3>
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
    return `<li><b>${esc(c.name)}</b> <span class="badge">${esc(t('ip_roster_tag'))}</span></li>`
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

function render() {
  const el = P.$('#pf-ip')
  if (!ipId) { renderList(el); return }
  renderArchive(el)
}
P.boot('ip', render, () => false)
