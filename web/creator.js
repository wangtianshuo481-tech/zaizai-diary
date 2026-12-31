'use strict'
// 创作者中心：我的作品（逐件数据＋改价＋买推广位）、分成账本逐笔、
// 赛季结算（运营演示口）。全部走 store.creatorCenter / setWorkPrice /
// buyPromoSlot / settleCurrentSeason；改价只改展示价、不进名次排序
// （排序函数在 shared/chart.js，结构上没有金额参数）；推广位付费明示、
// 独立成轨，收入全归平台逐笔入账（kind='promo'、creatorCents=0）。
const P = ZaizaiPlatform
const { store, t, esc, join, price, day } = P
// 金额口径：流水/分成是钱数，0 也须显示 ¥0.00，不许用 price() 的「免费」
// （那是给领养价 0 元用的）。眼审实证：三项总额曾全显示「免费」。
const money = cents => '¥' + ((Number(cents) || 0) / 100).toFixed(2)
const PROMO_YUAN_PER_DAY = 10
let settleNote = ''

function badgeBlock(work, badges) {
  const b = badges && badges[work.id]
  if (!b) return ''
  return `<div class="pf-form">
    <p><span class="badge debut">${esc(b.label)}</span></p>
    <p class="hint">${esc(t('badge_note'))}</p>
    <textarea class="badge-code" readonly>${esc(b.snippet)}</textarea>
  </div>`
}
function workCard(work, badges) {
  const stats = t('c_stats', {
    adopters: t('adopters', { n: work.adopters }),
    cheers: t('cheers_n', { n: work.cheers }),
    rank: work.rank ? t('rank_n', { n: work.rank }) : t('c_rank_none')
  })
  return `<section class="chart-work">
    <div class="chart-row">
      <img class="chart-thumb" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
      <span class="chart-main"><b>${esc(work.title)} ${work.status === 'debut' ? `<span class="badge debut">${esc(t('debut_badge'))}</span>` : ''}${work.status === 'draft' ? `<span class="badge">${esc(t('draft_badge'))}</span>` : ''}</b>
        <span class="chart-meta">${work.channel === 'platform' ? esc(t('channel_platform')) : esc(t('channel_self'))} · ${esc(t('price_line', { price: price(work.priceCents) }))}</span>
        <span class="chart-meta">${esc(stats)}</span></span>
      <a class="btn" href="work.html?id=${encodeURIComponent(work.id)}">${esc(t('c_view_work'))}</a>
    </div>
    <div class="pf-form">
      <div class="pf-inline">
        <label>${esc(t('c_price_edit'))}<input type="text" id="price-${esc(work.id)}" value="${work.priceCents ? (work.priceCents / 100) : ''}" placeholder="0–99" inputmode="decimal"></label>
        <button type="button" data-do="price" data-value="${esc(work.id)}">${esc(t('c_price_btn'))}</button>
      </div>
      <div class="pf-inline">
        <label>${esc(t('c_promo_days'))}<input type="text" id="days-${esc(work.id)}" value="3" inputmode="numeric"></label>
        <button type="button" data-do="promo" data-value="${esc(work.id)}">${esc(t('c_promo_btn'))}</button>
      </div>
      <p class="hint">${esc(t('c_promo_price', { price: PROMO_YUAN_PER_DAY * 3 }))} · ${esc(t('promo_label'))}</p>
    </div>
    ${badgeBlock(work, badges)}
  </section>`
}
function render() {
  const center = store.creatorCenter()
  const worksById = new Map(center.works.map(w => [w.id, w]))
  const ledgerRows = [...center.ledger].reverse()
  P.$('#pf-creator').innerHTML = `<section>
    <small>${esc(t('creator_kicker'))}</small>
    <h1>${esc(t('creator_title'))}</h1>
    <div class="pf-totals">
      <div><small>${esc(t('c_total_gross'))}</small><b>${money(center.total.gross)}</b></div>
      <div><small>${esc(t('c_total_creator'))}</small><b>${money(center.total.creator)}</b></div>
      <div><small>${esc(t('c_total_platform'))}</small><b>${money(center.total.platform)}</b></div>
    </div>
  </section>
  <h2>${esc(t('c_my_works'))}</h2>
  ${center.works.length ? join(center.works, w => workCard(w, center.badges)) : `<section><p>${esc(t('c_no_works'))}</p><p><a class="btn primary" href="submit.html">${esc(t('c_go_submit'))}</a></p></section>`}
  <section>
    <h2>${esc(t('c_appeals'))}</h2>
    ${(center.appeals || []).length ? `<ul class="pf-ledger">${join([...center.appeals].reverse(), a => {
      const w = worksById.get(a.workId)
      return `<li>${esc(day(a.createdAt))} · 《${esc(w ? w.title : a.workId)}》 · ${esc(a.reason)} · <b>${esc(t('appeal_status_' + a.status))}</b>${a.resolution ? ' · ' + esc(a.resolution) : ''}${a.status === 'open' ? ` <button type="button" data-do="appeal-resolve" data-value="${esc(a.id)}">${esc(t('c_appeal_resolve'))}</button>` : ''}</li>`
    })}</ul>` : `<p>${esc(t('c_appeals_empty'))}</p>`}
  </section>
  <section>
    <h2>${esc(t('c_ledger'))}</h2>
    ${ledgerRows.length ? `<ul class="pf-ledger">${join(ledgerRows, e => {
      const w = worksById.get(e.workId)
      return `<li>${esc(day(e.at))} · ${esc(t('c_ledger_line', {
        kind: e.kind === 'promo' ? t('c_ledger_kind_promo') : t('c_ledger_kind_adopt'),
        work: w ? w.title : e.workId,
        gross: money(e.grossCents), creator: money(e.creatorCents), platform: money(e.platformCents)
      }))} · ${esc(e.orderNo || '')}</li>`
    })}</ul>` : `<p>${esc(t('c_ledger_empty'))}</p>`}
  </section>
  <section>
    <h2>${esc(t('c_ops'))}</h2>
    <p><small>${esc(t('c_settle_note'))}</small></p>
    <div class="chart-actions"><button type="button" data-do="settle">${esc(t('c_settle_btn'))}</button></div>
    ${settleNote ? `<div class="pf-result">${settleNote}</div>` : ''}
  </section>`
}
P.boot('creator', render, (action, value) => {
  if (action === 'price') {
    const input = P.$('#price-' + value)
    const yuan = parseFloat(String(input && input.value).trim())
    const updated = store.setWorkPrice(value, Number.isFinite(yuan) ? Math.round(yuan * 100) : NaN)
    P.toast(t('c_price_ok', { price: price(updated.priceCents) }))
    render()
    return true
  }
  if (action === 'promo') {
    const input = P.$('#days-' + value)
    const days = parseInt(String(input && input.value).trim(), 10)
    store.buyPromoSlot(value, days, days * PROMO_YUAN_PER_DAY * 100)
    P.toast(t('c_promo_ok', { days }))
    render()
    return true
  }
  if (action === 'appeal-resolve') {
    store.resolveAppeal(value, 'resolved', t('c_appeal_resolve_note'))
    render()
    return true
  }
  if (action === 'settle') {
    const settled = store.settleCurrentSeason()
    const debutWork = settled.debutWorkId ? P.findWork(settled.debutWorkId).work : null
    const titles = (settled.titles || []).map(a => P.I.titleText(a)).join(' / ')
    settleNote = esc(t('c_settle_done', { title: debutWork ? debutWork.title : (settled.debutWorkId || '—') })) +
      (titles ? `<br>${esc(t('c_settle_titles'))}${esc(titles)}` : '')
    render()
    return true
  }
  return false
})
