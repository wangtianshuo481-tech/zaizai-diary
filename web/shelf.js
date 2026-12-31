'use strict'
// 发现货架页（对标合成 SYNTHESIS §二.1／§六 B6：发现发动机 v1）：不是流量
// 放大器——新入驻 IP 进「新作窗」保底曝光（窗口按 IP 入驻时间算，固定
// 14 天，不靠粉丝数），其余作品按 物种×性格×地区×故事题材 四维上架。
// 数据走 store.shelfView()（shared/chart.js shelfView 现算）：维度值只从
// 真实作品标注长出来，缺标注如实归「未标注」桶，页面明示、零造假。
const P = ZaizaiPlatform
const { store, t, esc, join, price } = P
const DIM_LABEL = { species: '物种', persona: '性格', region: '地区', genre: '故事题材' }

function shelfRow(row) {
  const w = row.work
  if (!w) return ''
  return `<section class="chart-work">
    <div class="chart-row" data-do="open" data-value="${esc(w.id)}" role="link" tabindex="0">
      <img class="chart-thumb" src="${esc(P.media(w.design?.master || ''))}" alt="${esc(w.title)}">
      <span class="chart-main"><b>${esc(w.title)}${row.isNew ? ` <span class="badge">${esc(t('shelf_new_badge'))}</span>` : ''}</b>
        <span class="chart-meta">${esc(t('creator_by', { name: w.creatorName }))} · ${price(w.priceCents)}</span></span>
      <span class="chart-nums"><b>${esc(t('adopters', { n: row.adopters }))}</b>${esc(t('predictors_n', { n: row.predictors }))}</span>
    </div>
  </section>`
}
function render() {
  const view = store.shelfView()
  P.$('#pf-shelf-head').innerHTML = `<section>
    <small>${esc(t('shelf_kicker'))}</small>
    <h1>${esc(t('shelf_title'))}</h1>
    <p><small>${esc(t('shelf_note'))}</small></p>
  </section>`
  P.$('#pf-shelf-new').innerHTML = `<section class="promo-zone">
    <h2>${esc(t('shelf_new_zone'))}</h2>
    <p><small>${esc(t('shelf_new_note', { days: view.windowDays }))}</small></p>
    ${view.newWorks.length ? join(view.newWorks, shelfRow) : `<p class="empty">${esc(t('shelf_empty'))}</p>`}
  </section>`
  P.$('#pf-shelf-list').innerHTML = join(view.shelves, shelf => `<section>
    <h2>${esc(P.I.lang === 'en' ? shelf.key : (DIM_LABEL[shelf.key] || shelf.key))}</h2>
    ${shelf.groups.length ? join(shelf.groups, g => `<h3>${esc(g.value === '未标注' ? t('matrix_dim_unset') : g.value)} · ${esc(t('shelf_group_count', { n: g.count }))}</h3>${join(g.works, shelfRow)}`) : `<p class="empty">${esc(t('shelf_empty'))}</p>`}
  </section>`)
}
P.boot('shelf', render, (action, value) => {
  if (action === 'open') { location.href = 'work.html?id=' + encodeURIComponent(value); return true }
  return false
})
