'use strict'
// 榜单页完整版（全球 Web 平台主载体）：常设榜＋赛季＋推广位分区＋价格/
// 人数/名次联动，全走 store.chartView()（自然榜与推广区分开返回、分区
// 渲染，绝不混排）。作品行点击进作品详情页（work.html?id=）走领养确认
// 流；助力可在此页直接点。口径与小程序端完全一致：名次只数去重领养人数。
const P = ZaizaiPlatform
const { store, t, esc, join, price, day } = P

function titleBadges(work) {
  return join(work.titles || [], label => `<span class="badge">${esc(P.I.titleText(label))}</span>`)
}
function debutBadge(work) {
  return work.status === 'debut' ? `<span class="badge debut">${esc(t('debut_badge'))}</span>` : ''
}
function workRow(work, adopted) {
  return `<section class="chart-work">
    <div class="chart-row" data-do="open" data-value="${esc(work.id)}" role="link" tabindex="0">
      <span class="chart-rank${work.rank <= 3 ? ' top' : ''}">${work.rank}</span>
      <img class="chart-thumb" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
      <span class="chart-main"><b>${esc(work.title)} ${debutBadge(work)}</b>
        <span class="chart-meta">${work.ip && work.ip.id ? esc(t('chart_ip_line', { name: work.ip.name })) + ' · ' : ''}${esc(t('creator_by', { name: work.creatorName }))} · ${price(work.priceCents)}${titleBadges(work)}</span></span>
      <span class="chart-nums"><b>${esc(t('adopters', { n: work.adopters }))}</b>${esc(t('cheers_n', { n: work.cheers }))}</span>
    </div>
    <div class="chart-actions">
      <a class="btn" href="work.html?id=${encodeURIComponent(work.id)}">${esc(t('result_view_work'))}${adopted ? ' · ' + esc(t('work_adopted')) : ''}</a>
      <button type="button" data-do="cheer" data-value="${esc(work.id)}">${esc(t('cheer_btn'))}</button>
    </div>
  </section>`
}
function promoCard(promo) {
  const work = promo.work
  if (!work) return ''
  return `<div class="promo-card">
    <div class="chart-row" data-do="open" data-value="${esc(work.id)}" role="link" tabindex="0">
      <span class="badge promo">${esc(promo.label === '推广' ? t('promo_label') : promo.label)}</span>
      <img class="chart-thumb" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
      <span class="chart-main"><b>${esc(work.title)} ${debutBadge(work)}</b>
        <span class="chart-meta">${esc(t('creator_by', { name: work.creatorName }))} · ${price(work.priceCents)} · ${day(promo.startsAt)} – ${day(promo.endsAt)}</span></span>
      ${Number.isFinite(work.adopters) ? `<span class="chart-nums"><b>${esc(t('adopters', { n: work.adopters }))}</b></span>` : ''}
    </div>
  </div>`
}
function showcaseCard(item, demoIp) {
  const lang = P.I.lang === 'en' ? 'en' : 'zh'
  const scenes = (item.scenes || []).map(s => s.type === 'video'
    ? `<video class="chart-master" src="${esc(s.src)}" autoplay muted loop playsinline></video>`
    : `<img class="chart-master" src="${esc(s.src)}" alt="${esc(item.title[lang])}" loading="lazy">`).join('')
  // 展示件并入示范 IP（W7）：卡片链进示范 IP 的角色档案页（名册内的
  // 三只直达角色页；揪团是第 18 位可选款、不在 17 只名册内，链 IP 页）。
  const rosterId = item.id.replace(/^official-/, '')
  const href = demoIp ? (demoIp.characters.includes('roster:' + rosterId)
    ? `ip.html?id=${esc(demoIp.id)}&char=${esc(rosterId)}`
    : `ip.html?id=${esc(demoIp.id)}`) : 'ip.html'
  return `<div class="showcase-card">
    <p><span class="badge official">${esc(t('showcase_badge'))}</span><b>${esc(item.title[lang])}</b></p>
    <a href="${href}"><img class="chart-master" src="${esc(item.master)}" alt="${esc(item.title[lang])}"></a>
    <p class="story">「${esc(item.story[lang])}」</p>
    ${scenes}
    <p><a class="btn" href="${href}">${esc(t('char_archive_link'))} · ${esc(item.title[lang])}</a></p>
  </div>`
}
function predictRow(row, predictedIds) {
  const work = row.work
  if (!work) return ''
  const predicted = predictedIds.includes(work.id)
  return `<section class="chart-work">
    <div class="chart-row" data-do="open" data-value="${esc(work.id)}" role="link" tabindex="0">
      <span class="chart-rank${row.rank <= 3 ? ' top' : ''}">${row.rank}</span>
      <img class="chart-thumb" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
      <span class="chart-main"><b>${esc(work.title)} ${debutBadge(work)}</b>
        <span class="chart-meta">${esc(t('creator_by', { name: work.creatorName }))} · ${price(work.priceCents)}</span></span>
      <span class="chart-nums"><b>${esc(t('predictors_n', { n: row.predictors }))}</b>${esc(t('adopters', { n: row.adopters }))}</span>
    </div>
    <div class="chart-actions">
      <a class="btn" href="work.html?id=${encodeURIComponent(work.id)}">${esc(t('result_view_work'))}</a>
      <button type="button" data-do="predict" data-value="${esc(work.id)}"${predicted ? ' disabled' : ''}>${esc(t(predicted ? 'predict_done' : 'predict_btn'))}</button>
    </div>
  </section>`
}
function guardRow(row) {
  const work = row.work
  if (!work) return ''
  return `<section class="chart-work">
    <div class="chart-row" data-do="open" data-value="${esc(work.id)}" role="link" tabindex="0">
      <span class="chart-rank${row.rank <= 3 ? ' top' : ''}">${row.rank}</span>
      <img class="chart-thumb" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
      <span class="chart-main"><b>${esc(work.title)} ${debutBadge(work)}</b>
        <span class="chart-meta">${esc(t('creator_by', { name: work.creatorName }))} · ${price(work.priceCents)}</span></span>
      <span class="chart-nums"><b>${esc(t('cheers_n', { n: row.cheers }))}</b>${esc(t('adopters', { n: row.adopters }))}</span>
    </div>
    <div class="chart-actions">
      <a class="btn" href="work.html?id=${encodeURIComponent(work.id)}">${esc(t('result_view_work'))}</a>
      <button type="button" data-do="cheer" data-value="${esc(work.id)}">${esc(t('cheer_btn'))}</button>
    </div>
  </section>`
}
function render() {
  const view = store.chartView()
  const { season, works, promos } = view
  const demoIp = store.demoIp()
  P.$('#pf-showcase').innerHTML = `<section class="showcase-zone">
    <h2>${esc(t('showcase_zone'))}${demoIp ? ` · <a href="ip.html?id=${esc(demoIp.id)}">${esc(demoIp.name)}</a>` : ''}</h2>
    <p><small>${esc(t('showcase_note'))}</small></p>
    ${join(ZaizaiShowcase, item => showcaseCard(item, demoIp))}
  </section>`
  const adoptedIds = view.myAdoptedWorkIds || []
  const debutWork = season.debutWorkId ? works.find(w => w.id === season.debutWorkId) : null
  P.$('#pf-season').innerHTML = `<section class="chart-season">
    <small>${esc(t('chart_kicker'))}</small>
    <h1>${esc(season.name)}${season.theme ? ' · ' + esc(season.theme) : ''}</h1>
    <small>${season.status === 'open' ? esc(t('chart_open')) : esc(t('chart_settled'))} · ${esc(t('chart_started', { d: day(season.startsAt) }))}${season.endsAt ? ' · ' + esc(t('chart_ends', { d: day(season.endsAt) })) : ''}</small>
    <small>${esc(t('chart_rule'))}</small>
    ${debutWork ? `<p>${esc(t('chart_debut_line'))}<b>${esc(debutWork.title)}</b> ${debutBadge(debutWork)}</p>` : ''}
    ${(season.titles || []).length ? `<p>${join(season.titles, award => {
      const w = works.find(x => x.id === award.workId)
      return `<span class="badge">${esc(P.I.titleText(award))}${w ? ' · ' + esc(w.title) : ''}</span>`
    })}</p>` : ''}
  </section>`
  P.$('#pf-promos').innerHTML = promos.length ? `<section class="promo-zone">
    <h2>${esc(t('chart_promo_zone'))}</h2>
    <p><small>${esc(t('chart_promo_note'))}</small></p>
    ${join(promos, promoCard)}
  </section>` : ''
  // 双轨票榜（W9）：预测型新星榜是主榜（页面第一位），守护型日票榜并行；
  // 两榜只量眼光与守护，不决定名次——下面 pf-list 的赛季领养名次才是
  // 出道与称号的结算口径，三者分工写在各区注脚里，不许读成三套名次。
  const predictedIds = view.myPredictedWorkIds || []
  P.$('#pf-predict').innerHTML = `<h2>${esc(t('predict_zone'))}</h2><p><small>${esc(t('predict_note'))}</small></p>` +
    ((view.predictions || []).length
      ? join(view.predictions, r => predictRow(r, predictedIds))
      : `<p class="empty">${esc(t('chart_empty'))}</p>`) +
    ((view.prophets || []).length ? `<h3>${esc(t('prophet_zone'))}</h3><ul class="pf-ledger">${join(view.prophets.slice(0, 10), p => `<li>${esc(t('rank_n', { n: p.rank }))} · ${esc(p.userId)} · ${esc(t('prophet_line', { score: p.eyeScore, picks: p.picks }))}</li>`)}</ul>` : '')
  P.$('#pf-guard').innerHTML = `<h2>${esc(t('guard_zone'))}</h2><p><small>${esc(t('guard_note'))}</small></p>` +
    ((view.guardians || []).length
      ? join(view.guardians, guardRow)
      : `<p class="empty">${esc(t('chart_empty'))}</p>`)
  P.$('#pf-list').innerHTML = `<h2>${esc(t('chart_adopt_rank'))}</h2>` + (works.length
    ? join(works, w => workRow(w, adoptedIds.includes(w.id)))
    : `<p class="empty">${esc(t('chart_empty'))}</p>`)
  // 榜单公信区：计数口径＋异常剔除战报，数字全部来自 store.chartView().trust
  // （chart 层由真实账本现算：去重领养人数、拦截事件笔数），无事件如实显 0。
  const trust = view.trust
  if (trust) {
    const kindLabel = kind => (trust.anomalyKinds && trust.anomalyKinds[kind]) || kind
    P.$('#pf-trust').innerHTML = `<section class="trust-zone">
    <h2>${esc(t('trust_zone'))}</h2>
    <p>${esc(trust.countingRule)}</p>
    <div class="pf-totals">
      <div><small>${esc(t('trust_counted'))}</small><b>${trust.countedAdoptions}</b></div>
      <div><small>${esc(t('trust_removed'))}</small><b>${trust.anomaliesRemoved}</b></div>
      <div><small>${esc(t('trust_appeals'))}</small><b>${trust.appealsTotal}</b></div>
    </div>
    <p><small>${esc(t('trust_appeals_line', { total: trust.appealsTotal, open: trust.appealsOpen }))}</small></p>
    ${trust.recentAnomalies.length ? `<h3>${esc(t('trust_recent'))}</h3><ul class="pf-ledger">${join(trust.recentAnomalies, a => `<li>${esc(day(a.at))} · ${esc(kindLabel(a.kind))}</li>`)}</ul>` : `<p><small>${esc(t('trust_none'))}</small></p>`}
    ${view.audit ? `<h3>${esc(t('audit_zone'))}</h3>` + (trust.flaggedWorks && trust.flaggedWorks.length
      ? `<p><small>${esc(t('audit_flagged', { works: trust.flaggedWorks.map(id => { const w = works.find(x => x.id === id); return w ? w.title : id }).join('、') }))}</small></p>`
      : `<p><small>${esc(t('audit_clean'))}</small></p>`) : ''}
  </section>`
  }
}
P.boot('chart', render, (action, value) => {
  if (action === 'open') { location.href = 'work.html?id=' + encodeURIComponent(value); return true }
  if (action === 'cheer') {
    store.cheerWork(value)
    P.toast(t('cheer_ok'))
    render()
    return true
  }
  if (action === 'predict') {
    store.predictWork(value)
    P.toast(t('predict_ok'))
    render()
    return true
  }
  return false
})
