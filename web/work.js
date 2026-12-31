'use strict'
// 作品详情页＋领养确认流：第一步看作品（主图/场景图/故事/实时名次），
// 点领养先出确认面（价格＋沙箱说明＋红线说明），确认后才调
// store.adoptWork（沙箱支付、不真扣款、去重计数）。领养成功给出去小屋
// 的入口——被领养宠物进领养者多养小屋、走自主生活/记忆同一入口。
const P = ZaizaiPlatform
const { store, t, esc, join, price, day } = P
const workId = new URLSearchParams(location.search).get('id') || ''
let confirming = false
let adoptedNow = false

// 认证徽章：出道/称号作品才有——store.workBadge 生成即登记授权（沙箱），
// 返回静态展示代码片段；未达标作品调它会抛错，此处静默不出徽章区。
function badgeBlock(work) {
  if (work.status !== 'debut' && !(work.titles || []).length) return ''
  let badge = null
  try { badge = store.workBadge(work.id) } catch { return '' }
  if (!badge) return ''
  return `<section class="trust-zone">
    <h2>${esc(t('badge_zone'))}</h2>
    <p>${badge.snippet}</p>
    <p><small>${esc(t('badge_note'))}</small></p>
    <textarea class="badge-code" readonly data-badge-code>${esc(badge.snippet)}</textarea>
  </section>`
}
// 申诉入口：任何登录用户可对本件作品的名次/计数提交异议；自己在这件
// 作品的申诉与处理状态在本页可查（store.appealsOnWork 本地账本）。
function appealBlock(work, me) {
  if (!me) return ''
  const mine = store.appealsOnWork(work.id).filter(a => a.userId === me.id)
  const statusText = s => t('appeal_status_' + s)
  return `<section class="trust-zone">
    <h2>${esc(t('appeal_title'))}</h2>
    <div class="pf-form">
      <label>${esc(t('appeal_title'))}<textarea id="appeal-reason" placeholder="${esc(t('appeal_ph'))}"></textarea></label>
      <div class="chart-actions"><button type="button" data-do="appeal">${esc(t('appeal_btn'))}</button></div>
    </div>
    ${mine.length ? `<h3>${esc(t('appeal_mine'))}</h3><ul class="pf-ledger">${join(mine, a => `<li>${esc(day(a.createdAt))} · ${esc(a.reason)} · <b>${esc(statusText(a.status))}</b>${a.resolution ? ' · ' + esc(a.resolution) : ''}</li>`)}</ul>` : ''}
  </section>`
}

function render() {
  const { work } = P.findWork(workId)
  const el = P.$('#pf-work')
  if (!work) {
    el.innerHTML = `<section><h1>${esc(t('work_not_found'))}</h1>
      <p>${esc(t('work_not_found_sub'))}</p>
      <p><a class="btn" href="chart.html">${esc(t('work_back_chart'))}</a></p></section>`
    return
  }
  const me = store.getUser()
  const mine = me && work.creatorId === me.id
  const view = store.chartView()
  const adopted = (view.myAdoptedWorkIds || []).includes(work.id) || adoptedNow
  const inPromo = P.isPromo(work.id)
  const scenes = (work.design?.scenes || []).filter(s => s && s !== work.design?.master)
  const rankLine = work.rank
    ? t('work_rank_line', { rank: t('rank_n', { n: work.rank }), adopters: t('adopters', { n: work.adopters }), cheers: t('cheers_n', { n: work.cheers }) })
    : t('c_rank_none')
  el.innerHTML = `<section class="work-head">
    <p><a href="chart.html">← ${esc(t('nav_chart'))}</a></p>
    <img class="chart-master" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
    <h1>${esc(work.title)} ${work.status === 'debut' ? `<span class="badge debut">${esc(t('debut_badge'))}</span>` : ''}${work.status === 'draft' ? `<span class="badge">${esc(t('draft_badge'))}</span>` : ''}${inPromo ? `<span class="badge promo">${esc(t('promo_label'))}</span>` : ''}</h1>
    <p class="story">「${esc(work.story)}」</p>
    <p class="chart-meta">${esc(t('creator_by', { name: work.creatorName }))} · ${work.channel === 'platform' ? esc(t('channel_platform')) : esc(t('channel_self'))} · ${esc(t('work_story_by', { d: day(work.createdAt) }))}</p>
    ${join(work.titles || [], label => `<span class="badge">${esc(P.I.titleText(label))}</span>`)}
    <p class="chart-meta">${esc(rankLine)} · ${esc(t('price_line', { price: price(work.priceCents) }))}</p>
    <p class="chart-meta">${esc(t('work_rank_rule'))}</p>
    ${work.status === 'debut' ? `<p class="chart-meta">${esc(t('work_debut_note'))}${work.productionCandidate ? ' · ' + esc(t('work_prod_candidate')) : ''}${work.collabCandidate ? ' · ' + esc(t('work_collab_candidate')) : ''}</p>` : ''}
    ${inPromo ? `<p class="chart-meta">${esc(t('work_promo_note'))}</p>` : ''}
    ${scenes.length ? `<div class="chart-scenes">${join(scenes, s => `<img src="${esc(P.media(s))}" alt="${esc(work.title)}" loading="lazy">`)}</div>` : ''}
    ${work.status === 'draft' ? `<p class="pf-result err">${esc(t('work_draft_note'))}</p>` : ''}
    ${badgeBlock(work)}
    ${appealBlock(work, me)}
    ${mine ? `<p class="chart-meta">${esc(t('work_own_note'))}</p><p><a class="btn" href="creator.html">${esc(t('work_go_creator'))}</a></p>` : ''}
    ${adoptedNow ? `<div class="pf-result">${esc(t('work_adopt_ok'))}<p><a class="btn primary" href="index.html">${esc(t('work_go_home'))}</a></p></div>` : ''}
    ${!mine && work.status !== 'draft' ? `<div class="chart-actions">
      <button type="button" class="primary" data-do="adopt" ${adopted ? 'disabled' : ''}>${adopted ? esc(t('work_adopted')) : work.priceCents ? esc(t('work_adopt', { price: price(work.priceCents) })) : esc(t('work_adopt_free'))}</button>
      <button type="button" data-do="cheer">${esc(t('cheer_btn'))}</button>
    </div>
    <p class="chart-meta">${esc(t('cheer_note'))}</p>` : ''}
    ${confirming && !adopted ? `<div class="confirm-box">
      <h2>${esc(t('work_confirm_title'))}</h2>
      <p>${esc(t('work_confirm_body', { price: price(work.priceCents) }))}</p>
      <div class="chart-actions">
        <button type="button" class="primary" data-do="adopt-confirm">${esc(t('work_confirm_btn'))}</button>
        <button type="button" data-do="adopt-cancel">${esc(t('work_cancel'))}</button>
      </div>
    </div>` : ''}
  </section>`
}
P.boot('chart', render, (action, value) => {
  if (action === 'adopt') { confirming = true; render(); return true }
  if (action === 'adopt-cancel') { confirming = false; render(); return true }
  if (action === 'adopt-confirm') {
    const result = store.adoptWork(workId)
    confirming = false
    if (result.duplicate) P.toast(t('work_adopt_dup'))
    else { adoptedNow = true; P.toast(t('work_adopt_ok')) }
    render()
    return true
  }
  if (action === 'cheer') {
    store.cheerWork(workId)
    P.toast(t('cheer_ok'))
    render()
    return true
  }
  if (action === 'appeal') {
    const input = P.$('#appeal-reason')
    store.fileAppeal(workId, String(input && input.value).trim())
    P.toast(t('appeal_ok'))
    render()
    return true
  }
  return false
})
