'use strict'
// 创作者中心＋IP 方工作台（IP 平台 W6）：上半是 IP 工作台——IP 方登录
// 自家视角后管理自家 IP（档案/旗下角色挂靠与改价/身世供稿/故事供稿/
// 出场与 IP 级分成账）；下半沿用原有创作者中心（我的作品逐件数据、
// 申诉、分成账本逐笔、赛季结算口）。工作台一切写口走 store 的
// ipWorkbench* 方法：归属硬门（只能动自家 IP）与权利门（未登记满只许
// 补登记）在 store 层守，页面只呈现与回显，不自判放行。
// 改价只改展示价、不进名次排序（排序函数在 shared/chart.js，结构上
// 没有金额参数）；推广位付费明示、独立成轨，收入全归平台逐笔入账。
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
      ${work.shareTier ? `<p class="hint">${esc(t('share_tier_line', { tier: work.shareTier.label, rate: Math.round(work.shareTier.rate * 100) }))}</p>` : ''}
      <div class="pf-inline">
        <label>${esc(t('c_promo_days'))}<input type="text" id="days-${esc(work.id)}" value="3" inputmode="numeric"></label>
        <button type="button" data-do="promo" data-value="${esc(work.id)}">${esc(t('c_promo_btn'))}</button>
      </div>
      <p class="hint">${esc(t('c_promo_price', { price: PROMO_YUAN_PER_DAY * 3 }))} · ${esc(t('promo_label'))}</p>
    </div>
    ${badgeBlock(work, badges)}
  </section>`
}

// —— IP 工作台 ——
// 供稿表单的行状态留在模块变量里（render 全量重绘时不丢）：
// wbRows[storylineId] = [{title, sceneId, points}]；校验错误分两路回显：
// 客户端逐行错误 wbRowErrs（行内红字）、服务端逐行错误 wbSrvErrs
// （story.importSupply 的 err.errors 带行号，按序列化版式映射回行）。
let wbIpId = null
const wbRows = {}
const wbRowErrs = {}
const wbSrvErrs = {}
const emptyRow = () => ({ title: '', sceneId: '', points: '' })
function sceneNames() {
  try { return (typeof DailyAvatar !== 'undefined' && DailyAvatar.profiles && DailyAvatar.profiles.SCENE_NAMES) || {} } catch { return {} }
}
function rowsOf(storylineId) {
  return wbRows[storylineId] && wbRows[storylineId].length ? wbRows[storylineId] : [emptyRow()]
}
function harvestRows(storylineId) {
  const rows = rowsOf(storylineId).map((row, i) => {
    const title = P.$('#wb-ep-title-' + storylineId + '-' + i)
    const scene = P.$('#wb-ep-scene-' + storylineId + '-' + i)
    const points = P.$('#wb-ep-points-' + storylineId + '-' + i)
    return {
      title: title ? String(title.value) : row.title,
      sceneId: scene ? String(scene.value) : row.sceneId,
      points: points ? String(points.value) : row.points
    }
  })
  wbRows[storylineId] = rows
  return rows
}
// 序列化版式与 store.serializeSupplyEpisodes 一致：每集块＝标题行＋
// （场景行）＋要点行（多行要点逐行），块间一行 '---'。据此把服务端
// 错误行号映射回供稿行；映射不上的错误进整批错误列表原样显示。
function supplyLineRanges(episodes) {
  const ranges = []
  let line = 1
  episodes.forEach((ep, i) => {
    const blockLines = 1 + (ep.sceneId ? 1 : 0) + String(ep.points || '').split('\n').length
    ranges.push({ row: i, from: line, to: line + blockLines - 1 })
    line += blockLines + 1
  })
  return ranges
}
function wbStoryBlock(cur, work) {
  const ip = cur.ip
  const sl = cur.storylines.find(s => s.workId === work.id)
  if (!sl) {
    return `<div class="pf-form">
      <p><b>${esc(t('wb_story'))}</b></p>
      <p class="hint">${esc(t('wb_story_none'))}</p>
      <div class="pf-inline">
        <label>${esc(t('wb_story_new_title'))}<input type="text" id="wb-sl-title-${esc(work.id)}"></label>
        <label>${esc(t('wb_story_start'))}<input type="text" id="wb-sl-start-${esc(work.id)}" placeholder="2027-01-05"></label>
      </div>
      <label>${esc(t('wb_story_new_synopsis'))}<textarea id="wb-sl-syn-${esc(work.id)}"></textarea></label>
      <button type="button" data-do="wb-story-create" data-value="${esc(work.id)}" ${cur.listable ? '' : 'disabled'}>${esc(t('wb_story_create_btn'))}</button>
      ${cur.listable ? '' : `<p class="hint">${esc(t('wb_locked_action'))}</p>`}
    </div>`
  }
  const base = sl.episodes.length
  const rows = rowsOf(sl.id)
  const rowErrs = wbRowErrs[sl.id] || {}
  const srvErrs = wbSrvErrs[sl.id] || []
  const scenes = sceneNames()
  return `<div class="pf-form">
    <p><b>${esc(t('wb_story'))}</b>《${esc(sl.title || t('wb_story_pending'))}》</p>
    <p class="hint">${sl.pendingSupply && !sl.episodes.length ? esc(t('wb_story_pending')) + ' · ' : ''}${esc(t('wb_story_state', { total: sl.progress ? sl.progress.total : sl.episodes.length, unlocked: sl.progress ? sl.progress.unlocked : 0 }))}</p>
    ${sl.episodes.length ? `<ul class="pf-ledger">${join(sl.episodes, ep => `<li>${esc(t('wb_ep_seq', { seq: ep.seq }))} · ${esc(ep.title)}</li>`)}</ul>` : ''}
    <p><b>${esc(t('wb_supply_title', { seq: base + 1 }))}</b></p>
    ${srvErrs.length ? `<div class="pf-result"><p>${esc(t('wb_supply_errors', { n: srvErrs.length }))}</p><ul>${join(srvErrs, e => `<li>${esc(e)}</li>`)}</ul></div>` : ''}
    ${join(rows, (row, i) => `<fieldset class="wb-ep">
      <legend>${esc(t('wb_ep_seq', { seq: base + i + 1 }))}</legend>
      <label>${esc(t('wb_ep_title'))}<input type="text" id="wb-ep-title-${esc(sl.id)}-${i}" value="${esc(row.title)}"></label>
      <label>${esc(t('wb_ep_scene'))}<select id="wb-ep-scene-${esc(sl.id)}-${i}">
        <option value="">${esc(t('wb_ep_scene_none'))}</option>
        ${join(Object.entries(scenes), ([id, name]) => `<option value="${esc(id)}" ${row.sceneId === id ? 'selected' : ''}>${esc(name)}</option>`)}
      </select></label>
      <label>${esc(t('wb_ep_points'))}<textarea id="wb-ep-points-${esc(sl.id)}-${i}" placeholder="${esc(t('wb_ep_points_ph'))}">${esc(row.points)}</textarea></label>
      ${(rowErrs[i] || []).length ? `<p class="wb-err">${join(rowErrs[i], m => esc(m)).replaceAll('</p><p class="wb-err">', '<br>')}</p>` : ''}
      ${rows.length > 1 ? `<button type="button" data-do="wb-ep-remove" data-value="${esc(sl.id)}:${i}">${esc(t('wb_ep_remove'))}</button>` : ''}
    </fieldset>`)}
    <div class="chart-actions">
      <button type="button" data-do="wb-ep-add" data-value="${esc(sl.id)}">${esc(t('wb_ep_add'))}</button>
      <button type="button" data-do="wb-supply" data-value="${esc(sl.id)}" ${cur.listable ? '' : 'disabled'}>${esc(t('wb_supply_btn'))}</button>
    </div>
    ${cur.listable ? '' : `<p class="hint">${esc(t('wb_locked_action'))}</p>`}
  </div>`
}
function wbWorkBlock(cur, work) {
  const bs = work.backstory || {}
  const ap = work.appearances || { adopters: 0, cheers: 0, money: { adoptionEntries: 0, grossCents: 0, creatorCents: 0 } }
  return `<section class="chart-work">
    <div class="chart-row">
      <img class="chart-thumb" src="${esc(P.media(work.design?.master || ''))}" alt="${esc(work.title)}">
      <span class="chart-main"><b>${esc(work.title)} ${work.status === 'debut' ? `<span class="badge debut">${esc(t('debut_badge'))}</span>` : ''}${work.status === 'draft' ? `<span class="badge">${esc(t('draft_badge'))}</span>` : ''}</b>
        <span class="chart-meta">${esc(t('price_line', { price: price(work.priceCents) }))}</span>
        <span class="chart-meta">${esc(t('wb_appear', { adopters: t('adopters', { n: ap.adopters }), cheers: t('cheers_n', { n: ap.cheers }) }))}</span>
        <span class="chart-meta">${esc(t('wb_money', { n: ap.money.adoptionEntries, gross: money(ap.money.grossCents), creator: money(ap.money.creatorCents) }))}</span></span>
      <a class="btn" href="work.html?id=${encodeURIComponent(work.id)}">${esc(t('c_view_work'))}</a>
    </div>
    <div class="pf-form">
      <div class="pf-inline">
        <label>${esc(t('c_price_edit'))}<input type="text" id="wb-price-${esc(work.id)}" value="${work.priceCents ? (work.priceCents / 100) : ''}" placeholder="0–99" inputmode="decimal"></label>
        <button type="button" data-do="wb-price" data-value="${esc(work.id)}" ${cur.listable ? '' : 'disabled'}>${esc(t('c_price_btn'))}</button>
        <button type="button" data-do="wb-detach" data-value="${esc(work.id)}">${esc(t('wb_detach_btn'))}</button>
      </div>
      ${work.shareTier ? `<p class="hint">${esc(t('share_tier_line', { tier: work.shareTier.label, rate: Math.round(work.shareTier.rate * 100) }))}</p>` : ''}
      ${cur.listable ? '' : `<p class="hint">${esc(t('wb_locked_action'))}</p>`}
    </div>
    <div class="pf-form">
      <p><b>${esc(t('wb_backstory'))}</b>${work.backstory ? '' : ` · ${esc(t('wb_bs_empty'))}`}</p>
      <div class="pf-inline">
        <label>${esc(t('wb_bs_origin'))}<input type="text" id="wb-bs-origin-${esc(work.id)}" value="${esc(bs.origin || '')}"></label>
        <label>${esc(t('wb_bs_age'))}<input type="text" id="wb-bs-age-${esc(work.id)}" value="${esc(bs.age || '')}"></label>
      </div>
      <label>${esc(t('wb_bs_background'))}<textarea id="wb-bs-background-${esc(work.id)}">${esc(bs.background || '')}</textarea></label>
      <label>${esc(t('wb_bs_milestones'))}<textarea id="wb-bs-milestones-${esc(work.id)}">${esc(bs.milestones || '')}</textarea></label>
      <button type="button" data-do="wb-backstory" data-value="${esc(work.id)}" ${cur.listable ? '' : 'disabled'}>${esc(t('wb_bs_btn'))}</button>
    </div>
    ${wbStoryBlock(cur, work)}
  </section>`
}
function wbPanel(cur, wb) {
  const ip = cur.ip
  const rightsKey = 'wb_rights_' + (ip.rights ? ip.rights.status : 'unregistered')
  const ledgerRows = [...cur.ledger.entries].reverse()
  const titleByWork = new Map(cur.works.map(w => [w.id, w.title]))
  return `<section>
    <div class="pf-inline">
      <label>${esc(t('wb_ip_name'))}<input type="text" id="wb-ip-name" value="${esc(ip.name)}"></label>
      <span class="chart-meta">${esc(t('wb_holder'))}：${esc(ip.rightsHolder)} · ${esc(t('wb_rights_state'))}：<b>${esc(t(rightsKey))}</b></span>
    </div>
    <label>${esc(t('wb_worldview'))}<textarea id="wb-ip-worldview" placeholder="${esc(t('wb_worldview_ph'))}">${esc(ip.worldview || '')}</textarea></label>
    <div class="chart-actions"><button type="button" data-do="wb-profile">${esc(t('wb_profile_btn'))}</button></div>
  </section>
  ${cur.listable ? '' : `<section>
    <p class="hint">${esc(t('wb_locked_note'))}</p>
    <div class="pf-form">
      <div class="pf-inline">
        <label>${esc(t('wb_declarant'))}<input type="text" id="wb-declarant" value="${esc((ip.rights && ip.rights.declarant) || '')}"></label>
        <label>${esc(t('wb_ref'))}<input type="text" id="wb-ref" placeholder="${esc(t('wb_ref_ph'))}" value="${esc((ip.rights && ip.rights.declarationRef) || '')}"></label>
      </div>
      <label>${esc(t('wb_scope'))}<input type="text" id="wb-scope" placeholder="${esc(t('wb_scope_ph'))}" value="${esc((ip.rights && ip.rights.scope) || '')}"></label>
      <button type="button" data-do="wb-declare">${esc(t('wb_declare_btn'))}</button>
    </div>
  </section>`}
  <h2>${esc(t('wb_characters'))}</h2>
  ${cur.works.length ? join(cur.works, w => wbWorkBlock(cur, w)) : `<section><p>${esc(t('wb_no_characters'))}</p></section>`}
  ${wb.unattachedWorks.length ? `<section>
    <h2>${esc(t('wb_unattached'))}</h2>
    ${join(wb.unattachedWorks, w => `<div class="chart-row"><span class="chart-main"><b>${esc(w.title)}</b></span><button type="button" data-do="wb-attach" data-value="${esc(w.id)}">${esc(t('wb_attach_btn'))}</button></div>`)}
  </section>` : ''}
  <section>
    <h2>${esc(t('wb_ip_ledger'))}</h2>
    <p class="chart-meta">${esc(t('wb_ip_appear', {
      adopters: t('adopters', { n: cur.appearances.totals.adopters }),
      cheers: t('cheers_n', { n: cur.appearances.totals.cheers }),
      titles: cur.appearances.titles.length, debuts: cur.appearances.debuts.length }))}</p>
    <div class="pf-totals">
      <div><small>${esc(t('c_total_gross'))}</small><b>${money(cur.ledger.total.gross)}</b></div>
      <div><small>${esc(t('c_total_creator'))}</small><b>${money(cur.ledger.total.creator)}</b></div>
      <div><small>${esc(t('c_total_platform'))}</small><b>${money(cur.ledger.total.platform)}</b></div>
    </div>
    ${ledgerRows.length ? `<ul class="pf-ledger">${join(ledgerRows, e => `<li>${esc(day(e.at))} · ${esc(t('c_ledger_line', {
      kind: e.kind === 'promo' ? t('c_ledger_kind_promo') : t('c_ledger_kind_adopt'),
      work: titleByWork.get(e.workId) || e.workId,
      gross: money(e.grossCents), creator: money(e.creatorCents), platform: money(e.platformCents)
    }))} · ${esc(e.orderNo || '')}</li>`)}</ul>` : `<p>${esc(t('c_ledger_empty'))}</p>`}
  </section>`
}
function wbSection() {
  const wb = store.ipWorkbench()
  if (!wb.ips.length) {
    return `<section>
      <small>${esc(t('wb_kicker'))}</small>
      <h1>${esc(t('wb_title'))}</h1>
      <p>${esc(t('wb_none'))}</p>
      <p><a class="btn primary" href="submit.html">${esc(t('c_go_submit'))}</a></p>
    </section>`
  }
  if (!wbIpId || !wb.ips.some(x => x.ip.id === wbIpId)) wbIpId = wb.ips[0].ip.id
  const cur = wb.ips.find(x => x.ip.id === wbIpId)
  return `<section>
    <small>${esc(t('wb_kicker'))}</small>
    <h1>${esc(t('wb_title'))}</h1>
    <div class="chart-actions">${join(wb.ips, x => `<button type="button" data-do="wb-pick" data-value="${esc(x.ip.id)}" ${x.ip.id === wbIpId ? 'class="primary"' : ''}>${esc(x.ip.name)}</button>`)}</div>
  </section>
  ${wbPanel(cur, wb)}`
}

function render() {
  const center = store.creatorCenter()
  const worksById = new Map(center.works.map(w => [w.id, w]))
  const ledgerRows = [...center.ledger].reverse()
  P.$('#pf-creator').innerHTML = `${wbSection()}
  <section>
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
  // —— IP 工作台动作 ——
  if (action === 'wb-pick') {
    wbIpId = value
    render()
    return true
  }
  if (action === 'wb-declare') {
    const declarant = P.$('#wb-declarant')
    const scope = P.$('#wb-scope')
    const ref = P.$('#wb-ref')
    store.ipWorkbenchDeclareRights(wbIpId, {
      declarant: declarant ? String(declarant.value) : '',
      scope: scope ? String(scope.value) : '',
      declarationRef: ref ? String(ref.value) : ''
    })
    P.toast(t('wb_declare_ok'))
    render()
    return true
  }
  if (action === 'wb-profile') {
    const name = P.$('#wb-ip-name')
    const worldview = P.$('#wb-ip-worldview')
    store.ipWorkbenchUpdateProfile(wbIpId, {
      name: name ? String(name.value) : undefined,
      worldview: worldview ? String(worldview.value) : undefined
    })
    P.toast(t('wb_profile_ok'))
    render()
    return true
  }
  if (action === 'wb-attach') {
    store.ipWorkbenchAttachWork(wbIpId, value)
    P.toast(t('wb_attach_ok'))
    render()
    return true
  }
  if (action === 'wb-detach') {
    store.ipWorkbenchDetachWork(wbIpId, value)
    P.toast(t('wb_detach_ok'))
    render()
    return true
  }
  if (action === 'wb-price') {
    const input = P.$('#wb-price-' + value)
    const yuan = parseFloat(String(input && input.value).trim())
    const updated = store.ipWorkbenchSetPrice(wbIpId, value, Number.isFinite(yuan) ? Math.round(yuan * 100) : NaN)
    P.toast(t('c_price_ok', { price: price(updated.priceCents) }))
    render()
    return true
  }
  if (action === 'wb-backstory') {
    const get = f => { const el = P.$('#wb-bs-' + f + '-' + value); return el ? String(el.value) : '' }
    store.ipWorkbenchSetBackstory(wbIpId, value, {
      origin: get('origin'), age: get('age'), background: get('background'), milestones: get('milestones')
    })
    P.toast(t('wb_bs_ok'))
    render()
    return true
  }
  if (action === 'wb-story-create') {
    const get = id => { const el = P.$('#' + id); return el ? String(el.value).trim() : '' }
    store.ipWorkbenchCreateStoryline(wbIpId, value, {
      title: get('wb-sl-title-' + value) || undefined,
      synopsis: get('wb-sl-syn-' + value) || undefined,
      startDate: get('wb-sl-start-' + value) || undefined
    })
    P.toast(t('wb_story_create_ok'))
    render()
    return true
  }
  if (action === 'wb-ep-add') {
    harvestRows(value)
    wbRows[value].push(emptyRow())
    render()
    return true
  }
  if (action === 'wb-ep-remove') {
    const cut = value.lastIndexOf(':')
    const storylineId = value.slice(0, cut)
    const idx = Number(value.slice(cut + 1))
    harvestRows(storylineId)
    wbRows[storylineId].splice(idx, 1)
    if (!wbRows[storylineId].length) wbRows[storylineId] = [emptyRow()]
    delete wbRowErrs[storylineId]
    render()
    return true
  }
  if (action === 'wb-supply') {
    const storylineId = value
    const wb = store.ipWorkbench()
    const cur = wb.ips.find(x => x.ip.id === wbIpId)
    const sl = cur && cur.storylines.find(s => s.id === storylineId)
    if (!sl) return false
    const base = sl.episodes.length
    const rows = harvestRows(storylineId)
    // 逐行客户端校验（与 story.importSupply 同口径）：错误标回行内，
    // 不过就不发整批；服务端再逐行守一道，错误带行号原样回显。
    const errs = {}
    rows.forEach((row, i) => {
      const list = []
      const seq = base + i + 1
      if (!row.title.trim()) list.push(t('wb_err_title', { seq }))
      else if (Array.from(row.title.trim()).length > 40) list.push(t('wb_err_title_long', { seq }))
      if (!row.points.trim()) list.push(t('wb_err_points', { seq }))
      else if (Array.from(row.points.trim()).length > 2000) list.push(t('wb_err_points_long', { seq }))
      if (list.length) errs[i] = list
    })
    wbRowErrs[storylineId] = errs
    if (Object.keys(errs).length) { render(); return true }
    const episodes = rows.map((row, i) => ({
      seq: base + i + 1, title: row.title.trim(),
      sceneId: row.sceneId || null, points: row.points.trim()
    }))
    try {
      const r = store.ipWorkbenchImportSupply(wbIpId, storylineId, { episodes })
      delete wbRows[storylineId]
      delete wbSrvErrs[storylineId]
      P.toast(t('wb_supply_ok', { n: r.imported }))
    } catch (e) {
      if (e && Array.isArray(e.errors) && e.errors.length) {
        const ranges = supplyLineRanges(episodes)
        const general = []
        const perRow = {}
        for (const err of e.errors) {
          const hit = ranges.find(r => err.line >= r.from && err.line <= r.to)
          if (hit) (perRow[hit.row] ||= []).push(err.message)
          else general.push('第 ' + err.line + ' 行：' + err.message)
        }
        wbRowErrs[storylineId] = perRow
        wbSrvErrs[storylineId] = general.length ? general : e.errors.map(err => '第 ' + err.line + ' 行：' + err.message)
      } else {
        throw e
      }
    }
    render()
    return true
  }
  return false
})
