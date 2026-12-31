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

// 所属 IP 行（W5 两层档案的连接）：有归属链到 IP 档案页；无归属如实标
// 未归属，不拿创作者名冒充 IP。归属以 work.ipId 为准，IP 实体走 listIps。
function ipLine(work) {
  if (!work.ipId) return `<p class="chart-meta">${esc(t('work_ip_line'))}：${esc(t('work_ip_none'))}</p>`
  let ip = null
  try { ip = (store.listIps() || []).find(x => x.id === work.ipId) || null } catch { ip = null }
  if (!ip) return `<p class="chart-meta">${esc(t('work_ip_line'))}：${esc(t('work_ip_none'))}</p>`
  return `<p class="chart-meta">${esc(t('work_ip_line'))}：<a href="ip.html?id=${esc(ip.id)}">${esc(ip.name)}</a> · ${esc(t('ip_holder_line', { name: ip.rightsHolder }))}</p>`
}

// 身世区（W5）：backstory 是 IP 方供稿的结构化字段（出身/年龄/来历/重要
// 经历），有哪项显哪项；正本为空如实标「身世待 IP 方供稿」，绝不代编。
function backstoryBlock(work) {
  const bs = work.backstory
  if (!bs) {
    return `<section class="trust-zone">
      <h2>${esc(t('bs_zone'))}</h2>
      <p><b>${esc(t('bs_missing'))}</b></p>
      <p><small>${esc(t('bs_missing_sub'))}</small></p>
    </section>`
  }
  const row = (key, label) => bs[key] ? `<li><b>${esc(label)}</b> · ${esc(bs[key])}</li>` : ''
  return `<section class="trust-zone">
    <h2>${esc(t('bs_zone'))}</h2>
    <ul class="pf-ledger">
      ${row('origin', t('bs_origin'))}
      ${row('age', t('bs_age'))}
      ${row('background', t('bs_background'))}
      ${row('milestones', t('bs_milestones'))}
    </ul>
  </section>`
}

// 出场记录区（W5）：赛季/名次/称号/出道/领养分成全部由 chart 账本现算
// （store.appearancesForWork），与账本逐笔对平；无账目如实显示无账目。
function appearancesBlock(work) {
  let a = null
  try { a = store.appearancesForWork(work.id) } catch { return '' }
  if (!a) return ''
  const s = a.season
  return `<section class="trust-zone">
    <h2>${esc(t('app_zone'))}</h2>
    ${s ? `<p class="chart-meta">${esc(t('app_season_line', { name: s.name, theme: s.theme || '' }))} · ${esc(t(s.status === 'open' ? 'ip_hist_season_open' : 'ip_hist_season_settled'))}</p>
    <p class="chart-meta">${s.rank ? esc(t('app_rank_line', { rank: t('rank_n', { n: s.rank }), adopters: t('adopters', { n: a.adopters }), cheers: t('cheers_n', { n: a.cheers }) })) : esc(t('app_rank_none'))}</p>`
    : `<p class="chart-meta">${esc(t('app_season_none'))}</p>`}
    ${a.titles.length ? `<p>${join(a.titles, x => `<span class="badge">${esc(x.label)}</span>`)}</p>` : `<p class="chart-meta">${esc(t('app_titles_none'))}</p>`}
    ${a.debut ? `<p class="chart-meta">${esc(t('app_debut_line', { d: day(a.debut.at), season: a.debut.seasonName || '' }))}${a.debut.productionCandidate ? ' · ' + esc(t('work_prod_candidate')) : ''}${a.debut.collabCandidate ? ' · ' + esc(t('work_collab_candidate')) : ''}</p>` : ''}
    ${a.money.grossCents ? `<p class="chart-meta">${esc(t('app_money_line', { gross: price(a.money.grossCents), creator: price(a.money.creatorCents), platform: price(a.money.platformCents) }))}</p>` : `<p class="chart-meta">${esc(t('app_money_none'))}</p>`}
  </section>`
}

// 故事线区（线 A，W3）：有故事线才出现。待供稿如实标待供稿；连载中按
// 推进器呈现——今日新集置顶、已解锁集可读可标已读、未解锁集只露标题与
// 解锁日（要点不露）。故事免费：本区没有任何付费/加速入口。
function storyBlock(work) {
  let view = null
  try { view = store.storyViewForWork(work.id) } catch { return '' }
  if (!view || !view.hasStoryline) return ''
  if (view.pendingSupply) {
    return `<section class="trust-zone story-zone">
      <h2>${esc(t('story_zone'))}</h2>
      <p><b>${esc(t('story_pending'))}</b></p>
      <p><small>${esc(t('story_pending_sub'))}</small></p>
    </section>`
  }
  const p = view.progress
  const today = view.todayEpisode
  const epRow = ep => {
    if (ep.state === 'locked') {
      return `<li><b>${esc(t('story_ep_n', { n: ep.seq }))} · ${esc(ep.title)}</b> <small>${esc(t('story_locked_until', { d: ep.unlockDate }))}</small></li>`
    }
    return `<li><b>${esc(t('story_ep_n', { n: ep.seq }))} · ${esc(ep.title)}</b>${ep.state === 'today' ? ` <span class="badge">${esc(t('story_today_new'))}</span>` : ''}
      ${ep.sceneName ? `<br><small>${esc(t('story_scene', { s: ep.sceneName }))}</small>` : ''}
      <br>${esc(ep.points)}
      <br><small>${ep.read ? esc(t('story_read_done')) : esc(t('story_notyet'))}</small>${ep.read ? '' : ` <button type="button" data-do="story-read" data-value="${ep.seq}">${esc(t('story_read_btn'))}</button>`}</li>`
  }
  return `<section class="trust-zone story-zone">
    <h2>${esc(t('story_zone'))}${view.storyline.title ? ' · ' + esc(view.storyline.title) : ''}</h2>
    ${view.storyline.synopsis ? `<p>${esc(view.storyline.synopsis)}</p>` : ''}
    <p class="chart-meta">${esc(t('story_progress', { u: p.unlocked, t: p.total, r: p.read }))}${p.nextUnlockDate ? ' · ' + esc(t('story_next_unlock', { d: p.nextUnlockDate })) : (p.finished ? ' · ' + esc(t('story_finished')) : '')}</p>
    ${today ? `<p><b>${esc(t('story_today_new'))}：${esc(t('story_ep_n', { n: today.seq }))} · ${esc(today.title)}</b></p>` : ''}
    <ul class="pf-ledger">${join(view.episodes, epRow)}</ul>
    <p><small>${esc(t('story_free_note'))}</small></p>
  </section>`
}

// 我们的故事区（线 B，W4）：与线 A 分开的一区——线 A 是 IP 的正传、
// 所有人同进度；线 B 只长在「领养者 × 这只角色」这一对的账本上。
// 没领养的人（含创作者本人）看不到任何条目，只看到一句如实说明；
// 条目正文逐字来自自家账本（store.ourStoryForWork 走 ourstory.js）。
function ourStoryBlock(work, adopted, mine) {
  let mine2 = null
  try { mine2 = store.ourStoryForWork(work.id) } catch { return '' }
  if (!mine2 || !mine2.adopted) {
    if (mine || work.status === 'draft') return ''
    return `<section class="trust-zone story-zone our-zone">
      <h2>${esc(t('our_zone'))}</h2>
      <p><small>${esc(t('our_note'))}</small></p>
    </section>`
  }
  const entries = mine2.entries || []
  const row = e => {
    const fact = !e.text && e.facts
      ? (e.facts.variantName ? `${esc(e.facts.variantName)}${e.facts.count > 1 ? ' × ' + e.facts.count : ''}`
        : e.facts.actionName ? `${esc(e.facts.actionName)} × ${e.facts.count}` : '')
      : ''
    return `<li><b>${esc(e.date)}</b> · ${esc(e.title)}${e.text ? `<br>${esc(e.text)}` : ''}${fact ? `<br>${fact}` : ''}</li>`
  }
  return `<section class="trust-zone story-zone our-zone">
    <h2>${esc(t('our_zone'))}</h2>
    <p><small>${esc(t('our_sub'))}</small></p>
    ${entries.length ? `<ul class="pf-ledger">${join([...entries].reverse(), row)}</ul>` : `<p><small>${esc(t('our_empty'))}</small></p>`}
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
    ${ipLine(work)}
    ${join(work.titles || [], label => `<span class="badge">${esc(P.I.titleText(label))}</span>`)}
    <p class="chart-meta">${esc(rankLine)} · ${esc(t('price_line', { price: price(work.priceCents) }))}</p>
    <p class="chart-meta">${esc(t('work_rank_rule'))}</p>
    ${work.status === 'debut' ? `<p class="chart-meta">${esc(t('work_debut_note'))}${work.productionCandidate ? ' · ' + esc(t('work_prod_candidate')) : ''}${work.collabCandidate ? ' · ' + esc(t('work_collab_candidate')) : ''}</p>` : ''}
    ${inPromo ? `<p class="chart-meta">${esc(t('work_promo_note'))}</p>` : ''}
    ${scenes.length ? `<div class="chart-scenes">${join(scenes, s => `<img src="${esc(P.media(s))}" alt="${esc(work.title)}" loading="lazy">`)}</div>` : ''}
    ${work.status === 'draft' ? `<p class="pf-result err">${esc(t('work_draft_note'))}</p>` : ''}
    ${backstoryBlock(work)}
    ${storyBlock(work)}
    ${ourStoryBlock(work, adopted, mine)}
    ${appearancesBlock(work)}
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
  if (action === 'story-read') {
    store.markStoryEpisodeRead(workId, Number(value))
    P.toast(t('story_read_done'))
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
