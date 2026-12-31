'use strict'
// 榜单矩阵页（全球榜合成第七节第 3 条：页面矩阵吃搜索流量）：按 物种×性格
// ×地区 三个维度给常设榜生成子页面视图（?species=&persona=&region=）。
// 维度值只从作品的真实标注字段长出来（shared/chart.js matrixGroups）：
// 三项标注自 IP 平台 W2 起在注册向导第 3 步采集落库；未标注的存量作品
// 如实归「未标注」桶、页面明示——绝不拿别的数据冒充维度值。行数据走
// store.chartMatrix（与主榜同一排序口径：名次只数去重领养人数）。
const P = ZaizaiPlatform
const { store, t, esc, join, price } = P
const params = new URLSearchParams(location.search)
const filter = {
  species: params.get('species') || '',
  persona: params.get('persona') || '',
  region: params.get('region') || ''
}
const DIM_LABEL = { species: '物种', persona: '性格', region: '地区' }

function dimLink(dimKey, value, label, active) {
  const q = new URLSearchParams()
  for (const k of ['species', 'persona', 'region']) {
    const v = k === dimKey ? value : filter[k]
    if (v) q.set(k, v)
  }
  const qs = q.toString()
  return `<a class="btn${active ? ' active' : ''}" href="matrix.html${qs ? '?' + qs : ''}">${esc(label)}</a>`
}
function render() {
  const { groups, rows } = store.chartMatrix(filter)
  P.$('#pf-matrix-head').innerHTML = `<section>
    <small>${esc(t('matrix_kicker'))}</small>
    <h1>${esc(t('matrix_title'))}</h1>
    <p><small>${esc(t('matrix_note'))}</small></p>
    <p><small>${esc(t('matrix_count', { n: groups.totalWorks }))}</small></p>
  </section>`
  P.$('#pf-matrix-dims').innerHTML = `<div class="matrix-dims">${join(groups.dims, d => {
    const cur = filter[d.key] || ''
    const links = [
      dimLink(d.key, '', t('matrix_filter_all'), !cur),
      ...d.values.map(v => dimLink(d.key, v.value, v.value + ' (' + v.count + ')', cur === v.value)),
      d.unset ? dimLink(d.key, '未标注', t('matrix_dim_unset') + ' (' + d.unset + ')', cur === '未标注') : ''
    ].join('')
    return `<section><h2>${esc(P.I.lang === 'en' ? d.key : (DIM_LABEL[d.key] || d.key))}</h2>
      <p>${links}</p>
      ${d.collected ? '' : `<p><small>${esc(t('matrix_dim_not_collected'))}</small></p>`}
    </section>`
  })}</div>`
  P.$('#pf-list').innerHTML = rows.length
    ? join(rows, w => `<section class="chart-work">
    <div class="chart-row" data-do="open" data-value="${esc(w.id)}" role="link" tabindex="0">
      <span class="chart-rank${w.rank <= 3 ? ' top' : ''}">${w.rank}</span>
      <img class="chart-thumb" src="${esc(P.media(w.design?.master || ''))}" alt="${esc(w.title)}">
      <span class="chart-main"><b>${esc(w.title)}</b>
        <span class="chart-meta">${esc(t('creator_by', { name: w.creatorName }))} · ${price(w.priceCents)}</span></span>
      <span class="chart-nums"><b>${esc(t('adopters', { n: w.adopters }))}</b>${esc(t('cheers_n', { n: w.cheers }))}</span>
    </div>
  </section>`)
    : `<p class="empty">${esc(t('matrix_empty'))}</p>`
}
P.boot('matrix', render, (action, value) => {
  if (action === 'open') { location.href = 'work.html?id=' + encodeURIComponent(value); return true }
  return false
})
