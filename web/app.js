'use strict'
const {states:{getState},date:{localDate},imprint,journey,relations:{weekDates,recentStrip},
  personas:{personas,getPersona,LEXICON_COMMON,lexiconGroups,getLexiconWord},questions:{questions:quizQuestions,scoreAnswers},tags,shop:{products},illustratedAvatar,rabbit,species,rabbitStage,livelyStage,denVisual,pet,petPersona,identity,renderedDress,overlayAnchors,visiting} = DailyAvatar
const {store} = data
const analytics = DailyAvatar.analytics.createAnalytics({ isSandbox:true })
window.__analytics = analytics
const track=(n,p)=>{ try{ analytics.track(n,{user_id:user?.id, ...p}) }catch{} }
const giftStatus = {pending_claim:'待领取', claimed:'已领取', expired:'已过期退款', already_owned:'对方已有已退款'}
const giftNotice = {claimed:'已领取，装扮已解锁', expired_refunded:'礼物已过期，款项退回送礼人', already_owned_refunded:'你已拥有这件装扮，款项已退回送礼人'}
let trackedRoute
const $ = selector => document.querySelector(selector)
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const join = (items,fn) => items.map(fn).join('')
const link = (route,label,cls='') => `<a class="btn ${cls}" href="#/${route}">${label}</a>`
const btn = (action,label,value='',cls='') => `<button class="${cls}" data-do="${action}" data-value="${value}">${label}</button>`
const checked = yes => yes ? 'checked' : ''
const stamp = iso => new Date(iso).toLocaleString('zh-CN',{month:'numeric',day:'numeric'})
const disclaimer = '本产品仅用于娱乐、情绪表达和状态记录，不构成医疗诊断、治疗建议或健康风险评估；如持续不适请咨询专业医生。'
const ranges = {private:'仅自己',friends:'好友',partial:'部分好友'}
// 主导航 = 前台 6 动作的入口面 (BACKEND_ARCHITECTURE 第一节, 第三波收口):
// 今天=选状态+陪它 (同页) / 好友=回朋友 / 我的库=发出去 (表情与卡片从库里发) /
// 换装=换装 / 广场=逛/串门 / 我的=账号归置 (含设置入口)。
// 商店已并入换装页、设置已并入我的页、表情专辑已并入我的库页, 均不再占主导航。
const navigation = [
  ['home','今天','M3 10L12 3L21 10V21H15V14H9V21H3Z'],
  ['friends','好友','M15 20v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M17 4q6 4 0 7m0 3q5 1 4 6'],
  ['library','我的库','M4 5h16v14H4zM8 9h8M8 13h5'],
  ['avatar','换装','M12 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10M5 21c1-4 4-6 7-6s6 2 7 6'],
  ['plaza','广场','M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'],
  ['me','我的','M16 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0']
]
let db, account, user, latest, contacts, route
let draft, editIll, editMbti, editPersonaType, editIdentity, editRendered, design, viewer, favorites, day, stage, preview
let adoptNew = false
let tagQuery=''
let libQuery='', libCollection=''
let momentSel = { kind: null, draft: null }
const mainState = r => r.personaId ? getPersona(r.personaId).name : r.word || getState(r.stateId).zh
let timer
function toast(message) {
  const el = $('[role=status]')
  el.textContent = message
  el.hidden = false
  clearTimeout(timer)
  timer = setTimeout(()=>el.hidden=true,2600)
}
function portrait(a,item,head=false) {
  const ill=item?.illustrated || a.illustrated
  const sp=species.get(ill?.libraryId)
  const plan=illustratedAvatar.wholePlan(ill,item?.stateId)
  const mark=a===account ? imprint.resolveImprint(a.pet?.imprint) : a.imprint
  return `<span class="pose-wrap"><img class="pose" src="${sp.webPath(head ? sp.head : plan.file)}" alt="${sp.name}">${imprintOverlay(mark)}</span>`
}
function theme(color) {
  return `--rabbit-accent:${color.accent};--rabbit-band:${color.band};--rabbit-tint:${color.tint}`
}
function ornament(accessory) {
  return accessory ? `<span class="rabbit-ornament" aria-label="${accessory.name}">${accessory.mark}</span>` : ''
}
// MBTI 徽章：宠物胸前的一枚自选标签。value 可为标签对象、四字母或标签 id。
// —— 锚点叠穿消费（GAP 审计核心 #3）：rendered 佩戴渲染全量改走
// shared/overlayAnchors.placementFor（逐角色锚点＋CAPS 缩放上限），定位一律
// 内联 style 输出，不再用 style.css 的 .slot-* 通用百分比贴片定位（帽子/
// 眼镜把主体带歪的旧口径；.slot-* 类名只留作语义钩子，不再承担定位）。
// centered = 中心对锚；head = bottomAligned，用 bottom 对齐帽底（与成品图
// 自身高宽比无关，帽底压进头顶的口径不变）。透明件：2026-12-28 打磨波
// 起 assets/dress_items_alpha/ 已全量补齐（tools/build_dress_alpha.py，
// rendered 清单 139 件全有透明正本），佩戴渲染一律走 alpha 正本，
// 不再有带奶油底的方形贴片上脸。
// fx 无身体锚点（placementFor 返回 null）：全幅口径，整幅覆盖预览；
// room/pose 同样返回 null：不贴身、不叠穿，归入未贴片名单具名说明。
// 物种锚点已于 2026-12-28 配饰实拍核验波标定进正本（10 只物种全有
// 逐只锚点，与定稿 7 只同口径）：物种与定稿角色一律走锚点路径渲染，
// 本消费侧无需区分主体类型。仍返回 null 的只有 room·pose（无身体锚点，
// 按设计不贴身），具名说明见 renderedFallbackNote。
const overlayImage = i => renderedDress.webImage(i)
const hasAnchors = subjectId => { try { overlayAnchors.getCharacter(subjectId); return true } catch { return false } }
// 返回 null = 该件在该主体上不叠穿（room·pose 无身体锚点）。
function anchoredLayerStyle(subjectId, item) {
  if (item.slot === 'fx') return 'left:50%;top:50%;width:100%;object-fit:contain'
  if (!hasAnchors(subjectId)) return null
  const p = overlayAnchors.placementFor(subjectId, item.slot)
  if (!p) return null
  const pct = v => (v * 100).toFixed(2) + '%'
  if (p.kind === 'bottomAligned')
    return `left:${pct(p.cx)};bottom:${pct(1 - p.bottomY)};width:${pct(p.width)};transform:translate(-50%,0);object-fit:contain`
  return `left:${pct(p.cx)};top:${pct(p.cy)};width:${pct(p.width)};object-fit:contain`
}
function unplacedRendered(dress, subjectId) {
  return renderedDress.resolveRenderedWorn(dress).items.filter(i => !anchoredLayerStyle(subjectId, i))
}
function renderedOrnaments(dress, subjectId) {
  const resolved = renderedDress.resolveRenderedWorn(dress)
  const subject = subjectId || editIll?.libraryId || data.getIllustrated()?.libraryId
  return join(resolved.items,i=>{
    const style = anchoredLayerStyle(subject, i)
    return style ? `<img class="rendered-layer slot-${i.slot} anchored-layer" style="${style}" src="${overlayImage(i)}" alt="${i.name}" title="${i.name}">` : ''
  })
}
// 未贴片具名说明：只有 room·pose 这类无身体锚点的件会进名单，不贴片凑数。
function renderedFallbackNote(dress, subjectId) {
  const subject = subjectId || editIll?.libraryId || data.getIllustrated()?.libraryId
  const unplaced = unplacedRendered(dress, subject)
  if (!unplaced.length) return ''
  const reason = hasAnchors(subject) ? '这类配饰无身体锚点（全图/地面口径），不走锚点叠穿'
    : `${species.get(subject).name}尚无逐只锚点数据，预览按母图本体展示`
  return `<p class="rendered-fallback"><small>已佩戴（预览未贴片）：${join(unplaced,i=>esc(i.name))} —— ${reason}，不做通用贴片凑数；佩戴已保存。</small></p>`
}
function identityOrnaments(dress, skipIds = []) {
  const resolved = identity.resolveIdentityWorn(dress)
  return join(resolved.items.filter(i => !skipIds.includes(i.id)),i=>`<span class="identity-ornament slot-${i.slot}" title="${i.name}">${i.mark}</span>`) +
    (resolved.gesture ? `<span class="identity-gesture" title="标志手势">${resolved.gesture.name}</span>` : '')
}
// 定制页预览的徽章佩戴层：选了 MBTI 徽章或星座挂件，预览直接把 rendered
// 胸标按逐角色锚点戴到胸前（佩戴效果），不许只摆徽章单品图或文字 chip。
// 锚点贴片失败时 MBTI 回落文字 chip（不拿通用贴片凑数）；星座胸标已贴片时
// identityOrnaments 的 emoji 挂件让位，避免同一件双显。
function medalPreviewLayers() {
  let html = ''
  let skipIds = []
  const mbtiTag = editMbti ? tags.getMbtiType(editMbti) : null
  if (mbtiTag) {
    const medal = renderedDress.mbtiMedalFor(mbtiTag.label)
    const layer = medal ? renderedOrnaments({ itemIds: [medal.id] }) : ''
    html += layer || mbtiChip(editMbti)
  }
  const zodiacItem = identity.resolveIdentityWorn(editIdentity).items.find(i => i.kind === 'zodiac')
  if (zodiacItem) {
    const medal = renderedDress.zodiacMedalFor(zodiacItem.slug)
    const layer = medal ? renderedOrnaments({ itemIds: [medal.id] }) : ''
    if (layer) { html += layer; skipIds = [zodiacItem.id] }
  }
  return { html, skipIds }
}
function mbtiChip(value, common=false) {
  const tag = value ? tags.getMbtiType(value.id || value.label || value) : null
  if (!tag) return ''
  return `<span class="mbti-chip${common ? ' common' : ''}" style="--mbti-color:${tag.color}" title="MBTI 徽章 ${tag.label}">${common ? '<small>共同</small> ' : ''}${tag.label}</span>`
}
function petSwitcher() {
  const pets=data.listPets().filter(p=>p.adopted)
  if (!pets.length) return ''
  return `<div class="row chips pet-switcher" role="group" aria-label="我的宠物">
    ${join(pets,p=>btn('switchPet',(p.active?'● ':'')+esc(p.name)+' · '+esc(p.speciesName),p.petId,p.active?'active':''))}
    ${btn('adoptNew','＋ 再领养一只')}
  </div>`
}
// 共养关系锚首屏呈现（SX-04）：第 N 天只读 copet.createdAt；下一个共同
// 里程碑只取下一成长段（STAGES 既有定义），去情侣化、不设纪念日程。
function copetAnchorHtml(c) {
  if (!c || !c.active || !c.togetherDays) return ''
  const m = c.nextMilestone
  const next = m ? '下一个共同里程碑：一起陪它把日子过得更熟一点'
    : '往后每一天都是你们一起陪它过的日子'
  return `<div class="copet-anchor"><b>一起养的第 ${c.togetherDays} 天</b><small>${next}</small></div>`
}
// 共养日级呈现（SX-01＋SX-02，波十三）：首屏分工视图只列今日双方逐条事实
// （谁、什么时段、做了什么），未到场一方只写「今天还没有照料记录」的事实句；
// 双方都到场才出共同完成卡（收藏条目由 copet.care 在闭合时写入共同收藏）。
// 全面不出现催促/缺席/差次类文案，不催不罚。
function copetTodayHtml(c) {
  if (!c || !c.active || !c.todayCare) return ''
  const rows = c.owners.map(o => {
    const p = c.todayCare.perOwner[o]
    const name = esc(c.ownerNames?.[o] || 'TA')
    if (!p || !p.done) return `<div class="copet-day-row"><b>${name}</b><small>今天还没有照料记录</small></div>`
    const facts = p.entries.map(e => `${esc(e.period)}${esc(e.phrase)}`).join(' · ')
    return `<div class="copet-day-row"><b>${name}</b><small>${facts}</small></div>`
  }).join('')
  const done = c.todayCare.complete
    ? `<div class="copet-day-done"><b>今日双人照顾 · 已共同完成</b><small>${esc(c.name)}今天被你们两个人一起照顾了，这一天已经收进共同收藏。</small></div>` : ''
  return `<div class="copet-day"><b class="copet-day-title">今天的照顾分工</b>${rows}${done}</div>`
}
// 共养共同期待首屏呈现（SX-05，波十五）：一条共享小期待挂共养小屋首屏，
// 双方任一方可留/改/清空，打开看到的都是 copet 本体同一条 wish；
// 未留时只写事实句「还没有共同的小期待」，不催不罚、无缺席感文案。
function copetWishHtml(c) {
  if (!c || !c.active) return ''
  const w = c.wish
  const body = w
    ? `<div class="copet-wish-text">「${esc(w.text)}」</div><small>${esc(w.byName || 'TA')}留下的 · 你们两个人都能改</small>`
    : `<div class="copet-wish-text">还没有共同的小期待</div><small>想留一句就写在这里，两个人打开都看得到同一条。</small>`
  return `<div class="copet-wish"><b class="copet-wish-title">我们的共同小期待</b>${body}
    <div class="row"><input id="copet-wish-input" maxlength="60" placeholder="写一句你们的小期待" aria-label="共同小期待" value="${w ? esc(w.text) : ''}">
    ${btn('copetWishSave', '留在这里', c.id, 'primary')}${w ? btn('copetWishClear', '清空', c.id) : ''}</div></div>`
}
// 共养共享粮仓首屏呈现（SX-03，波十六）：只显存量总数一个数；存量为 0 时
// 只写事实句「粮仓现在是空的」，不催不罚、不做明细账本/第二货币。
function copetGranaryHtml(c) {
  if (!c || !c.active) return ''
  const n = Number.isFinite(c.granary) ? c.granary : 0
  const body = n > 0
    ? `<div class="copet-granary-text">粮仓里有 ${n} 份食物</div><small>喂食会用掉 1 份；你们两个人同一天都照顾过它时，粮仓会补回 2 份。</small>`
    : `<div class="copet-granary-text">粮仓现在是空的</div><small>存量 0 份。你们两个人同一天都照顾过它时，粮仓会补回 2 份。</small>`
  return `<div class="copet-granary"><b class="copet-granary-title">共享粮仓</b>${body}</div>`
}
// 共养每日共同小事首屏呈现（SX-06，波十七）：每日一条由日期派生，一人先做、
// 另一人接力完成；正文按这只宠物的人格×当日场景生成（copet.dailyTask）。
// 未接力只写事实句，不催不罚；完成只记事实，不给任何数值。
function copetDailyTaskHtml(c) {
  if (!c || !c.active || !c.dailyTask) return ''
  const t = c.dailyTask
  const head = `<div class="copet-task-text">${esc(t.title)}</div><small>${esc(t.sceneName)} · ${esc(t.personaLabel || '它的脾气')} · 午间仪式「${esc(t.ritualName)}」里同一件小事</small>`
  let body
  if (t.state === 'done') {
    body = `<div class="copet-task-step">${esc(t.firstStep)}</div><div class="copet-task-step">${esc(t.relayStep)}</div>` +
      `<small>${esc(t.firstBy?.byName || 'TA')}先做了第一步，${esc(t.relayBy?.byName || 'TA')}接上了第二步，这件小事完成了。</small>`
  } else if (t.state === 'waiting_relay') {
    body = `<div class="copet-task-step">${esc(t.firstStep)}</div><small>${esc(t.firstBy?.byName || 'TA')}已经先做了第一步。</small>` +
      `<div class="copet-task-step">${esc(t.relayStep)}</div><div class="row">${btn('copetDailyTask', '我来接上这一步', c.id, 'primary')}</div>`
  } else {
    body = `<div class="copet-task-step">${esc(t.firstStep)}</div><small>今天还没有人先做这一步。</small>` +
      `<div class="copet-task-step">${esc(t.relayStep)}</div><div class="row">${btn('copetDailyTask', '我先做这一步', c.id, 'primary')}</div>`
  }
  return `<div class="copet-task"><b class="copet-task-title">每日共同小事</b>${head}${body}</div>`
}
// 生命阶段呈现（STAGES 裁定 T1）：唯一口径新三段，数据只来自
// view.lifeStage（store 经 wire 对同账本实算＋advance 合段）；呈现只报
// 生活感与实数构成——段名＋blurb＋这一段的日常动作/回应一句/小习惯＋
// 一起过了几天、共同经历几件。不报差额、不预告下一段。
function lifeStageHtml(ls, personalityWord) {
  if (!ls) return `<div class="between"><b>性格 ${esc(personalityWord || '')}</b></div>`
  const p = ls.presentation || {}
  return `<div class="between"><b>${esc(ls.phaseName)} · 性格 ${esc(personalityWord || '')}</b></div>
    <p class="life-stage-blurb">${esc(ls.blurb || '')}</p>
    ${p.actions?.length ? `<div class="pet-habits">${join(p.actions, a=>`<span class="tagchip">${esc(a)}</span>`)}</div>` : ''}
    ${p.line ? `<p class="life-stage-line">${esc(p.line)}</p>` : ''}
    ${p.habit ? `<small>小习惯：${esc(p.habit)}</small><br>` : ''}
    <small>一起过了 ${ls.daysTogether} 天 · 共同经历 ${ls.sharedTotal} 件</small>`
}
function petDetails(view) {
  const {personality,bring,todayCount,daylife}=view
  const progress=view.journey.chapter + (!bring.collected && !view.journey.done ? 1 : 0)
  return `${lifeStageHtml(view.lifeStage, personality.word)}<div class="between"><small>今天已照料 ${todayCount} 次</small></div>
    ${daylife?`<div class="pet-daylife"><small>今天它在「${esc(daylife.sceneName)}」</small><div>${esc(daylife.event)}</div>
    <small>今日小动作：${esc(daylife.micro)} · 说话口吻：${esc(daylife.voiceTone)}</small></div>`:''}
    ${view.autolife?`<div class="pet-lifestream"><small>它自己的一天 · 它的小爱好：${esc(view.autolife.hobby)}</small>
    ${join(view.autolife.stream,e=>`<div class="life-row"><span class="life-time">${e.time}</span><b>${esc(e.kindName)}</b><span>${esc(e.text)}</span></div>`)}</div>`:''}
    <div class="pet-bring">
      <a class="journey-link" href="#/journal">成长手帐 · 它为什么长成这样 <span>翻看 ›</span></a>
      <a class="journey-link" href="#/me">远行手账 · 第 ${progress}/${view.journey.total} 章 <span>翻看 ›</span></a>
      ${bring.collected ? `<b>今天它带回了：${esc(bring.item.name)}</b><div>${esc(bring.item.text)}</div>` : ''}
      <small>${esc(bring.teaser)}</small>
      ${bring.collected ? '' : link('bring','看看它今天带回了什么')}</div>`
}
// 聊天面板：它起话题、你从选项接话、多轮往下聊（shared/chat 引擎＋
// store 会话）。旧的六句固定话术退为引擎外史料，面板不再摆按钮阵。
function chatPanel(view) {
  const s = store.getChatSession()
  if (!s.active) return `<div class="chat-panel"><small>它有话想跟你说——它起话题，你接话，能聊好几轮，还记得聊过什么。</small>${btn('chatStart','跟它聊聊','','primary')}</div>`
  return `<div class="chat-panel"><div class="chat-turns">${join(s.turns,t=>`<p class="chat-line ${t.who}"><b>${t.who==='pet'?esc(account.illustrated.cubName):'你'}</b>：${esc(t.text)}</p>`)}</div>
    ${s.expression?`<small>${esc(s.expression)} · ${esc(s.motion||'')}</small>`:''}
    <div class="row chips chat-options">${join(s.options||[],o=>btn('chatChoose',o.text,o.id))}</div></div>`
}
function petHome() {
  const ill=data.getIllustrated()
  const {color,accessory}=illustratedAvatar.wholePlan(ill)
  if (!ill) return `<section id="pet-home" class="pet-home welcome" style="${theme(color)}">
    <h2>宠物小屋</h2>${portrait(account)}<p>领养一只宠物，陪它慢慢长大</p>${link('adopt','去领养','primary big')}</section>`
  const view=store.getPet()
  const sp=species.get(ill.libraryId)
  // 出门在外：小屋空着，只剩字条和陆续寄回的明信片——它不在，照料与
  // 聊天都停，舞台也不站桩（它根本不在家）。
  if (view.travel?.status==='away') {
    const cards=view.collection.filter(e=>e.kind==='postcard')
    return `<section id="pet-home" class="pet-home" style="${theme(color)}">
    <div class="between"><div><small>宠物小屋 · ${color.name}</small><h2>${esc(ill.cubName)}</h2></div>${link('avatar','换装扮')}</div>
    ${petSwitcher()}
    <div class="pet-away"><h3>小屋空着——它出门了</h3>
      <p class="travel-note">「${esc(view.travel.note||'我出门走走，回来讲给你听。')}」</p>
      <small>去了「${esc(view.travel.destName||'远方')}」 · ${esc(view.travel.departDate||'')} 出门 · 它玩够了自己回来，不用等、也不用找</small>
      ${cards.length?`<div class="travel-cards"><h4>它寄回的明信片</h4>${join(cards,c=>`<article class="postcard"><b>${esc(c.name)}</b><p>${esc(c.text)}</p><small>${esc(c.date)}</small></article>`)}</div>`:'<p><small>明信片还在路上——它安顿下来就会寄。</small></p>'}
    </div>
    <div id="pet-details">${petDetails(view)}</div>
  </section>`
  }
  // 小屋待机全员走灵动舞台(canvas 多通道引擎);挂载失败时舞台内部回退 GIF。
  // SX-07(波十八):小窝主视觉改「一只一图」成品图——宠物画进暖屋场景的
  // 完整成品图作首屏主视觉(img.den-visual),灵动舞台退为互动层(canvas 在
  // den 模式下整幅驱动成品图微动+prop,戳/照料/陪玩/表情入口全保留);
  // 无成品图注册的物种回落旧分层舞台。
  const denSrc=denVisual?.webPath(sp.id) || null
  const stageHtml=`<button type="button" class="rabbit-stage lively-stage" data-mode="loading" data-species="${sp.id}"${denSrc?` data-den-visual="1"`:""} aria-label="戳一戳${esc(ill.cubName)}">
      ${denSrc?`<img class="den-visual" src="${denSrc}" alt="${esc(ill.cubName)}在暖屋客厅里">`:""}
      <canvas width="512" height="512"></canvas>
      <img class="rabbit-backup" alt="${esc(sp.name)}" hidden>${ornament(accessory)}${renderedOrnaments(store.getRenderedDress())}${mbtiChip(view.mbti)}${imprintOverlay(view.imprint)}
    </button>`
  return `<section id="pet-home" class="pet-home" style="${theme(color)}">
    <div class="between"><div><small>宠物小屋 · ${color.name}</small><h2>${esc(ill.cubName)}</h2></div>${link('avatar','换装扮')}</div>
    ${petSwitcher()}
    ${stageHtml}
    ${renderedFallbackNote(store.getRenderedDress())}
    ${(()=>{ const d=store.getIdentityDress(); return d.items.length || d.gesture
      ? `<div class="row chips identity-worn">${join(d.items,i=>`<span class="tagchip">${i.mark} ${i.name}</span>`)}${d.gesture?`<span class="tagchip">✋ ${d.gesture.name}</span>`:''}</div>` : '' })()}
    <div class="pet-caption" aria-live="polite">${view.autolife?.now?.awake ? `此刻它正在「${esc(view.autolife.now.sceneName)}」${esc(view.autolife.now.kindName)}：${esc(view.autolife.now.text)}` : esc(view.daylife.greeting)}</div>
    <div class="row chips pet-actions">${join(pet.CARE_ACTIONS,a=>btn('care',a.mark+' '+a.name,a.id))}</div>
    ${carePanel==='play' ? `<div class="row chips play-variants">${join(pet.PLAY_VARIANTS,v=>btn('playVariant',v.mark+' '+v.name,v.id))}</div>` : ''}
    ${carePanel==='talk' ? chatPanel(view) : ''}
    <div id="pet-details">${petDetails(view)}</div>
  </section>`
}
let openedEcho, stopObserving
// 陪玩/说话是「陪它」内部的二段选择：面板展开状态只存前端，不新增前台入口。
let carePanel = null
const labels = { tease:'逗一逗', helpfeed:'帮喂', gift:'送东西', pat:'拍一拍', copet:'照顾共养宠物' }
function summaryText(groups) {
  const counts = { tease:0, helpfeed:0, gift:0, pat:0, copet:0 }
  for (const group of groups) for (const action of group.actions || []) counts[action.kind] += action.count
  return [groups.some(g=>g.viewed) && '有朋友来过', counts.tease && `收到 ${counts.tease} 次逗一逗`,
    counts.helpfeed && `朋友帮喂了 ${counts.helpfeed} 次`, counts.gift && `${counts.gift} 件礼物已入收藏`,
    counts.copet && `共养宠物被照顾了 ${counts.copet} 次`].filter(Boolean).join(' · ')
}
function echoSummary() {
  const summary = summaryText(store.getEchoInbox())
  return summary ? `<section class="echo-summary"><a href="#/echo"><strong>回响　›</strong>${summary}</a></section>` : ''
}
function echoGroups(groups) {
  return join(groups, group=>{
    const r = account.records.find(r=>r.id===group.expressionId)
    const title = group.actions?.some(a=>a.kind==='copet') ? '我们的共养宠物'
      : r ? mainState(r)+' · '+r.text : group.expressionId ? '已收起的表达' : '宠物小屋'
    return `<section class="echo-group"><details open><summary>${esc(title)}</summary>${group.viewed?'<p>有朋友来过</p>':''}
      ${join(group.actions || [], a=>`<details><summary>${a.item?esc(a.item.name)+' · 已入收藏':labels[a.kind]} × ${a.count}</summary>
        <div class="origins">${join(a.actors,actor=>`<p>${esc(actor.name)} · ${labels[a.kind]} × ${actor.count}</p>`)}</div>
        ${a.kind==='helpfeed'?'<small>你可以在「我的」里查看私密照料记录。</small>':''}</details>`)}
    </details></section>`
  })
}
function echoPage() {
  if (openedEcho?.owner !== user.id) {
    const history = store.getEchoHistory()
    try { openedEcho = { owner:user.id, history, groups:store.markEchoRead(), visits:store.markVisitRead() } }
    catch { return `<p>这次打开未能保存，请稍后再试。</p>${link('home','返回小屋')}` }
  }
  const { groups, history, visits } = openedEcho
  const inboxMsgs = store.listMessageInbox()
  const allEmpty = !groups.length && !inboxMsgs.length && !visits.length && !history.length
  return `<div class="between"><h1>我的回响</h1>${link('home','返回小屋')}</div>
    ${allEmpty?'<p>还没有人来过。朋友来看你、逗逗你的宠物、帮你喂一次，或者来串个门，都会记在这里。</p>':''}
    ${groups.length?`<p>${summaryText(groups)}</p>${echoGroups(groups)}`:''}
    ${inboxMsgs.length?`<h2>好友留言</h2>${join(inboxMsgs,m=>`<section class="echo-msg">
      <p><b>${esc(m.fromName)}</b> · ${stamp(m.at)}${m.replyToId?' · 回你的话':''}</p><p>${esc(m.text)}</p>
      ${m.replied?'<small>已回过啦</small>':`<textarea id="reply-${m.id}" maxlength="60" rows="2" placeholder="回一句（最多 60 字）" aria-label="回复${esc(m.fromName)}"></textarea>
      ${btn('replyMessage','回一句',m.id,'primary')}`}</section>`)}`:''}
    ${visits.length?`<h2>串门回响</h2>${join(visits,g=>`<section class="echo-visit">
      <p><b>${esc(g.visitorPetName)}</b>（${esc(species.get(g.visitorSpeciesId).name)}）来串门啦</p>
      <p>${[g.pat?`摸摸头 × ${g.pat}`:'',g.gifts.length?`送来 ${join(g.gifts,n=>'「'+esc(n)+'」')}`:'',g.notes.length?`留了 ${g.notes.length} 句话`:''].filter(Boolean).join(' · ')}</p>
      ${join(g.notes,t=>`<p class="visit-note">「${esc(t)}」</p>`)}
      <a class="cottage-link" href="#/visit/${g.visitorHandle}">回访 ${esc(g.visitorPetName)} ›</a></section>`)}`:''}
    ${history.length?`<h2>之前的回响</h2>${join(history,batch=>`<details><summary>${summaryText(batch)}</summary>${echoGroups(batch)}</details>`)}`:''}
    ${link('me','去看宠物收藏')}`
}
function dayCardSection() {
  const card = store.getDayCard()
  return `<section class="day-card"><h2>${esc(card.petName)}的今日经历</h2>
    ${card.travel?.status==='away'?`<p><b>它出门了</b> · 去了「${esc(card.travel.destName||'远方')}」，字条：「${esc(card.travel.note||'')}」</p>${card.travel.bulletin?`<p><small>路上捎话：${esc(card.travel.bulletin.text)}</small></p>`:''}`:''}
    ${card.empty ? '<p><small>它今天带回的故事、成长，还有串门来的小客人，都会自动记在这张卡上。</small></p>'
    : `${join(card.lines,l=>`<p><b>${esc(l.title)}</b><br><small>${esc(l.text)}</small></p>`)}`}
    ${card.lifeStream?.length?`<div class="life-stream"><h3>它自己的一天</h3>${join(card.lifeStream,e=>`<p><b>${e.time} ${esc(e.kindName)}</b> · ${esc(e.text)}${e.say?`<br><small>${esc(e.say)}</small>`:''}</p>`)}</div>`:''}
    ${(!card.empty || card.lifeStream?.length) ? btn('shareDayCard','把今天的经历做成卡片分享','','primary') : ''}
    <p>${link('plaza','去串门广场看看 ›')}</p></section>`
}
function comebackSection() {
  // 回归仪式（D-08）：上次到访记在本地，隔 ≥2 天回来先看「它这段时间」。
  if (!account.illustrated) return ''
  let last = null
  try {
    const k = 'zaizai:lastVisit:' + user.id
    last = localStorage.getItem(k)
    localStorage.setItem(k, day)
  } catch { return '' }
  if (!last) return ''
  const sum = store.comebackSummary(last, day)
  if (!sum) return ''
  return `<section><h2>你不在的这段时间</h2><p>${esc(sum.headline)}</p>${sum.days.map(d =>
    `<p><small>${esc(d.date.slice(5).replace('-', ' / '))}</small>　${d.picks.map(p => esc(p.text)).join('')}${d.bringName ? `还带回了「${esc(d.bringName)}」，收在收藏里。` : ''}</p>`).join('')}</section>`
}
function ritualSection() {
  // 晨晚仪式栈：三个轻仪式各有门，状态只认真实锚动作；窗口走完就是
  // 走完，不记缺席账。节律读数让主人一眼看出它今天的日子过到哪一段。
  if (!account.illustrated) return ''
  let stack = null
  try { stack = store.getRitualStack(day) } catch { return '' }
  if (!stack) return ''
  // B2-1 补线：回提行真实呈现即记账——本函数返回的 HTML 会被 home() 直接
  // 拼进首页，stack.memory 存在即意味着回提行会被用户看到，此时调用
  // recordMemoryRecall('morning') 计入验收线「跨天主动回提率」；同日同面
  // 幂等（store 层保证），重复渲染不重复计；记账失败不挡渲染。
  if (stack.memory) { try { store.recordMemoryRecall('morning', day) } catch {} }
  const marks = { done: '✓', now: '●', later: '○', passed: '·' }
  return `<section class="ritual-stack"><h2>今天的三个小仪式</h2>
    ${join(stack.rituals, r => `<p><b>${marks[r.status] || ''} ${esc(r.name)}</b> <small>${esc(r.windowLabel)} · ${esc(r.statusLabel)}</small><br>${esc(r.headline)}<br><small>${esc(r.text)}</small>${r.status === 'now' ? '<br>' + link(r.entry, esc(r.entryLabel), 'primary') : ''}</p>`)}
    ${stack.memory ? `<p><small>它记着的一件事：${esc(stack.memory.line)}</small></p>` : ''}
    <p><small>${esc(stack.rhythm.readout)}</small></p>
    ${stack.rhythm.segments.length ? `<p><small>${stack.rhythm.segments.map(s => esc(s.label) + (s.state === 'now' ? '（现在）' : s.state === 'past' ? ' ✓' : '')).join('　')}</small></p>` : ''}
  </section>`
}
function storyEntrySection() {
  // 今日新集入口（故事引擎线 A，W3）：领养的角色里有故事线的才出现；
  // 今日有新集的置顶标出来，未读数与进度如实读账本（store.homeStoryEntries
  // 走 story.js 推进器，全网同进度）。待供稿的只标待供稿，不编新集。
  let entries = null
  try { entries = store.homeStoryEntries(day) } catch { return '' }
  if (!entries || !entries.length) return ''
  return `<section class="story-entries"><h2>它们的故事</h2>
    ${join(entries, e => `<p><b>${esc(e.title)}</b>${e.storylineTitle ? ` · ${esc(e.storylineTitle)}` : ''}
      ${e.pendingSupply ? '<br><small>故事待供稿，供稿到位后按天更新。</small>'
        : e.hasNewToday ? `<br><small>今日新集：第 ${e.todaySeq} 集「${esc(e.todayTitle || '')}」</small>`
        : `<br><small>已解锁 ${e.unlocked}/${e.total} 集${e.pendingRead ? ` · ${e.pendingRead} 集还没看` : ''}</small>`}
      <br><a class="cottage-link" href="${esc(e.href)}">去看它的故事 ›</a></p>`)}
  </section>`
}
function ourStorySection() {
  // 我们的故事（线 B，W4）：主宠与主人共同经历长出的时间线，与线 A
  // 入口（storyEntrySection）分开呈现。数据走 store.ourStoryTimeline
  // （与角色页同一个读取口），条目逐字来自自家账本；没有共同经历时
  // 整区不出现，不拿空话占位。
  if (!account.illustrated) return ''
  let data = null
  try { data = store.ourStoryTimeline() } catch { return '' }
  if (!data || !data.entries.length) return ''
  const recent = [...data.entries].reverse().slice(0, 5)
  const row = e => {
    const fact = !e.text && e.facts
      ? (e.facts.variantName ? `${esc(e.facts.variantName)}${e.facts.count > 1 ? ' × ' + e.facts.count : ''}`
        : e.facts.actionName ? `${esc(e.facts.actionName)} × ${e.facts.count}` : '')
      : ''
    return `<p><b>${esc(e.date)}</b> · ${esc(e.title)}${e.text ? `<br><small>${esc(e.text)}</small>` : ''}${fact ? `<br><small>${fact}</small>` : ''}</p>`
  }
  return `<section class="story-entries our-entries"><h2>你和${esc(data.petName || '它')}的故事</h2>
    ${join(recent, row)}
    <p><small>只属于你们两个的故事，不卖、不送、转不到别人手里。</small></p>
  </section>`
}
function home() {
  return `${pendingLink()}
    <div class="between"><h1>你好，${esc(user.nickname)}</h1><small>${day.slice(5).replace('-',' / ')}　周${'日一二三四五六'[new Date().getDay()]}</small></div>
    ${petHome()}
    ${comebackSection()}
    ${ritualSection()}
    ${storyEntrySection()}
    ${ourStorySection()}
    ${echoSummary()}
    ${account.illustrated ? dayCardSection() : ''}
    <section>
      <small>${streakText()}</small>
      <h2>${latest ? esc(mainState(latest))+' · '+esc(latest.text) : '今天想说点什么？'}</h2>
      ${latest ? `<small>${stamp(latest.createdAt)} 更新</small>` : ''}
      ${link('state','今天是什么状态？　→','primary big')}
      ${link('library','我的表情　·　'+store.listExpressions().length,'big')}
    </section>
    ${latest && contacts.length?`<section><h2>只告诉好友</h2>
      <p>不想发朋友圈的时候，把今天的状态卡只推给好友，朋友打开你就能看到回执。</p>
      ${btn('pushStatus','只推给好友',latest.id,'primary')}</section>`:''}
    ${account.illustrated?`<section><h2>想有人陪陪</h2>
      <p>状态不太好的时候，不用自己开口——让${esc(account.illustrated.cubName)}替你喊朋友来坐坐。</p>
      ${btn('comfortAsk','让它替我喊朋友来陪陪','','primary')}</section>`:''}`
}
function avatar() {
  if (editMbti === undefined) editMbti = store.getMbti()?.id || null
  if (editPersonaType === undefined) editPersonaType = store.getPetPersonaType()?.id || null
  if (editIdentity === undefined) {
    const saved = store.getIdentityDress()
    editIdentity = { accIds: [...saved.accIds], gestureId: saved.gestureId }
  }
  if (editRendered === undefined) {
    editRendered = { itemIds: [...store.getRenderedDress().itemIds] }
  }
  const idRec = identity.recommendFor({ mbti: editMbti,
    zodiac: store.getCardTags().find(t => t.category === 'zodiac')?.id })
  if (!editIll) {
    if (adoptNew) {
      // 再领养一只：从空白新伙伴起步，不带当值那只的名字与装扮。
      editIll={...illustratedAvatar.defaultIllustrated(),cubName:'',colorId:null,accId:undefined,
        firstNote:'',mark:{markId:null,trimId:'none',positionId:'forehead'}}
    } else {
      const {imprint:mark,firstNote}=store.getPet()
      const config=data.getIllustrated() || {...illustratedAvatar.defaultIllustrated(),cubName:'',colorId:null,accId:undefined}
      editIll={...config,firstNote,mark:mark || {markId:null,trimId:'none',positionId:'forehead'}}
    }
  }
  const {base,color,accessory}=illustratedAvatar.wholePlan(editIll)
  const sp=species.get(editIll.libraryId)
  const medalPreview=medalPreviewLayers()
  // 人格展示：当前这只的天生脾气（人格第一轴）＋按用户自选型给的双路推荐
  // （同型／互补补自己）；没自选型时推荐区不出现，不逼选。
  const myAdoptLine=petPersona.adoptLine(editIll.libraryId, editPersonaType)
  const recs=petPersona.recommendationsFor(tags.getMbtiType(editMbti)?.label)
  const wall=illustratedAvatar.dressWall()
  const choices=(title,key,items)=>`<div class="mark-options ${key}" role="group" aria-label="${title}">
    ${join(items,p=>`<button data-do="imprintChoice" data-value="${key}/${p.id}" aria-pressed="${editIll.mark[key]===p.id}"
      class="${editIll.mark[key]===p.id?'active':''}">${p.glyph?`<b>${p.glyph}</b>`:''}${p.name}</button>`)}</div>`
  const presets=[
    {name:'经典套装',value:base.colors[0].id+'/'+(base.accessories[0]?.id || 'none')},
    {name:'铃儿套装',value:base.colors[0].id+'/'+(base.accessories[2]?.id || 'none')},
    {name:'轻装套装',value:base.colors.at(-1).id+'/none'}]
  return `<h1>${adoptNew?'领养新伙伴 · '+base.name:account.illustrated?'我的'+base.name:'领养'+base.name}</h1>
    <section class="row">${link('shop','商店 · 买装扮','big')}</section>
    <section id="illustrated" style="${theme(color)}">
      <h2>先选物种</h2><div class="row chips species-strip">${join(species.ORDER,id=>{
        const s=species.get(id)
        return btn('pickSpecies',s.name,id,editIll.libraryId===id?'active':'')})}</div>
      <p><small>${esc(base.name)} · ${esc(sp.persona)}</small></p>
      ${myAdoptLine?`<p><small>${esc(myAdoptLine.text)}</small></p>`:''}
      ${recs?`<div class="persona-recs"><h3>按你的型挑一只 <small>MBTI 一共 16 型 · ${esc(recs.note)}</small></h3>
        ${join([recs.same,recs.complement],g=>{const adoptable=g.pets.filter(p=>species.ORDER.includes(p.rosterId))
          return adoptable.length?`<p><small><b>${esc(g.title)}（${esc(g.type)} 型）</b> · ${esc(g.reason)}</small></p><div class="row chips">${join(adoptable,p=>btn('pickSpecies',species.get(p.rosterId).name+(p.rare?' · 稀有双型':''),p.rosterId,editIll.libraryId===p.rosterId?'active':''))}</div>`:''})}
      </div>`:''}
      <div class="studio"><div class="rabbit-preview">
        <img class="pose" src="${sp.webPath(sp.full)}" alt="${sp.name}">${ornament(accessory)}${identityOrnaments(editIdentity,medalPreview.skipIds)}${renderedOrnaments(editRendered)}${medalPreview.html}${imprintOverlay(imprint.resolveImprint(editIll.mark))}
      </div>${renderedFallbackNote(editRendered, editIll.libraryId)}</div>
      <label for="cubname"><b>给它起个名字</b><input id="cubname" type="text" maxlength="12" value="${esc(editIll.cubName)}" required></label>
      <h2>配色</h2><div class="row chips">${join(base.colors,p=>
        btn('illColor',`<i style="background:${p.band}"></i>${p.name}${p.limited?' · 限定':''}`,p.id,editIll.colorId===p.id?'active':''))}</div>
      ${base.colors.some(p=>p.limited) && !user.unlockedIds.includes('char_limited')?`<p><small>星云限定配色在「限定角色包」里，解锁后全物种可用。</small></p>`:''}
      <h2>装扮 <small>可以不穿</small></h2>
      <div class="row chips">${btn('noAccessory','不穿装扮','',editIll.accId===null?'active':'')}${join(base.accessories,p=>
        btn('illCubAcc',p.mark+' '+p.name,p.id,editIll.accId===p.id?'active':''))}</div>
      ${editIll.libraryId==='jiutuan'?`<h2>它的脾气 <small>原创家族的脾气由你替它选一型 · 和长相分开挑 · 随时可换</small></h2>
      <div class="row chips">${btn('personaTypeNone','先不选','',!editPersonaType?'active':'')}${join(tags.MBTI_TYPES,t=>
        btn('personaTypePick',t.label,t.id,editPersonaType===t.id?'active':''))}</div>
      ${editPersonaType?`<p><small>${esc(petPersona.adoptLine('jiutuan', editPersonaType)?.text || '')}</small></p>`:`<p><small>先不选也行：它先按你怎么陪它慢慢显脾气，选了型它就按那一型的路数说话过日子。</small></p>`}`:''}
      <h2>MBTI 徽章 <small>挂在它胸前 · 自己选、随时换、可以摘 · 不做测试</small></h2>
      <div class="row chips">${btn('mbtiNone','不佩戴','',!editMbti?'active':'')}${join(tags.MBTI_TYPES,t=>
        btn('mbtiPick',t.label,t.id,editMbti===t.id?'active':''))}</div>
      <h2>身份套装 <small>标志配件＋手势＋星座挂件 · 只推荐不强制 · 可以混搭</small></h2>
      ${idRec.reasons.length
        ? `<p class="identity-rec">${idRec.reasons.map(r=>esc(r)).join('；')} ${btn('wearIdentitySet','一键穿上推荐套装','','primary')}</p>`
        : '<p><small>先在上面选一枚 MBTI 徽章，这里会推荐它那一型的标志配件和手势；不选徽章也能直接挑着戴。</small></p>'}
      <h3>MBTI 标志配件</h3>
      <div class="row chips">${join(identity.ACCESSORIES,a=>
        btn('idAcc',a.mark+' '+a.name+' · '+a.type,a.id,editIdentity.accIds.includes(a.id)?'active':''))}</div>
      <h3>星座符号挂件</h3>
      <div class="row chips">${join(identity.ZODIAC_ITEMS,a=>
        btn('idAcc',a.mark+' '+a.name,a.id,editIdentity.accIds.includes(a.id)?'active':''))}</div>
      <h3>标志手势</h3>
      <div class="row chips">${join(identity.GESTURES,g=>
        btn('idGesture',g.name+' · '+g.type,g.id,editIdentity.gestureId===g.id?'active':''))}</div>
      <h2>成品配饰 <small>点一下戴上、再点摘下 · 同一位置只戴一件 · 和上面的装扮一起穿</small></h2>
      ${join(renderedDress.GROUPS,g=>`<h3>${g.name}</h3>
      <div class="rd-grid">${join(g.items,i=>`<button class="rd-item ${editRendered.itemIds.includes(i.id)?'active':''}" data-do="rdItem" data-value="${i.id}" aria-pressed="${editRendered.itemIds.includes(i.id)}">
        <img src="${renderedDress.webThumb(i)}" alt="${i.name}" loading="lazy" decoding="async"><span>${i.name}</span></button>`)}</div>`)}
      <h2>全部配饰 <small>共 ${wall.total} 件 · 按佩戴位置分组 · 全在这面墙上，慢慢翻</small></h2>
      <div class="dress-wall">${join(wall.groups,g=>`<h3>${g.name} · ${g.items.length} 件</h3>
      <div class="wall-grid">${join(g.items,i=> i.category==='rendered'
        ? `<div class="wall-item"><img src="${renderedDress.webThumb(i)}" alt="${i.name}" loading="lazy" decoding="async"><span>${i.name}</span></div>`
        : `<div class="wall-item mark"><b>${i.mark || ''}</b><span>${i.name}</span></div>`)}</div>`)}</div>
      <h2>套装 <small>一键穿好</small></h2>
      <div class="row chips">${join(presets,p=>btn('illPreset',p.name,p.value))}</div>
      <div class="between mark-heading"><h2>亲手给它做个记号</h2>${btn('clearImprint','清除印记')}</div>
      ${choices('印记','markId',imprint.MARKS)}
      ${choices('点缀','trimId',imprint.TRIMS)}
      ${choices('位置','positionId',imprint.POSITIONS)}
      <label for="firstNote"><b>写给它的一句话</b><small>小屋好友可见 · 最多 20 字</small></label>
      <input id="firstNote" type="text" maxlength="20" value="${esc(editIll.firstNote)}" placeholder="想对它说点什么？">
      ${btn('saveIllustrated',adoptNew?'领养新伙伴':account.illustrated?'保存修改':'领养并保存','','primary big')}
      ${link('home','先回小屋')}
    </section>`
}
function statePage() {
  const chip = word => btn('word',word,word)
  return `<h1>今天想认领哪一种状态？</h1>
    <div class="grid persona-grid">${join(personas,p=>`<button data-do="persona" data-value="${p.id}" style="background:${p.background}">
      ${portrait(account,p)}<strong>${p.name}</strong><small>${p.line}</small></button>`)}</div>
    <section class="lexicon"><h2>常用状态词</h2>${join(LEXICON_COMMON,chip)}</section>
    <section class="lexicon"><h2>全部状态词</h2>${join(lexiconGroups(),g=>`<h3>${g.group}</h3>${join(g.words,w=>chip(w.word))}`)}</section>
    <p>${link('quiz','拿不准？答几道题帮我选 ›')}</p>`
}
let quizAnswers=[]
function quizPage() {
  const q=quizQuestions[quizAnswers.length]
  if (!q) { quizAnswers=[]; return statePage() }
  return `<h1>答几道题帮我选</h1>
    <p><small>第 ${quizAnswers.length+1} / ${quizQuestions.length} 题 · 不想答可以跳过，直接选状态</small></p>
    <section><h2>${esc(q.title)}</h2>
    <div class="grid">${join(q.options,(o,i)=>btn('quizAnswer',o.label,String(i),'big'))}</div></section>
    ${link('state','不答了，直接选状态')}`
}
function controls(id='') {
  return `<div class="row">${btn('png','下载 PNG',id)}${btn('share','分享图片',id)}${btn('sharePreview','分享预览',id)}</div>`
}
function openSharePreview(id) {
  const item=id ? account.records.find(r=>r.id===id) : draft
  if (!item) return
  const word=mainState(item)
  const mark=imprint.resolveImprint(account.pet?.imprint)
  preview={
    ownerId:user.id, word, line:item.text===word?'':item.text,
    choices:store.getShareChoices(),
    fields:{ vertexKey:item.vertexKey || DailyAvatar.share.suggestedVertex(item.stateId,word),
      speciesId:item.illustrated?.libraryId || account.illustrated?.libraryId || 'spoon_rabbit',
      ...(mark && {imprintGlyph:mark.glyph, imprintPos:{x:mark.x,y:mark.y}}),
      statusText:word, date:item.date,
      petName:item.illustrated?.cubName || species.get(item.illustrated?.libraryId).name,
      ownerName:user.nickname, tags:[], extraLine:null, mbti:store.getMbti()?.label || null }
  }
  window.scrollTo(0,0)
}
function previewFields() {
  const {fields,word,line}=preview
  return {...fields,statusText:line ? word+'\n'+line : word}
}
function shareLink(row) {
  return `<div class="share-live"><a href="share.html?id=${encodeURIComponent(row.id)}" target="_blank" rel="noopener">查看单页 · ${esc(row.statusText)} · ${esc(row.date)}</a>
    ${btn('revokeShare','收起',row.id)}</div>`
}
function sharePreview() {
  const {fields,choices,id}=preview
  const attached=id && store.listInvites().find(i=>i.snapshotId===id)
  const row=id ? store.resolveSnapshot(id) : previewFields()
  const rowSp=species.get(row.speciesId)
  const image=row.closed ? '' : rowSp.webPath(DailyAvatar.share.vertex(row.vertexKey,row.speciesId).vertex)
  return `<div class="between"><h1>分享预览</h1>${btn('closePreview','返回')}</div>
    <div id="share-art">${shareCard(row)}</div>
    ${attached?inviteLink(attached):''}
    ${!row.closed?`<details class="friend-preview"><summary>好友或群卡预览 · 5:4</summary>
      <h2 id="friend-title">${esc(preview.word)}${attached || (!id && preview.invite)?' · 好友墙邀请':''}</h2>
      <div class="group-art"><div class="pose-wrap"><img id="friend-art" src="${image}" alt="${rowSp.name}">${shareOverlay(row)}</div></div><small>崽崽 Diary</small></details>`:''}
    <section class="share-options">
      ${row.closed ? '' : `<a class="btn" id="share-image" href="${image}" download="朋友圈配图.png">下载朋友圈方形配图</a>`}
      ${id ? (row.closed ? '' : shareLink(row)) : `
        <label><input type="checkbox" id="attach-invite" ${checked(preview.invite)}>附带好友邀请</label>
        ${invitationTerms()}
        <label>表情动作<select id="share-vertex">${join(rowSp.expressions,e=>
          `<option value="${e.id}" ${fields.vertexKey===e.id?'selected':''}>${e.name}</option>`)}</select></label>
        <label>补充短句（可选）<input id="share-line" type="text" value="${esc(preview.line)}"></label>
        <h2>兴趣标签 <small>只公开这次勾选的标签</small></h2>
        <div class="row">${join(choices.tags,t=>`<label><input type="checkbox" name="share-tag" value="${esc(t)}" ${checked(fields.tags.includes(t))}>${esc(t)}</label>`)}</div>
        ${choices.extraLines.length ? `<label>宠物带回的故事或小物<select id="share-extra">
          <option value="">不展示来历</option>${join(choices.extraLines,(line,i)=>`<option value="${i}" ${line===fields.extraLine?'selected':''}>${esc(line)}</option>`)}</select></label>` : ''}
      `}
      <p>这条链接只在这台浏览器里生成。谁拿到都能打开看，不用登录；24 小时后自动收起，你也能在「我的」里提前收。已经转发出去的图和截图，就收不回来了。</p>
      ${id ? '' : btn('confirmShare','确认公开这张卡','','primary big')}
    </section>
    ${account.pendingInvite ? link('relation/'+account.pendingInvite,id?'查看收到的邀请':'跳过分享，查看收到的邀请','big') : link('friends','去好友墙')}
    ${link('home',id?'回小屋':'跳过分享，回小屋','big')}`
}
function savedPreview() {
  if (!preview) openSharePreview(location.hash.split('/')[2])
  if (preview) return sharePreview()
  return `<div class="between"><h1>分享预览</h1>${link('library','回表情库')}</div>
    <p>这里还没有可以预览的分享卡，所以暂时是空的。</p>
    <p>分享预览要从一张已经做好的状态卡打开：先去表情库选一张卡，或者先记录今天的状态生成一张新卡，再从那里点开预览，就能在这里看到它准备分享出去的样子。</p>
    ${link('library','去表情库选一张卡','big')}${link('home','回小屋','big')}`
}
function result() {
  if (preview) return sharePreview()
  if (!draft) return statePage()
  draft.cardTags=store.getCardTags()
  draft.vertexKey ||= DailyAvatar.share.suggestedVertex(draft.stateId,mainState(draft))
  draft.visibility ||= user.privacy.visibility
  draft.friendIds ||= contacts.filter(c=>user.privacy.friendIds.includes(c.id)).map(c=>c.id)
  draft.text ||= getState(draft.stateId).texts[0]
  draft.illustrated=account.illustrated || null
  draft.mbti=store.getMbti()?.label || null
  return `<div class="between"><h1>今日状态卡</h1>${link('state','重选状态')}</div>
    <div class="preview">${cards.cardHtml(design,draft,store.getCardLang())}</div>
    <section>
      <label>表情动作<select id="expression-action">${join(species.get(account.illustrated?.libraryId).expressions,e=>
        `<option value="${e.id}" ${draft.vertexKey===e.id?'selected':''}>${e.name}</option>`)}</select></label>
      <label>本次受众<select id="audience">${join(Object.keys(ranges),v=>
        `<option value="${v}" ${draft.visibility===v?'selected':''}>${ranges[v]}</option>`)}</select></label>
      ${draft.visibility==='partial'?`<small>只给下方勾选的好友看。留空仅自己可见。</small>
        ${join(contacts,c=>`<label><input type="checkbox" name="audience-friend" value="${c.id}" ${checked(draft.friendIds.includes(c.id))}>${esc(c.nickname)}</label>`)}`:''}
      <p>同时设置小屋的可见范围，历史卡片保留原来的受众限制。</p>
      ${btn('copy','换文案')}
      ${btn('cardLang',store.getCardLang()==='en'?'卡面语言：English':'卡面语言：中文')}
    </section>
    ${btn('publish','保存表达，查看分享预览','','primary big')}
    ${link('home','先回小屋')}
    <p>加入我的表情并更新个人状态 · ${ranges[draft.visibility]}可见</p><small>${disclaimer}</small>`
}
function privacy() {
  const p=user.privacy
  return `<section><h2>可见范围</h2><div class="row">${join(Object.keys(ranges),v=>btn('visibility',ranges[v],v,p.visibility===v?'active':''))}</div>
    ${p.visibility==='partial'?`<p>勾选可查看的好友，未勾选时仅自己可见。</p>${join(contacts,c=>`<label><input type="checkbox" name="friend" value="${c.id}" ${checked(p.friendIds.includes(c.id))}>${esc(c.nickname)}</label>`)}`:''}
    <label><input type="checkbox" id="interact" ${checked(p.allowInteraction)}>允许朋友互动</label>
    <small>关闭后不再记录新的观看或互动。已有回响仍可查看。</small>
    ${link('friends','前往好友墙预览 →')}</section>`
}
function weekTop(records=account.records,week=weekDates()) {
  const counts=new Map()
  for (const {date,stateId} of records) {
    if (week.includes(date)) counts.set(stateId,(counts.get(stateId) || 0)+1)
  }
  let top=null
  for (const [stateId,count] of counts) {
    if (!top || count>top.count) top={stateId,count}
  }
  return top
}
function weekSummary(top) {
  return top ? `本周最常见状态：${getState(top.stateId).zh} · 共 ${top.count} 次` : '本周还没有状态记录'
}
function streakText() {
  const days=new Set(account.records.map(r=>r.date)).size
  return days ? `累计记录 ${days} 天` : '今天开始，记录第一个状态'
}
function responseLine(response) {
  const {fromName,kind,stateId,at}=response
  const state=stateId && getState(stateId)
  const sender=kind==='贴纸' && stateId && [...db.accounts,...data.samples].find(a=>a.user.id===response.fromId)
  return `<div class="response">${sender?`<span class="sticker-pose">${portrait(sender, {stateId: response.stateId})}</span>`:''}${state?`<b style="background:${state.background}">${state.symbol}</b>`:''}
    <span>${esc(fromName)} · ${esc(kind)}${state?' · '+state.zh:''}</span>
    <small>${at?stamp(at):'历史回应'}</small></div>`
}
function identityCard() {
  const cardTags=store.getCardTags()
  const filtered=tagQuery ? tags.searchTags(tagQuery) : tags.TAGS
  return `<section class="lexicon"><h2>我的身份名片</h2>
    ${latest ? cards.cardHtml(design,{...latest,cardTags,mbti:store.getMbti()?.label || null},store.getCardLang()) : ''}
    ${join(cardTags,t=>`<span class="tagchip">${t.label}${btn('untag','×',t.id)}</span>`)}
    ${account.illustrated ? `<p class="pet-line"><small>${esc(account.illustrated.cubName)} · 性格 ${esc(store.getPet().personality.word)}（照料史长出来的）</small>${mbtiChip(store.getMbti())}</p>` : ''}
    <h3>选标签</h3><input id="tagq" placeholder="搜索标签" value="${esc(tagQuery)}">${btn('tagsearch','搜索')}
    ${join(tags.CATEGORIES,c=>{
      const choices=filtered.filter(t=>t.category===c.id)
      return choices.length ? `<h3>${c.label}</h3>${join(choices,t=>btn('tag',t.label,t.id,cardTags.some(x=>x.id===t.id)?'active':''))}` : ''
    })}
  </section>`
}
// 宝物相册（B2 第三件）：它相处达标时留下的小物单独成册——每件带它
// 亲口的那句话。不标稀有度、不排序，进「我的」页与远行手账并列呈现；
// 打开时先补授一次（checkTreasures 幂等，照料落账点已授的不会重发）。
function treasureAlbum() {
  try { store.checkTreasures(day) } catch {}
  let items = []
  try { items = store.getTreasures() } catch { return '' }
  if (!items.length) return ''
  return `<section class="notebook" aria-label="宝物相册"><h2>它留给你的宝物</h2>
    ${join(items, e => `<article class="journal-entry treasure">
      <time>${esc(e.date)}</time><b>${esc(e.name)}</b>
      <p>${esc(e.text)}</p><p><small>它说：「${esc(e.line)}」</small></p></article>`)}
  </section>`
}
function notebook(collection) {
  // 宝物（kind='treasure'）不在手账里混排，单独进宝物相册（treasureAlbum）。
  const {seasons,other}=journey.notebook(collection.filter(e=>e.kind!=='treasure'))
  return `<section class="notebook" aria-label="宠物收藏"><h2>远行手账</h2>
    ${join(seasons,s=>`<h3>第${s.season===1?'一':'二'}季 · ${s.title}</h3>
      ${join(s.entries,e=>`<article class="journal-entry ${e.kind}">
        <time>${esc(e.date)}</time><b>${e.kind==='letter'?'<em>纪念</em>':'第 '+e.chapter+' 章 · '}${esc(e.name)}</b>
        <p>${esc(e.text)}</p></article>`)}`)}
    ${join(other,e=>`<p><b>${esc(e.name)}</b> · ${e.source==='gift'?esc(e.fromName)+' 送来':'宠物带回 · '+esc(e.date)}<br>${esc(e.text)}</p>`)}
    ${collection.length?'':'<small>在宠物小屋收下的小故事和小物件会放在这里。</small>'}
  </section>`
}
function me() {
  const shares=store.listSnapshots()
  const gifts=store.listGifts().filter(g=>g.direction==='received')
  const responses=data.responsesFor(account.records.map(r=>r.id))
  const {collection}=store.getPet()
  const history=store.getEchoHistory()
  const hasEcho=store.getEchoInbox().length || history.length
  // 按已打开的批次读取帮喂来历，不混入主人自己照料的成长计算。
  const feeds=history.flat().filter(g=>g.actions?.some(a=>a.kind==='helpfeed'))
  const week=weekDates()
  return `<h1>我的状态</h1><section class="profile row"><div>${portrait(account,latest)}</div><div>
    <h2>${latest?esc(mainState(latest)):'还没记录'}</h2>
    ${latest?esc(latest.text)+'<br><small>'+stamp(latest.createdAt)+' 更新</small>':''}
    <p>${streakText()}</p>${link('state','更新状态')}</div></section>
    ${myInvites()}
    ${(()=>{const receipts=store.listStatusPushReceipts()
      return receipts.length?`<section><h2>悄悄话回执</h2>${join(receipts.slice(0,8),r=>`<p>${esc(r.toName)} · ${stamp(r.at)} 推送 · ${r.seenAt?'已打开 · '+stamp(r.seenAt):'还没打开'}</p>`)}</section>`:''})()}
    ${shares.length?`<section><h2>公开中的状态卡</h2>${join(shares,shareLink)}<small>收起后，附带的邀请同时失效。已转发的图片和截图无法收回。</small></section>`:''}
    ${notebook(collection)}
    ${treasureAlbum()}
    ${feeds.length?`<section><details><summary>私密照料记录 · 朋友帮喂</summary>${join(feeds,g=>{
      const entry=g.actions.find(a=>a.kind==='helpfeed')
      const r=account.records.find(r=>r.id===g.expressionId)
      return `<p>${esc(r?.text || '宠物小屋')} · ${join(entry.actors,a=>`<span>${esc(a.name)} 帮喂 × ${a.count}　</span>`)}</p>`
    })}</details></section>`:''}
    ${hasEcho?link('echo','我的回响','big'):''}
    ${identityCard()}
    <section class="responses"><h2>谁回应了你</h2>${join(responses,responseLine) || '<small>收到的回应会出现在这里。</small>'}</section>
    ${gifts.length?`<section><h2>以往的沙箱订单</h2>${join(gifts,g=>g.status==='pending_claim'
      ? `<p>${esc(g.name)} ${btn('giftClaim','领取',g.giftId)}</p>`
      : `<small>${esc(g.name)} · ${giftStatus[g.status] || g.status}</small>`)}</section>`:''}
    ${privacy()}<section class="row">${link('settings','账号与设置','big')}</section><section><div class="between"><h2>最近一周</h2>${link('library','我的表情')}</div>
    <small>${weekSummary(weekTop(account.records,week))}</small>
    ${join(account.records.filter(r=>week.includes(r.date)),r=>`<div class="between"><span>${stamp(r.createdAt)} · ${esc(mainState(r))}</span>${removal('removeRecord',r.id,'同时删除对应表情，好友墙将显示剩余记录中最新的一条。')}</div>`)}
    </section>`
}
// 好友墙和直达小屋只消费通过关系、账号和单卡授权的字段。
function friendAccount(r) {
  return {user:{id:r.userId,nickname:r.nickname,privacy:{allowInteraction:r.interact}},
    recent:r.recent,petLife:r.petLife,imprint:r.imprint,firstNote:r.firstNote,
    bond:r.bond,since:r.since,coPet:r.coPet || null,pinned:store.getPinnedFriend()===r.userId,
    mbti:r.mbti || null, mbtiCommon:!!(r.mbti && store.getMbti()?.id === r.mbti.id),
    personality:r.personality || null,
    illustrated:r.illustrated, records:r.id?[r]:[]}
}
const quietNotes = { tired:'它有点累，先歇一会儿', goodnight:'它睡了，明天见', lieflat:'它在放空，先别打扰' }
function friendCard(a, room=false) {
  const u=a.user, r=DailyAvatar.echo.currentRecord(a.records[0]), ill=a.illustrated
  const name=ill?.cubName || '宠物'
  const canAct=!viewer && !a.sample && u.privacy.allowInteraction && data.persistent
  const observe=canAct && r ? ` data-expression="${esc(r.id)}"` : ''
  const acc=ill ? illustratedAvatar.wholePlan(ill).accessory : null
  const pose=`<span class="friend-pose" id="pose-${u.id}">${portrait(a,r,!room)}${ornament(acc)}</span>`
  const cottage=ill && !room && !a.sample && !viewer
  return `<div class="${room?'room-body':'row profile'}"${observe}>
      <div>${cottage?`<a href="#/friend/${u.id}" aria-label="进入${esc(name)}的小屋">${pose}</a>`:pose}</div>
      <div><h2>${esc(u.nickname)}${a.sample?' · 示例':''}${a.pinned?' · ★ 特别在意':''}</h2>
      ${ill?`<div class="pet-line"><small>${esc(name)} · ${esc(species.get(ill.libraryId).name)}${a.personality?' · 性格 '+esc(a.personality):''}</small>${mbtiChip(a.mbti,a.mbtiCommon)}</div>`:''}
      ${r?`<b>${esc(mainState(r))}</b> · ${esc(r.text)}<br><small>${stamp(r.createdAt)}</small>
      ${quietNotes[r.stateId]?`<span class="tagchip quiet-note">${quietNotes[r.stateId]}</span>`:''}`:''}
      ${cottage?`<a class="cottage-link" href="#/friend/${u.id}">${esc(name)}的小屋 ›</a>`:''}</div>
    </div>
    ${!room && a.recent ? `<div class="recent-strip"><small>近七日</small>
      ${join(recentStrip(a.recent),cell=>`<span title="${esc(cell.title)}" class="${cell.today?'today':''}">${esc(cell.label)}</span>`)}
    </div>` : ''}
    ${!room && a.bond ? `<div class="bond-line"><small>对等往来 ${a.bond.mutual} 次${a.bond.lastAt?' · 上次互动 '+stamp(a.bond.lastAt):''}${a.since?' · 相识于 '+esc(a.since):''}</small>
      ${!viewer && !a.sample ? btn('pinFriend',a.pinned?'取消特别在意':'设为特别在意',u.id) : ''}</div>` : ''}
    ${canAct && ill?`<div class="row chips pet-actions">${btn('petPat','拍一拍',u.id)}${btn('petTease','逗一逗',u.id)}${btn('petFeed','帮喂',u.id)}${btn('petGift','送东西',u.id)}</div>
      <div class="pet-gift" id="gift-${u.id}" hidden></div>
      <div class="pet-subtitle" id="caption-${u.id}" aria-live="polite"></div>`:''}`
}
function friendRoom() {
  const a=store.friendsFeed().map(friendAccount).find(a=>a.user.id===location.hash.split('/')[2])
  const back=link('friends','回好友墙')
  if (!a?.illustrated) return `<div class="between"><h1>好友的小屋</h1>${back}</div>
    <p>暂时看不到这间小屋。可能是这位好友还没有领养宠物、打开的链接里没有带上好友，或者对方暂时没有把小屋公开出来。</p>
    <p>可以回好友墙看看其他好友的小屋，或者回自己的小屋陪陪你的宠物。</p>
    ${link('friends','去好友墙看看','big')}${link('home','回小屋','big')}`
  const {brings,visitors7d}=a.petLife
  const r=DailyAvatar.echo.currentRecord(a.records[0])
  return `<div class="between"><h1>${esc(a.illustrated.cubName)}的小屋</h1>${back}</div>
    <section class="friend-room" style="${theme(illustratedAvatar.wholePlan(a.illustrated).color)}">
      ${friendCard(a,true)}
      ${a.firstNote?`<p class="first-note">主人留给它的话：${esc(a.firstNote)}</p>`:''}
    </section>
    ${account.illustrated?`<section class="together"><h2>两只一起</h2>
      <div class="row together-row">${portrait(account)}<span class="together-plus">＋</span>${portrait(a,r)}${a.coPet?`<span class="together-plus">＋</span><span class="pose-wrap"><img class="pose" src="${species.get(a.coPet.speciesId).webPath(species.get(a.coPet.speciesId).full)}" alt="${esc(a.coPet.name)}"></span>`:''}</div>
      <small>${esc(account.illustrated.cubName)}来串门，和${esc(a.illustrated.cubName)}同框。${a.coPet?`你们还一起养着${esc(a.coPet.name)}${a.coPet.stage?`（${esc(a.coPet.stage)}）`:''}，<a href="#/copet/${a.coPet.id}">去它的共养小屋 ›</a>`:''}</small></section>`:''}
    ${a.bond?`<section class="bond"><h2>你们的往来</h2>
      <p>你逗过它 ${a.bond.sent} 次，它回过你 ${a.bond.received} 次 · 对等往来 ${a.bond.mutual} 次${a.bond.lastAt?' · 上次互动 '+stamp(a.bond.lastAt):''}${a.since?' · 相识于 '+esc(a.since):''}</p>
      <small>单方面的热闹不算往来；两边都来过，才会往上长。</small></section>`:''}
    ${petLinkSection(a)}
    <section class="pet-life"><h2>它的最近</h2>
      ${join(brings,e=>`<div><time>${esc(e.date)}</time> · ${esc(e.name)}</div>`) || '<p>它还在路上，等它带回第一个故事。</p>'}
      ${visitors7d>0?`<small>这周有 ${visitors7d} 位朋友来过它的小屋</small>`:''}
    </section>
    ${!viewer?`<section class="msg-board"><h2>留言板</h2>
      ${join(store.listMessagesWith(a.user.id),m=>`<p class="msg"><small>${esc(m.fromName)} · ${stamp(m.at)}${m.replyToId?' · 回复':''}</small><br>${esc(m.text)}</p>`) || '<small class="empty">还没有留言，你先说一句。</small>'}
      <textarea id="msg-${a.user.id}" maxlength="60" rows="2" placeholder="留一句话（最多 60 字）" aria-label="给${esc(a.illustrated.cubName)}留言"></textarea>
      ${btn('postMessage','留一句话',a.user.id,'primary')}
    </section>`:''}
    <small>${viewNote}</small>`
}
// 串门广场：只露宠物不露主人。开关在广场页与设置页各一份，随时关、关了立刻不可见。
// 广场第一期最终口径：只展示——宠物动态流＋展示卡；访客动作只有点赞、公开评论、
// 投喂三件，没有私信、没有一对一通道，广场里也加不了好友（交朋友走定向邀请）。
function momentCard(p) {
  const sp = species.get(p.speciesId)
  return `<section class="friend-card moment" style="${theme(sp.colors[0])}">
    <div class="row profile"><div><span class="pose-wrap"><img class="pose" src="${sp.webPath(sp.full)}" alt="${esc(sp.name)}"></span></div>
    <div><h2>${esc(p.petName)}</h2><small>${esc(p.speciesName)} · ${esc(p.kindName)} · ${esc(p.date)}</small>
    <p>${esc(p.text)}</p>
    ${p.gifts.length ? `<small>收到投喂：${p.gifts.map(esc).join('、')}</small><br>` : ''}
    <div class="row chips">${btn('momentLike', (p.liked ? '❤️ 已赞' : '🤍 点赞') + ' ' + p.likeCount, p.id)}</div>
    ${join(p.comments, c => `<p class="msg"><small>${esc(c.fromPetName)}（${esc(species.get(c.fromSpeciesId).name)}）</small><br>${esc(c.text)}</p>`)}
    ${p.commentsOpen ? `<label>以你宠物的名义评论<input id="mnote-${p.id}" maxlength="60" placeholder="公开评论，最多 60 字" aria-label="评论${esc(p.petName)}的动态"></label>
    ${btn('momentComment', '评论', p.id)}` : '<small>这条动态关了评论。</small>'}
    <label>投喂它一件小礼物<select id="mgift-${p.id}">${join(pet.ALL_BRING_ITEMS, i => `<option value="${i.id}">${esc(i.name)}</option>`)}</select></label>
    ${btn('momentGift', '投喂', p.id)}
    </div></div></section>`
}
function myMomentCard(p) {
  return `<article class="moment-mine"><p>${esc(p.text)}</p>
    <small>${esc(p.kindName)} · ${esc(p.date)} · ${p.likeCount} 个赞 · ${p.comments.length} 条评论</small>
    ${join(p.comments, c => `<p class="msg"><small>${esc(c.fromPetName)}</small> ${esc(c.text)} ${btn('momentDelComment', '删除', p.id + '/' + c.id)}</p>`)}
    <div class="row chips">${btn('momentToggleComments', p.commentsOpen ? '关闭评论' : '打开评论', p.id)}</div></article>`
}
function plazaPage() {
  const open = store.getVisitOpen()
  const live = !viewer && data.persistent
  const entries = live ? store.listPlaza() : []
  const feed = live ? store.listFeed() : []
  const mine = live ? store.listMyMoments() : []
  return `<div class="between"><h1>串门广场</h1>${link('home','返回小屋')}</div>
    <p><small>广场上只有宠物，没有人。你看到的是宠物的样子、名字、性格、今日状态和它们发的动态，看不到它们的主人是谁；你出现时，也只以你宠物的名义。广场只做展示：能点赞、能公开评论、能投喂，没有私信，也加不了好友——想交朋友，走定向邀请那条路。</small></p>
    <section class="visit-toggle"><h2>我家宠物的串门开关</h2>
    ${open ? `<p>已开启：别人能在广场看到 ${esc(account.illustrated?.cubName || '你的宠物')}，它发的动态也会出现在广场上；互动会以对方宠物的名义出现在你的回响里。</p>${btn('visitClose','关闭串门','','danger')}`
    : `<p>现在是关着的，广场上看不到你家宠物，它也发不了动态。开启后只露宠物的形象、名字、物种、性格词与今日状态，不露你的任何信息；随时关闭，关了立刻看不见。</p>${account.illustrated ? btn('visitOpen','开启串门','','primary big') : '<p>先领养一只宠物，再开启串门。</p>'}`}
    </section>
    ${live && account.illustrated && open ? `<section class="moment-compose"><h2>让 ${esc(account.illustrated.cubName)} 发一条动态</h2>
    <p><small>它写、你发：内容由它今天的状态、照料和带回物自己拼好（宠物写），你只选类型、可以改字、点发送（主人发）。没有你的素材时它写它自己的一天，来源会如实标出来。</small></p>
    <div class="row chips">${join(visiting.POST_KINDS, k => btn('momentKind', k.name, k.id, momentSel.kind === k.id ? 'primary' : ''))}</div>
    ${momentSel.draft ? `<article class="moment-draft"><label>它写的草稿（可以改，改完仍以它的名义发）<textarea id="moment-text" rows="3" maxlength="140">${esc(momentSel.draft.text)}</textarea></label>
    ${momentSel.draft.sources?.length ? `<p><small>这条来自：${momentSel.draft.sources.map(s => esc(s.label)).join('；')}</small></p>` : ''}
    <div class="row chips">${btn('momentPublish', '就发这条', '', 'primary')}</div></article>` : ''}
    ${mine.length ? `<h3>它发过的动态</h3>${join(mine, myMomentCard)}` : ''}
    </section>` : ''}
    <h2>宠物动态</h2>
    ${feed.length ? join(feed, momentCard) : '<p class="empty">还没有动态。等广场上的宠物们发出第一条。</p>'}
    <h2>在广场上的宠物们</h2>
    ${entries.length ? join(entries, e => { const sp = species.get(e.speciesId)
      return `<section class="friend-card" style="${theme(sp.colors[0])}">
        <div class="row profile"><div><span class="pose-wrap"><img class="pose" src="${sp.webPath(sp.full)}" alt="${esc(sp.name)}"></span></div>
        <div><h2>${esc(e.petName)}</h2><small>${esc(e.speciesName)}${e.stage?` · ${esc(e.stage)}`:''} · 性格 ${esc(e.personality)}</small>${mbtiChip(e.mbti)}
        ${e.todayState ? `<br><b>${esc(e.todayState.word)}</b> · ${esc(e.todayState.text)}` : ''}
        <br><small>它不一样的地方：${esc(e.quirk)}</small>
        ${e.latestBring ? `<br><small>最近带回：${esc(e.latestBring.name)}${e.latestBring.date ? ' · ' + esc(e.latestBring.date) : ''}</small>` : ''}
        ${e.dress.length ? `<br><small>今天穿了：${e.dress.map(esc).join('、')}</small>` : ''}
        <div class="row chips">${btn('petLike', (e.liked ? '❤️ 已赞' : '🤍 点赞') + ' ' + e.likeCount, e.handle)}</div>
        <label>投喂它一件小礼物<select id="pgift-${e.handle}">${join(pet.ALL_BRING_ITEMS, i => `<option value="${i.id}">${esc(i.name)}</option>`)}</select></label>
        ${btn('plazaGift', '投喂', e.handle)}
        <br><a class="cottage-link" href="#/visit/${e.handle}">去看看 ${esc(e.petName)} ›</a></div></div></section>` })
    : '<p>广场还很安静。等更多人开启串门，这里就热闹了。</p>'}`
}
function visitRoom() {
  const handle = location.hash.split('/')[2]
  const back = link('plaza','回串门广场')
  const entry = data.persistent && !viewer ? store.listPlaza().find(e => e.handle === handle) : null
  if (!entry) return back + '<p>这只宠物暂时不在串门广场上（可能已经关闭串门）。</p>'
  const sp = species.get(entry.speciesId)
  const remaining = store.getVisitRemaining(handle)
  return `<div class="between"><h1>${esc(entry.petName)}的小屋</h1>${back}</div>
    <section class="pet-home" style="${theme(sp.colors[0])}">
      <div class="between"><div><small>串门中 · ${esc(entry.speciesName)}</small><h2>${esc(entry.petName)}</h2></div></div>
      <div class="pet-stage-static"><img class="pose" src="${sp.webPath(sp.idle.gif)}" alt="${esc(entry.speciesName)}待机"></div>
      <div class="between"><b>${entry.stage?`${esc(entry.stage)} · `:''}性格 ${esc(entry.personality)}</b>${mbtiChip(entry.mbti)}<small>今天你还能投喂 ${remaining} 次</small></div>
      ${entry.todayState ? `<p>它今天的状态：<b>${esc(entry.todayState.word)}</b> · ${esc(entry.todayState.text)}</p>` : '<p>它今天还没说什么，安安静静待着。</p>'}
      <p><small>它不一样的地方：${esc(entry.quirk)}</small>
      ${entry.latestBring ? `<br><small>最近带回：${esc(entry.latestBring.name)}${entry.latestBring.date ? ' · ' + esc(entry.latestBring.date) : ''}</small>` : ''}
      ${entry.dress.length ? `<br><small>今天穿了：${entry.dress.map(esc).join('、')}</small>` : ''}</p>
      <label>投喂它一件小礼物<select id="visit-gift-item">${join(pet.ALL_BRING_ITEMS,i=>`<option value="${i.id}">${esc(i.name)}</option>`)}</select></label>
      ${btn('visitGift','投喂',handle)}
      <div class="pet-subtitle" id="visit-caption" aria-live="polite"></div>
    </section>
    <h2>${esc(entry.petName)}的动态</h2>
    ${join(store.listPetMoments(handle), momentCard) || '<p class="empty">它还没有发过动态。</p>'}
    <small>小屋里也只有展示、点赞、公开评论和投喂：没有私信，评论全员可见。</small>`
}
const viewNote='观看只留下「有朋友来过」。可见范围很小时，朋友仍可能猜到是谁。逗一逗、帮喂和送东西会留下你的应用内称呼。'
// 好友宠物互联：只在好友的小屋里出现（不新增一级入口，广场不开放）。
// 两只宠物互聊、结伴出游，共用一份共同记忆；聊的全是宠物层面的事，
// 不带任何主人的信息——你看到的只有两只宠物和它们记得的彼此。
function petLinkSection(a) {
  if (viewer || !data.persistent || !account.illustrated) return ''
  let view
  try { view = store.getPetLink(a.user.id) } catch { return '' }
  const m = view.memory
  const mine = esc(view.myPetName), theirs = esc(view.friendPetName)
  return `<section class="petlink"><h2>${mine}和${theirs}的悄悄话</h2>
    <p><small>好友的宠物之间才能互聊、结伴出去玩；它们有一本共用的小本本，记着聊过的话题、一起做过的事和彼此的喜好——下次见面，它们会自己聊起上次的事。</small></p>
    <div class="row chips">${btn('petlinkChat','让它们聊聊',a.user.id,'primary')}${btn('petlinkOuting','约它结伴出游',a.user.id)}</div>
    ${m.counts.chats || m.counts.outings ? `<p><small>已经聊过 ${m.counts.chats} 次、结伴出游 ${m.counts.outings} 次${m.since?' · 从 '+esc(m.since)+' 记起':''}</small></p>
    ${m.friendLikes.length?`<p><small>${mine}记得${theirs}喜欢：${m.friendLikes.map(l=>esc(l.label)).join('、')}</small></p>`:''}
    ${m.myLikes.length?`<p><small>${theirs}记得${mine}喜欢：${m.myLikes.map(l=>esc(l.label)).join('、')}</small></p>`:''}
    ${join(view.outings.slice(0,3),o=>`<article class="petlink-outing"><small>${esc(o.date)} · 结伴出游 · ${esc(o.sceneName)}</small><p>${esc(o.summary)}</p>
      <p class="msg"><b>${esc(o.aName)}</b>：${esc(o.aSay)}</p><p class="msg"><b>${esc(o.bName)}</b>：${esc(o.bSay)}</p></article>`)}
    ${join(view.chats.slice(0,2),c=>`<article class="petlink-chat"><small>${esc(c.date)} · ${esc(c.topicLabel)}</small>
      ${join(c.turns,t=>`<p class="msg"><b>${esc(t.petName)}</b>：${esc(t.text)}</p>`)}</article>`)}`
    : '<p><small>它俩还没说过话。让它们聊一次，或者约着出去玩一趟，小本本就从今天开始记。</small></p>'}
  </section>`
}
// 双人共养区：收到的邀请当场可接受/拒绝，我发出的可撤回；已共养的进各自小屋；
// 还没共养的好友可直接选物种、起名发起邀请。
function coPetSection() {
  if (viewer || !data.persistent) return ''
  const mine = store.listCoPets()
  const box = store.listCoPetInvites()
  const busy = new Set(mine.filter(c=>c.active).map(c=>c.partnerId))
  const pendingOut = new Set(box.outgoing.map(i=>i.toId))
  const pendingIn = new Set(box.incoming.map(i=>i.fromId))
  const candidates = contacts.filter(c=>!busy.has(c.id) && !pendingOut.has(c.id) && !pendingIn.has(c.id))
  return `<section class="copets"><h2>双人共养</h2>
    <small>和好友一起养一只宠物：两个人都能照顾它，它记住你们俩。</small>
    ${join(box.incoming,i=>`<article class="copet-invite"><p><b>${esc(i.fromName)}</b> 邀你一起养一只${esc(i.speciesName)}，名字叫「${esc(i.petName)}」</p>
      <div class="row chips">${btn('copetAccept','接受共养',i.id,'primary')}${btn('copetReject','先不了',i.id)}</div></article>`)}
    ${join(box.outgoing,i=>`<p>已邀 ${esc(i.toName)} 共养「${esc(i.petName)}」，等 TA 回应 ${btn('copetRevoke','撤回',i.id)}</p>`)}
    ${join(mine,c=>{ const sp=species.get(c.speciesId)
      return `<div class="row profile copet-row"><div><span class="pose-wrap"><img class="pose" src="${sp.webPath(sp.full)}" alt="${esc(sp.name)}"></span></div>
      <div><h3>${esc(c.name)}</h3><small>${c.active?`和 ${esc(c.ownerNames[c.partnerId] || '好友')} 一起养 · ${esc(c.lifeStage?.phaseName || c.stage?.name || '')} · 已照顾 ${c.points} 次${c.togetherDays?` · 一起养的第 ${c.togetherDays} 天`:''}`:`已解绑 · 现在归 ${esc(c.ownerNames[c.soloOwnerId] || '')} 单独照顾`}</small><br>
      <a class="cottage-link" href="#/copet/${c.id}">${esc(c.name)}的共养小屋 ›</a></div></div>` })}
    ${join(candidates,c=>`<div class="copet-form"><p>邀 <b>${esc(c.nickname)}</b> 共养：</p>
      <select id="copet-species-${c.id}" aria-label="选一只宠物">${join(species.ORDER,id=>`<option value="${id}">${esc(species.get(id).name)}</option>`)}</select>
      <input id="copet-name-${c.id}" maxlength="12" placeholder="给它起个名字" aria-label="共养宠物名字">
      ${btn('copetInvite','发出共养邀请',c.id,'primary')}</div>`)}
  </section>`
}
function coPetRoom() {
  const id = location.hash.split('/')[2]
  const back = link('friends','回好友墙')
  let view
  try { view = store.getCoPet(id) } catch { return back + '<p>这只共养宠物不在你的小屋里。</p>' }
  const sp = species.get(view.speciesId)
  const color = sp.colors[0]
  const partnerName = view.partnerId ? view.ownerNames[view.partnerId] : ''
  const history = view.history.slice(-12).reverse()
  return `<div class="between"><h1>${esc(view.name)}的共养小屋</h1>${back}</div>
    <section class="pet-home" style="${theme(color)}">
      <div class="between"><div><small>双人共养 · ${esc(view.speciesName)}</small><h2>${esc(view.name)}</h2></div></div>
      <div class="pet-stage-static"><img class="pose" src="${sp.webPath(sp.idle.gif)}" alt="${esc(view.speciesName)}待机"></div>
      ${copetAnchorHtml(view)}
      ${copetWishHtml(view)}
      ${copetGranaryHtml(view)}
      ${copetDailyTaskHtml(view)}
      ${copetTodayHtml(view)}
      ${lifeStageHtml(view.lifeStage, view.personality.word)}
      <div class="between"><small>一共被照顾 ${view.points} 次 · ${view.days} 天</small></div>
      ${view.active?`<p>${view.owners.map(o=>`${esc(view.ownerNames[o])}照顾了 ${view.byPerson[o].count} 次`).join(' · ')}</p>
      <div class="row chips pet-actions">${join(pet.CARE_ACTIONS,a=>btn('copetCare',a.mark+' '+a.name,view.id+'/'+a.id))}</div>
      <div class="pet-subtitle" id="copet-caption" aria-live="polite"></div>`
      :`<p>已解绑，现在由${esc(view.ownerNames[view.soloOwnerId] || '')}单独照顾。之前的照料史都还留着。</p>`}
    </section>
    ${view.collection.length?`<section><h2>共同收藏</h2>${join(view.collection,e=>`<p><time>${esc(e.date)}</time> · <b>${esc(e.name)}</b><br><small>${esc(e.text)}</small></p>`)}</section>`:''}
    <section><h2>照料记录 · 谁做的都写着</h2>
      ${join(history,e=>`<p><time>${esc(e.date)}</time> · ${esc(view.ownerNames[e.byId] || e.byName)} · ${esc(pet.getCareAction(e.actionId).name)}</p>`) || '<p class="empty">还没有人照顾过它。</p>'}
    </section>
    ${view.active?`<section><h2>解除共养</h2>
      <p><small>解绑后，${esc(view.name)}归先发起邀请的一方（${esc(view.ownerNames[view.initiatorId] || '')}）单独所有；照料史保留、标注来源，不清零。</small></p>
      ${btn('copetUnbind','解除共养',view.id,'danger')}</section>`:''}
    <small>${esc(partnerName)}在 TA 的回响里能看到你照顾${esc(view.name)}的记录，你也一样。</small>`
}
function friends() {
  track('friend_wall_view')
  const mine=store.getCardTags().map(t=>t.id)
  const byRecord=data.responsesByRecord()
  const id=viewer || user.id
  const people=viewer ? (data.visible(account,id)?[account]:[]) : store.friendsFeed().map(friendAccount)
    .sort((x,y)=>(y.pinned?1:0)-(x.pinned?1:0))
  // 场景一回执：朋友打开悄悄话页即视为已读，静默记下，不弹窗不红点。
  const pushes=!viewer ? store.listStatusPushes() : []
  for (const p of pushes) if (!p.seenAt) { try { Object.assign(p, store.markStatusPushSeen(p.id)) } catch {} }
  const comfort=!viewer ? store.listComfortRequests() : {incoming:[],outgoing:[]}
  return `<h1>好友状态墙</h1>
    <small>本机演示 · 仅显示双方同意的应用内好友</small>
    ${pushes.length?`<section class="pushes"><h2>悄悄话 · 只推给你的状态</h2>
      ${join(pushes,p=>`<article class="push-card"><small>${esc(p.fromName)} · ${esc(p.snapshot.date)} · 只推给你</small>
        <p><b>${esc(p.snapshot.word || p.snapshot.stateId)}</b> · ${esc(p.snapshot.text)}</p>
        <small>${esc(p.snapshot.petName)}替主人捎来的 · 已回执给${esc(p.fromName)}</small></article>`)}
    </section>`:''}
    ${comfort.incoming.filter(r=>r.status==='waiting').length?`<section class="comfort"><h2>陪伴邀请</h2>
      ${join(comfort.incoming.filter(r=>r.status==='waiting'),r=>`<article class="comfort-card">
        <p>${esc(r.petName)}替${esc(r.fromName)}来喊你：它今天想有个人陪陪。</p>
        <div class="row chips">${join(pet.COMPANION_ACTIONS,a=>btn('comfortRespond',a.name,r.id+'/'+a.id))}</div></article>`)}
    </section>`:''}
    ${comfort.outgoing.length?`<section class="comfort-out"><h2>我发出的陪伴邀请</h2>
      ${join(comfort.outgoing,r=>`<p>${esc(r.toName)} · ${r.status==='responded'
        ? '已回应：'+esc(r.response.actionName)+'——'+esc(r.response.line)
        : '还在等回应'}</p>`)}</section>`:''}
    ${coPetSection()}
    ${!contacts.length?`<section class="welcome">${portrait(account)}<h2>安静的小屋</h2>
      ${link('home','回小屋陪它')}${account.illustrated?link('bring','看看它带回了什么'):''}</section>`:''}
    <div class="row">${link('face','面对面邀请')}${link('plaza','串门广场')}${link('settings','展示与互动设置')}</div>
    ${pendingLink()}
    ${contacts.length?`<section><h2>好友管理</h2>${join(contacts,c=>`<details><summary>${esc(c.nickname)}</summary>
      <p>移除后双方无法再查看或互动。</p>${btn('removeFriend','确认移除好友',c.id,'danger')}</details>`)}
      <label><input type="checkbox" id="preview" ${checked(viewer)}>以好友视角预览我的表达</label></section>`:''}
    ${people.length?`<small>${viewNote}</small>`:''}
    ${viewer?`<select id="viewer" aria-label="选择好友视角">${join(contacts,c=>`<option value="${c.id}" ${viewer===c.id?'selected':''}>${esc(c.nickname)}</option>`)}</select>
      <p>${data.visible(account,id)?'对方能看到你的状态':'对方看不到你的状态'} · 预览时无法互动</p>`:''}
    ${join(people,a=>{
      const u=a.user, r=DailyAvatar.echo.currentRecord(a.records[0])
      const ids=r ? r.cardTags || u.cardTags || [] : []
      const common=tags.commonTags(mine,ids)
      const responses=byRecord.get(r?.id) || []
      return `<section class="friend-card" style="${theme(illustratedAvatar.wholePlan(a.illustrated).color)}">
        ${friendCard(a)}
        <div>${join(tags.resolveCardTags(ids),t=>common.includes(t)
          ? `<span class="tagchip common"><small>共同</small> ${t.label}</span>`
          : `<span class="tagchip">${t.label}</span>`)}</div>
        ${r && u.privacy.allowInteraction && !viewer?`<div class="row reactions">${join(data.kinds,kind=>
          btn('react',kind==='贴纸'?'贴纸回应':kind,r.id+'-'+kind))}</div>
          ${responses.length?'最新回应'+responseLine(responses[0]):''}`:''}
      </section>`
    })}
    ${myInvites()}`
}

function chooseGift(id) {
  const panel=$('#gift-'+id)
  panel.hidden=!panel.hidden
  if (panel.hidden) return
  const items=store.getPet().collection
  panel.innerHTML=items.length?`<label>从我的收藏里选一件
    <select id="item-${id}">${join(items,e=>`<option value="${esc(e.id)}">${esc(e.name)}</option>`)}</select></label>
    ${btn('givePet','送给它',id)}`:`<p>先在小屋收下宠物带回的故事或小物件。</p>${link('home','回小屋')}`
}
function interact(id, kind) {
  const target=store.friendsFeed().map(friendAccount).find(a=>a.user.id===id)
  if (viewer || !target?.illustrated || !data.persistent ||
      !target.user.privacy.allowInteraction || store.getUser().id!==user.id) return
  if (kind==='choose') return chooseGift(id)
  const pose=$('#pose-'+id), caption=$('#caption-'+id)
  const gift=kind==='gift'
  const options={ expressionId:DailyAvatar.echo.currentRecord(target.records[0])?.id || null }
  const playOpts=target.illustrated?.libraryId
  if (gift) {
    if ($('#gift-'+id).hidden) return
    options.itemId=$('#item-'+id).value
  } else DailyAvatar.echoUI.play(pose,kind,playOpts)
  try {
    const result=store.recordPetInteract(id,kind,options)
    track('echo_sent',{kind, target_user_id:id, expression_id:options.expressionId}) // 数据回流: 回响率数据源 (METRICS2 M2-13)
    if (gift) {
      $('#gift-'+id).hidden=true
      DailyAvatar.echoUI.play(pose,kind,playOpts)
    }
    caption.textContent=result.reaction+(kind==='helpfeed'?' 帮喂已留痕。':'')
  } catch (error) {
    if (/关闭了互动|无权|表达已变更/.test(error.message)) render()
    else caption.textContent=gift?'这次没能送出，收藏没有变化。':'这次互动未保存。'
  }
}
function library() {
  if (preview) return sharePreview()
  track('library_view')
  const collections=store.listCollections()
  const colFilter=libCollection ? collections.find(c=>c.id===libCollection) : null
  const list=store.searchExpressions(libQuery)
    .filter(e=>!favorites || e.favorite)
    .filter(e=>!colFilter || colFilter.exprIds.includes(e.id))
  const sp=species.get(account.illustrated?.libraryId)
  const personal=store.listExpressions()
  const mr=store.monthlyReview((latest?.date || new Date().toISOString().slice(0,10)).slice(0,7))
  return `<div class="between"><h1>我的表情</h1>${btn('filter',favorites?'★ 已收藏':'☆ 只看收藏','',favorites?'active':'')}</div>
    ${link('stickers',sp.name+' · 聊天表情专辑','big')}
    <section><h2>搜索与合集</h2>
      <input id="libq" placeholder="搜文字、状态或日期" value="${esc(libQuery)}">${btn('libsearch','搜索')}
      ${libQuery?btn('libclear','清除搜索'):''}
      <div class="row chips">${btn('libcol','全部','',!libCollection?'active':'')}${join(collections,c=>btn('libcol',c.name+'（'+c.exprIds.length+'）',c.id,libCollection===c.id?'active':''))}</div>
      <input id="newcol" placeholder="新合集名（最多 12 字）" maxlength="12">${btn('colcreate','新建合集')}
    </section>
    ${personal.length?`<section class="personal-lib"><h2>我的专属表情</h2>
      <p><small>每次发布状态，都会按你家${esc(sp.name)}的样子沉淀一张，只属于你的表情。</small></p>
      <div class="row">${join(personal.slice(0,6),e=>`<img class="pose small" src="${sp.webPath(illustratedAvatar.wholePlan(account.illustrated,e.stateId).file)}" alt="${esc(e.stateId || '')}">`)}</div>
    </section>`:''}
    <section>${weekSummary(weekTop())}</section>
    <section><h2>本月回顾</h2><p>${mr.month} · 记录 ${mr.recordDays} 天 · 沉淀表情 ${mr.expressionCount} 张${mr.topStateId?` · 最常见状态 ${getState(mr.topStateId).zh}（${mr.topStateCount} 次）`:''}</p>
      ${link('review','年度回顾完整版 →','big')}</section>
    ${list.length?join(list,e=>{
      const r=account.records.find(r=>r.id===e.recordId)
      return `<section><div class="preview">${cards.cardHtml(r.design || design,{...r,text:e.text},store.getCardLang())}</div>
        <div class="row">${btn('favorite',e.favorite?'★ 取消收藏':'☆ 收藏',e.id)}${removal('delete',e.id,'从表情库删除，个人状态记录将保留。')}</div>
        <details><summary>编辑文字</summary><input id="etext-${e.id}" value="${esc(e.text)}" maxlength="30">${btn('etextsave','保存文字',e.id)}</details>
        ${collections.length?`<div class="row">${join(collections,c=>btn('coltoggle',(c.exprIds.includes(e.id)?'✓ ':'＋ ')+c.name,c.id+'|'+e.id))}</div>`:''}
        ${controls(r.id)}</section>`
    }):`<section><p class="empty">${libQuery||colFilter?'没有符合条件的表情。':favorites?'还没有收藏':'保存状态后，表情会出现在这里。'}</p>${link('state','去选状态','big')}</section>`}`
}
function owned(product) {
  const {isOwned} = DailyAvatar.shop
  return isOwned(product,user.unlockedIds)
}
function shop() {
  const gifts=store.listGifts().filter(g=>g.direction==='sent')
  const orders=store.listOrders()
  products.forEach(p=>track('pack_exposure',{product_id:p.id,price_tier:String(p.price)}))
  return `<div class="between"><h1>商店与订单</h1>${link('avatar','编辑角色')}</div>
    ${link('orders','我的订单 · 已解锁权益 · 退款与客服 →','big')}
    <strong>沙箱模拟支付，非真实支付</strong>
    ${join(products,p=>{
      const pendingOrder=orders.find(o=>o.productId===p.id && o.paymentStatus==='pending')
      return `<section><div class="between"><h2>${p.name}</h2><b>¥${p.price}</b></div>
        <p>${p.benefit}</p>
        ${owned(p)?'✓ 已解锁':pendingOrder?btn('pay','沙箱模拟支付，非真实支付',pendingOrder.orderNo,'primary'):btn('buy','创建订单',p.id)}</section>`
    })}
    ${gifts.length?`<section><h2>以往送出的沙箱订单</h2>${join(gifts,g=>`<p>${esc(g.name)} · ${giftStatus[g.status] || g.status}</p>`)}</section>`:''}
    <section><h2>购买须知</h2>
      ${join(DailyAvatar.shop.rules,rule=>`<p>${esc(rule)}</p>`)}</section>
    <h2 id="orders">订单记录</h2>
    ${join(orders,o=>`<section><small>${o.orderNo} · ${stamp(o.createdAt)}</small><h2>${o.name}${o.gift?'（赠礼）':''}　¥${o.price}</h2>
      <p>${o.paymentStatus==='paid'?'已支付':'待支付'} · ${o.refundStatus==='none'?'未退款':esc(o.refundStatus)}</p>
      ${o.paymentStatus==='pending'&&(()=>{const prod=products.find(p=>p.id===o.productId);return !prod||!owned(prod)})()?btn('pay','沙箱模拟支付，非真实支付',o.orderNo,'primary big'):''}</section>`) || '<p class="empty">暂无订单</p>'}
    <p>退款说明　沙箱不扣款，无需退款。订单与权益仅保存在本机，注销后清除。</p>`
}
function removal(action, id, message, label='删除') {
  return `<details><summary class="danger">${label}</summary><p>${esc(message)}</p>${btn(action,'确认删除',id,'danger')}</details>`
}
function settings() {
  return `<h1>设置与隐私</h1>${privacy()}
    <section><h2>串门</h2><p>开启后，别人能在串门广场看到你的宠物（只露宠物的形象、名字、物种、性格词与今日状态，不露你的任何信息），可以投喂小礼物、给它的动态点赞和公开评论（都以宠物身份进行，没有私信）。默认关，随时关闭，关了立刻看不见。</p>
    <label><input type="checkbox" id="visit-open" ${checked(store.getVisitOpen())}>允许串门</label>
    ${link('plaza','去串门广场 →')}</section>
    <section><h2>账号数据</h2><p><b>数据在你手里，换设备不丢。</b>宠物、照料史、收藏和买过的装扮都存在你手里：导出成一个文件带走，换手机、换设备时导回来，一样都不会少。</p>
    ${btn('export','导出备份文件 (JSON)','','big') }
    ${btn('importFile','导入备份文件恢复','','big')}
    <small>导入会在本机新建一个恢复账号并切过去，原账号不受影响。本机演示账号可自由切换，请勿填写敏感信息。</small>
    ${removal('erase',user.id,'将清除「'+user.nickname+'」的本机数据，无法撤销。','删除我的数据 / 注销')}</section>
    <section><h2>举报与反馈</h2><form>
      <select name="type" aria-label="类型"><option>反馈</option><option>举报</option></select>
      <textarea required name="message" maxlength="500" placeholder="描述问题或举报对象" aria-label="问题描述"></textarea>
      <small>仅保存在本机，不会发送给工作人员。已保存 ${account.feedback?.length || 0} 条。</small>
      <button class="big">保存反馈</button></form></section>
    ${link('legal','用户协议、隐私政策与娱乐声明 →','big')}`
}
function legal() {
  return `<h1>协议与声明</h1><section><h2>用户协议</h2>
    <p>本 Web 应用供个人创建角色、记录状态、生成和分享表情。使用时请遵守所在地法律，尊重他人的隐私与知识产权。请勿冒用他人身份或发布侵权、骚扰、误导及其他违法内容。</p>
    <p>你保留自己输入内容的权利，并允许应用在本机为展示、保存和导出处理该内容。请仅分享有权使用的内容。发现问题可在设置中记录举报或反馈，本地演示没有后台审核。</p>
    <p>所有商品、权益和订单仅供模拟体验，不产生真实交易。停止使用前可以导出记录并注销账号。</p>
    <p>未成年人条款：未满 14 周岁应在监护人同意下使用；未成年人付费需监护人知情；未成年人付费可经下方联系方式申请退款。</p>
    <p>运营者：【待填：运营者名称】　联系邮箱：【待填：联系邮箱】</p></section>
    <section><h2>隐私政策</h2>
    <p>昵称、角色、已保存的问答与状态、表情、可见范围、互动、订单和反馈保存在当前浏览器的本地存储中，用于恢复你的记录和演示好友互动。</p>
    <p>照片生成形象为后期功能，上线时将另行告知并单独征求同意，现行版本不收集照片与人脸信息。</p>
    <p>默认仅自己可见。选择好友后，仅本机双方确认的好友能按设置查看。账号没有密码，使用同一浏览器的人能切换账号。主动分享的文件由接收方处理，修改隐私设置无法撤回已分享的副本。</p>
    <p>清理浏览器存储可能导致数据丢失。删除表情只从表情库隐藏，历史记录仍保留。注销会清除本账号的本地数据，已下载的文件请自行管理。</p></section>
    <section><h2>娱乐性质免责声明</h2><p>${disclaimer}</p></section>${link('settings','返回设置')}</section>`
}
function ordersPage() {
  // 独立订单页 (GAP #25, 对 V2 §10.6): 已解锁权益 / 订单记录 / 支付状态 /
  // 退款说明 / 客服入口五要素全量对照, 不再散落在商店页尾。
  const orders=store.listOrders()
  const unlocked=products.filter(p=>owned(p))
  return `<h1>我的订单</h1>
    <section><h2>已解锁权益</h2>
      ${unlocked.length?join(unlocked,p=>`<p>✓ ${esc(p.name)} · ${esc(p.benefit)}</p>`):'<p class="empty">还没有解锁任何付费权益，核心功能全部免费。</p>'}
      ${link('shop','去商店看看','big')}</section>
    <h2>订单记录</h2>
    ${join(orders,o=>`<section><small>${o.orderNo} · ${stamp(o.createdAt)}</small><h2>${o.name}${o.gift?'（赠礼）':''}　¥${o.price}</h2>
      <p>支付状态：${o.paymentStatus==='paid'?'已支付':'待支付'} · 退款状态：${o.refundStatus==='none'?'未退款':esc(o.refundStatus)}</p>
      ${o.paymentStatus==='pending'?btn('pay','沙箱模拟支付，非真实支付',o.orderNo,'primary'):''}</section>`) || '<p class="empty">暂无订单</p>'}
    <section><h2>退款说明</h2>
      <p>当前为沙箱模拟支付，不会真实扣款，无需退款。正式支付接入后：未领取的赠礼 24 小时自动退款；已解锁的虚拟权益按商店退款说明与平台规则办理，未成年人付费可申请退款。</p>
      <h2>客服入口</h2>
      <p>订单或权益有问题，先看协议里的联系方式，或直接留一条反馈。</p>
      ${link('settings','去设置页留反馈','big')}
      ${link('legal','用户协议与联系方式 →')}</section>`
}
function reviewPage() {
  // 年度回顾完整版 (GAP #22/#18): 历史回顾包权益页, 与表情库分开,
  // 表情库本身不设付费拦截 (付费墙红线: library 区 forbidden)。
  const has=user.unlockedIds.includes('pack_history')
  if (!has) return `<h1>年度状态回顾</h1><section>
    <p>把一整年的状态收成一页：逐月记录天数、全年状态分布、最长连续天数。</p>
    <p>这是「历史回顾包」（¥3.9，一次性买断）的内容；本月小结在表情库里免费看。</p>
    ${link('shop','去商店解锁','big')}${link('library','回表情库')}</section>`
  const yr=store.yearReview(new Date().toISOString().slice(0,4))
  return `<h1>${yr.year} 年度回顾</h1>
    <section><p>全年记录 ${yr.recordCount} 次 · 活跃 ${yr.activeDays} 天 · 沉淀表情 ${yr.expressionCount} 张 · 最长连续 ${yr.longestStreak} 天</p>
    <h2>全年状态分布</h2>
    ${join(Object.entries(yr.byState).sort((a,b)=>b[1]-a[1]),([id,n])=>`<p>${getState(id).zh} · ${n} 次</p>`) || '<p class="empty">今年还没有状态记录。</p>'}
    <h2>逐月明细</h2>
    ${join(yr.months,m=>`<p>${m.month} · 记录 ${m.recordDays} 天 / ${m.recordCount} 次 · 表情 ${m.expressionCount} 张${m.topStateId?` · 最常见 ${getState(m.topStateId).zh}`:''}</p>`)}</section>
    ${link('library','回表情库','big')}`
}
function journalPage() {
  // 成长手帐：你做了什么 → 它多了什么。数据由 store.getGrowthJournal 从
  // 照料史与收藏回放派生（shared/journal.js），本页只呈现，不算成长。
  const j = store.getGrowthJournal()
  if (!j.petName) return `<div class="between"><h1>成长手帐</h1>${link('home','返回小屋')}</div>
    <p>先领养一只宠物，再来翻它的成长手帐。</p>${link('adopt','去领养','primary big')}`
  const s = j.summary
  return `<div class="between"><h1>${esc(j.petName)}的成长手帐</h1>${link('home','返回小屋')}</div>
    ${s ? `<section class="growth-summary"><h2>它为什么长成这样</h2>
      ${s.personaInnate ? `<p><b>天生脾气「${esc(s.personaLabel)}」</b> · ${esc(s.personaInnate)}</p>` : ''}
      <p><b>养出来的性格「${esc(s.personalityWord)}」</b> · ${esc(s.personalityWhy)}</p>
      ${s.personaRule ? `<p><small>${esc(s.personaRule)}</small></p>` : ''}
      ${s.phaseName ? `<p>现在是「${esc(s.phaseName)}」：一起过了 ${s.daysTogether} 天 · 共同经历 ${s.sharedTotal} 件（宝物 ${s.sharedByKind.treasure} 件 · 游历归来 ${s.sharedByKind.travel_return} 件 · 好友结伴 ${s.sharedByKind.companion_outing} 件）。</p>`
        : `<p>累计照料 ${s.points} 次 · 陪伴 ${s.days} 天。</p>`}
      ${s.habits.length ? `<p>长在身上的习惯：${join(s.habits, h => `<span class="tagchip">${esc(h)}</span>`)}</p>` : ''}
    </section>` : '<p class="empty">还没有照料记录。先去小屋陪陪它，手帐从第一次照料开始记。</p>'}
    ${j.mirror ? `<section class="growth-mirror"><h2>它眼里的你</h2>
      ${join(j.mirror.lines, l => `<p>${esc(l.text)}</p>`)}
      <p><small>这些都是它从你陪它的日子里看出来的——几点来、最爱做什么，它都记着。</small></p>
    </section>` : ''}
    ${join(j.entries, e => `<article class="journal-entry ${e.kind}">
      <time>${esc(e.date)}</time><b>${esc(e.title)}</b>
      <p>${esc(e.text)}</p>${e.cause ? `<small>因为：${esc(e.cause)}</small>` : ''}</article>`)}`
}
const pages = {
  '#/adopt':adoptPage,'#/bring':bringPage,'#/share-preview':savedPreview,'#/journal':journalPage,
  '#/face':facePage,'#/invite':invitePage,'#/relation':invitePage,
  '#/echo':echoPage,'#/friend':friendRoom,'#/copet':coPetRoom,'#/plaza':plazaPage,'#/visit':visitRoom,'#/home':home,'#/avatar':avatar,'#/state':statePage,'#/quiz':quizPage,'#/result':result,
  '#/me':me,'#/friends':friends,'#/library':library,'#/stickers':stickers.view,'#/shop':shop,'#/settings':settings,'#/legal':legal,
  '#/orders':ordersPage,'#/review':reviewPage
}
function render() {
  clearTimeout(inviteExpiry)
  db=data.read()
  account=data.account(db)
  user=store.getUser()
  if (trackedRoute!==route) { track('app_launch',{source:'web',scene:route}); trackedRoute=route }
  design=data.getDesign()
  latest=account.records[0]
  contacts=store.listFriends()
  day=localDate()
  // 打开先结算它的自主生活：出门/寄明信片/回家都由它自己的状态机推进，
  // 页面只负责把已发生的呈现出来（幂等，同日重复打开不重复落账）。
  if (account.illustrated) { try { store.settleTravel(day) } catch {} }
  $('#user').innerHTML=join(store.listUsers(),u=>`<option value="${u.id}" ${u.id===user.id?'selected':''}>${esc(u.nickname)}</option>`)
  stopObserving?.()
  DailyAvatar.echoUI.clear()
  stage?.destroy()
  stage=null
  const main=$('main')
  main.innerHTML=pages[route]()
  if (route==='#/friends' && !viewer && data.persistent) {
    const first=store.friendsFeed()[0]
    if (first && !account.firstFriendShown) {
      try { store.markFriendShown(first.userId) } catch {}
    }
  }
  const root=main.querySelector?.('.rabbit-stage')
  if (root) stage=livelyStage.mount(root, root.dataset.species) || rabbitStage.mount(root)
  // 舞台消费它此刻的活动(F10 睡眠态):深夜/日程外它在睡觉,舞台跟着
  // 闭眼慢呼吸+睡眠姿势,不再睁眼站着;kind 非 sleep 即按醒着处理。
  if (stage?.setActivity) { try { stage.setActivity(store.getPet()?.autolife?.now?.kind || null) } catch {} }
  if (route==='#/avatar') window.__wornCanvasEnhance?.(editIll?.libraryId)
  $('nav').innerHTML=join(navigation,([name,label,path])=>`<a href="#/${name}" ${route==='#/'+name?'aria-current="page"':''}><svg viewBox="0 0 24 24"><path d="${path}"/></svg>${label}</a>`)
  if ((route==='#/friends' || route==='#/friend') && !viewer && data.persistent) {
    const browsing=user.id
    stopObserving=DailyAvatar.echoUI.observe(main,id=>{
      if (store.getUser().id===browsing) store.recordPetView(id)
    })
  }
}
function navigate() {
  preview=null
  openedEcho=null
  const subpage = location.hash.match(/^#\/(friend|copet|visit|stickers|invite|relation|face|share-preview)\//)
  route=subpage?'#/'+subpage[1]:pages[location.hash]?location.hash:'#/home'
  if (subpage?.[1]==='invite') {
    try {
      const row=store.openInvite(location.hash.split('/')[2])
      if (!row.own) inviteStep('landing',inviteSource(row))
    } catch {}
  }
  if (!subpage && location.hash!==route) location.replace(route)
  if (route!=='#/avatar') { editIll=null; adoptNew=false }
  viewer=null
  favorites=false
  render()
  window.scrollTo(0,0)
}
function reset() {
  draft=editIll=null
  adoptNew=false
  editMbti=undefined
  editPersonaType=undefined
  editIdentity=undefined
  editRendered=undefined
  tagQuery=''
  if (/^#\/(home$|invite\/)/.test(location.hash)) navigate()
  else location.hash='#/home'
}
function choose(selection) {
  draft={date:localDate(),...selection}
  location.hash='#/result'
}
function toggleTag(id) {
  const ids=store.getCardTags().map(t=>t.id)
  store.setCardTags(ids.includes(id) ? ids.filter(value=>value!==id) : [...ids,id])
}
const actions={
  sharePreview:openSharePreview,
  closePreview(){
    preview=null
    if (route==='#/share-preview') location.hash='#/library'
  },
  createInvite(){
    if (!data.persistent) throw Error('本机存储不可用')
    location.hash='#/face/'+store.createInvite().id
    inviteStep('create','face')
  },
  enterCode(){
    const id=$('#invite-code').value.trim().split('#/invite/').pop()
    if (!/^i[0-9a-f]{12}$/.test(id)) throw Error('请检查应用内邀请码')
    location.hash='#/invite/'+id
  },
  revokeInvite(id){ store.revokeInvite(id); toast('已撤回整条邀请') },
  acceptInvite(id){
    store.acceptInvite(id,user.id)
    location.hash='#/friends'
  },
  adoptFirst(id){ store.rememberInvite(id); location.hash='#/adopt' },
  deferInvite(id){ store.rememberInvite(id); location.hash='#/home' },
  declineInvite(id){
    if (account.pendingInvite===id) store.rememberInvite(null)
    location.hash='#/home'
  },
  removeFriend(id){ store.removeRelation(id); viewer=null },
  confirmShare(){
    if (!preview || preview.id) return
    if (!data.persistent) throw Error('本机存储不可用，无法公开卡片')
    preview.id=store.createSnapshot(preview.ownerId,previewFields(),{invite:preview.invite}).id
    if (preview.invite) inviteStep('create','card')
    window.scrollTo(0,0)
  },
  revokeShare(id){
    if (!store.revokeSnapshot(id)) throw Error('只能收起自己的分享')
  },
  new(){
    const form=$('#new-account')
    form.hidden=!form.hidden
    if (!form.hidden) form.elements.nickname.focus()
  },
  noAccessory(){ editIll.accId=null },
  mbtiPick(id){ editMbti = editMbti===id ? null : id },
  personaTypePick(id){ editPersonaType = editPersonaType===id ? null : id },
  personaTypeNone(){ editPersonaType = null },
  mbtiNone(){ editMbti = null },
  idAcc(id){
    try { editIdentity = identity.toggleIdentityWorn(editIdentity, id) }
    catch (e) { toast(e.message) }
  },
  idGesture(id){ editIdentity = identity.toggleIdentityWorn(editIdentity, id) },
  rdItem(id){
    try { editRendered = renderedDress.toggleRenderedWorn(editRendered, id) }
    catch (e) { toast(e.message) }
  },
  wearIdentitySet(){
    const rec = identity.recommendFor({ mbti: editMbti,
      zodiac: store.getCardTags().find(t => t.category === 'zodiac')?.id })
    if (!rec.accIds.length && !rec.gestureId) return toast('先选一枚 MBTI 徽章，再来穿推荐套装')
    editIdentity = { accIds: rec.accIds, gestureId: rec.gestureId }
    toast('推荐套装穿上了，还可以自己混搭')
  },
  illColor(id){
    if (species.isLimitedColor(editIll.libraryId,id) && !user.unlockedIds.includes('char_limited')) {
      toast('星云限定配色在限定角色包里'); location.hash='#/shop'; return
    }
    editIll={...editIll,colorId:id}
  },
  illCubAcc(id){ editIll={...editIll,accId:editIll.accId===id?null:id} },
  pickSpecies(id){
    const keep=editIll || {}
    editIll={...illustratedAvatar.defaultIllustrated(id),cubName:keep.cubName || '',
      colorId:null,accId:undefined,firstNote:keep.firstNote || '',
      mark:keep.mark || {markId:null,trimId:'none',positionId:'forehead'}}
    if (route!=='#/avatar') location.hash='#/avatar'
  },
  illPreset(value){
    const [colorId,acc]=value.split('/')
    editIll={...editIll,colorId,accId:acc==='none'?null:acc}
  },
  pushStatus(id){
    const created=store.sendStatusPush(id)
    toast(created.length?`已只推给 ${created.length} 位好友`:'已经推过了，或还没有好友')
    render()
  },
  comfortAsk(){
    const created=store.sendComfortRequest()
    toast(created.length?`已让它去喊 ${created.length} 位朋友`:'已经喊过了，或还没有好友')
    render()
  },
  comfortRespond(value){
    const [id,actionId]=value.split('/')
    store.respondComfortRequest(id,actionId)
    toast('已经回应了它')
    render()
  },
  pinFriend(id){
    store.setPinnedFriend(store.getPinnedFriend()===id?null:id)
    render()
  },
  copetInvite(friendId){
    const speciesId=$('#copet-species-'+friendId)?.value
    const petName=$('#copet-name-'+friendId)?.value || ''
    store.sendCoPetInvite(friendId,{speciesId,petName})
    toast('共养邀请发出去了，等 TA 回应')
    render()
  },
  copetAccept(id){
    const view=store.acceptCoPetInvite(id)
    toast(view.name+'到你们家啦')
    location.hash='#/copet/'+view.id
  },
  copetReject(id){
    store.rejectCoPetInvite(id)
    toast('已婉拒这次共养邀请')
    render()
  },
  copetRevoke(id){
    store.revokeCoPetInvite(id)
    toast('已撤回共养邀请')
    render()
  },
  copetCare(value){
    const [id,actionId]=value.split('/')
    // SX-03：粮仓不足时 store 会抛错——如实把事实句给用户，不装成功。
    try {
      const view=store.careCoPet(id,actionId)
      toast(pet.careReaction(actionId,view.name,view.history.length)+' '+view.ownerNames[view.partnerId]+'会在回响里看到。')
    } catch(e) { toast(e.message) }
    render()
  },
  copetWishSave(id){
    const text=$('#copet-wish-input')?.value || ''
    try { const view=store.setCoPetWish(id,text); toast(view.wish?'小期待留好了，两个人打开都看得到':'小期待清空了') }
    catch(e) { toast(e.message) }
    render()
  },
  copetWishClear(id){
    try { store.setCoPetWish(id,''); toast('小期待清空了') } catch(e) { toast(e.message) }
    render()
  },
  copetDailyTask(id){
    try {
      const r=store.doCoPetDailyTask(id)
      toast(r.view.dailyTask.state==='done' ? '接上了，今天这件小事完成了' : '第一步做好了，另一位接上后就完成了')
    } catch(e) { toast(e.message) }
    render()
  },
  copetUnbind(id){
    const view=store.unbindCoPet(id)
    toast(view.name+'已归'+view.ownerNames[view.soloOwnerId]+'单独照顾，照料史保留')
    render()
  },
  petlinkChat(id){
    try {
      const record=store.petLinkChat(id)
      toast('它俩聊完了：'+record.topicLabel)
    } catch(e) { toast(e.message) }
    render()
  },
  petlinkOuting(id){
    try {
      const record=store.petLinkOuting(id)
      toast('它俩一起去了'+record.sceneName)
    } catch(e) { toast(e.message) }
    render()
  },
  visitOpen(){
    store.setVisitOpen(true)
    toast('串门开启了，广场上能看到你家宠物了')
    render()
  },
  visitClose(){
    store.setVisitOpen(false)
    toast('串门已关闭，广场上立刻看不见了')
    render()
  },
  visitPat(handle){
    const r=store.visitAct(handle,{kind:'pat'})
    track('visit_act',{kind:'pat'}) // 数据回流: 串门率数据源 (METRICS2)
    $('#visit-caption').textContent=r.reaction+`（今天还能来 ${r.remaining} 次）`
  },
  visitGift(handle){
    const r=store.visitAct(handle,{kind:'gift',itemId:$('#visit-gift-item')?.value})
    track('visit_act',{kind:'gift'}) // 数据回流: 串门率数据源 (METRICS2)
    $('#visit-caption').textContent=r.reaction+`（今天还能来 ${r.remaining} 次）`
  },
  visitNote(handle){
    const r=store.visitAct(handle,{kind:'note',text:$('#visit-note')?.value || ''})
    track('visit_act',{kind:'note'}) // 数据回流: 串门率数据源 (METRICS2)
    $('#visit-note').value=''
    $('#visit-caption').textContent=`话留下了，${r.petName}会把它带回小屋。（今天还能来 ${r.remaining} 次）`
  },
  // —— 广场动态流动作：只有点赞、公开评论、投喂（第一期最终口径）。
  momentKind(kind){
    momentSel={kind, draft: store.draftMoment(kind)}
  },
  momentPublish(){
    if (!momentSel.kind) return
    store.publishMoment(momentSel.kind, $('#moment-text')?.value)
    momentSel={kind:null, draft:null}
    toast('发出去了，广场上能看到它了')
  },
  momentLike(id){
    const r=store.likeMoment(id)
    toast(r.liked?'赞了':'取消了赞')
  },
  petLike(handle){
    const r=store.likePlazaPet(handle)
    toast(r.liked?'赞了':'取消了赞')
  },
  momentGift(id){
    const r=store.giftMoment(id, $('#mgift-'+id)?.value)
    track('visit_act',{kind:'gift'})
    toast(r.reaction+`（今天还能投喂 ${r.remaining} 次）`)
  },
  plazaGift(handle){
    const r=store.visitAct(handle,{kind:'gift',itemId:$('#pgift-'+handle)?.value})
    track('visit_act',{kind:'gift'})
    toast(r.reaction+`（今天还能投喂 ${r.remaining} 次）`)
  },
  momentComment(id){
    store.commentMoment(id, $('#mnote-'+id)?.value || '')
    toast('评论发出去了，大家都看得见')
  },
  momentDelComment(value){
    const [postId, commentId]=value.split('/')
    store.deleteMomentComment(postId, commentId)
    toast('评论删掉了')
  },
  momentToggleComments(id){
    const post=store.listMyMoments().find(p=>p.id===id)
    store.setMomentComments(id, !(post && post.commentsOpen))
    toast('评论开关已更新')
  },
  shareDayCard(){
    store.shareDayCard()
    toast('经历卡生成啦，在「我的 · 公开中的状态卡」里查看单页')
    render()
  },
  imprintChoice(choice){
    const [key,id]=choice.split('/')
    editIll.mark={...editIll.mark,[key]:id}
  },
  clearImprint(){ editIll.mark={markId:null,trimId:'none',positionId:'forehead'} },
  adoptNew(){
    adoptNew=true
    editIll=null
    editMbti=null
    editPersonaType=null
    editIdentity={accIds:[],gestureId:null}
    editRendered={itemIds:[]}
    location.hash='#/avatar'
    if (route==='#/avatar') navigate()
  },
  switchPet(id){
    data.switchPet(id)
    carePanel=null
    render()
    const pet=data.listPets().find(p=>p.petId===id)
    toast('现在是'+(pet?pet.name:'它')+'当值')
  },
  saveIllustrated(){
    const name=editIll.cubName.trim()
    const spName=species.get(editIll.libraryId).name
    if (!name || Array.from(name).length>12) throw Error('请给'+spName+'起一个 1–12 字的名字')
    if (!editIll.colorId || editIll.accId===undefined) throw Error('请选择配色与装扮，也可以选不穿装扮')
    if (adoptNew) {
      // 先领养（新伙伴随即当值），后面的寄语/印记/徽章/装扮都落在它身上。
      data.adoptPet({...editIll,cubName:name})
    }
    store.setFirstNote(editIll.firstNote)
    store.setImprint(imprint.resolveImprint(editIll.mark))
    store.setMbti(editMbti)
    if (editIll.libraryId==='jiutuan') store.setPetPersonaType(editPersonaType)
    if (editIdentity) store.setIdentityDress(editIdentity)
    if (editRendered) store.setRenderedDress(editRendered)
    track('dress_change',{source:'customize_save'}) // 数据回流: 换装率数据源 (METRICS2)
    if (!adoptNew) data.setIllustrated({...editIll,cubName:name})
    const wasNew=adoptNew
    reset()
    toast(wasNew?name+'来啦，它现在当值':spName+'已保存')
  },
  persona(id) {
    const p=getPersona(id)
    choose({personaId:id,stateId:p.stateId,text:p.line,inputMethod:'persona'})
  },
  quizAnswer(value) {
    quizAnswers.push(Number(value))
    if (quizAnswers.length<quizQuestions.length) return render()
    const {stateId}=scoreAnswers(quizAnswers)
    quizAnswers=[]
    choose({stateId,text:getState(stateId).texts[0],inputMethod:'quiz'})
  },
  word(word) {
    choose({word,stateId:getLexiconWord(word).stateId,text:word,inputMethod:'word'})
  },
  tag:toggleTag,
  untag:toggleTag,
  tagsearch(){tagQuery=$('#tagq').value.trim()},
  copy(){
    const texts=getState(draft.stateId).texts
    draft.text=texts[(texts.indexOf(draft.text)+1)%texts.length]
  },
  publish(){
    const id=data.publish({...draft,audience:draft.visibility})
    track('card_save_success',{character_id:illustratedAvatar.defaultLibrary().id,state_id:draft.stateId})
    draft=null
    location.hash='#/share-preview/'+id
    toast('已同步到个人状态和我的表情')
  },
  visibility:v=>store.setPrivacy({visibility:v,showOnWall:v!=='private'}),
  removeRecord(id){ data.removeRecord(id) },
  react(v){ data.react(...v.split('-')); track('sticker_reaction_send') },
  care(id){
    if (id==='play' || id==='talk') { carePanel = carePanel===id ? null : id; render(); return }
    stage?.care(id)
    const view=store.care(id)
    const caption=pet.careReaction(id,account.illustrated.cubName,view.history.length)
    if (stage) $('.pet-caption').textContent=caption
    else toast(caption)
  },
  playVariant(id){
    carePanel=null
    if (stage?.play) stage.play(id)
    else stage?.care('play')
    const view=store.care('play', undefined, {variant:id})
    const caption=pet.playReaction(id,account.illustrated.cubName,view.history.length).text
    if (stage) $('.pet-caption').textContent=caption
    else toast(caption)
  },
  talkPhrase(id){
    carePanel=null
    stage?.expr?.()
    const view=store.care('talk', undefined, {phraseId:id})
    // 回话走人格引擎（第一轴）：台词按先天型取，表情与动作按后天性格取；
    // 没有人格分配的老数据才回落 pet.talkReply 的旧链。
    const chosenType=store.getPetPersonaType()?.id||null
    const reply=petPersona.assignmentFor(account.illustrated.libraryId,chosenType)
      ? petPersona.personaTalkReply({rosterId:account.illustrated.libraryId,type:chosenType,phraseId:id,personalityWord:view.personality.word,petName:account.illustrated.cubName,seed:view.history.length})
      : pet.talkReply(id,view.personality.word,account.illustrated.cubName,view.history.length,account.illustrated.libraryId)
    const caption=account.illustrated.cubName+'（'+reply.expression+'）'+reply.motion+'：'+reply.text
    if (stage) $('.pet-caption').textContent=caption
    else toast(caption)
  },
  chatStart(){
    carePanel='talk'
    store.startChat()
    stage?.expr?.()
    render()
  },
  chatChoose(id){
    const turn=store.chatChoose(id)
    if (turn.done) carePanel=null
    render()
  },
  bring(date){
    if (date && date!==localDate()) { render(); return toast('日期已更新，请重新查看') }
    const e=store.collectBringBack()
    toast('它带回了：'+e.name)
  },
  petTease:id=>interact(id,'tease'),
  petPat:id=>interact(id,'pat'),
  petFeed:id=>interact(id,'helpfeed'),
  petGift:id=>interact(id,'choose'),
  givePet:id=>interact(id,'gift'),
  filter(){favorites=!favorites},
  cardLang(){ store.setCardLang(store.getCardLang()==='en'?'zh':'en') },
  libsearch(){ libQuery=$('#libq').value.trim() },
  libclear(){ libQuery='' },
  libcol(id){ libCollection=id },
  colcreate(){
    const name=$('#newcol').value.trim()
    if (!name) return toast('先给合集起个名字')
    store.createCollection(name)
    toast('合集「'+name+'」建好了')
  },
  coltoggle(v){ const [cid,eid]=v.split('|'); store.toggleInCollection(cid,eid) },
  etextsave(id){ store.editExpressionText(id,$('#etext-'+id).value) },
  favorite:id=>store.toggleFavorite(id),
  delete(id){ store.removeExpression(id) },
  giftClaim(id){
    const {outcome}=store.claimGift(id)
    toast(giftNotice[outcome]); track('gift_claim',{outcome}); render()
  },
  buy(id){
    track('order_create',{product_id:id})
    try { store.createOrder(id); toast('已创建待支付订单') }
    catch (err) { toast(err.message) }
  },
  pay(id){
    try { const paid=store.sandboxPay(id); track('pay_success',{product_id:paid.productId}); toast('模拟支付成功，已解锁') }
    catch (err) { toast(err.message) }
  },
  export(){cards.download(new Blob([JSON.stringify(store.exportBackup(),null,2)],{type:'application/json'}),'backup-'+user.id+'.json')},
  importFile(){
    const input=document.createElement('input')
    input.type='file'
    input.accept='application/json,.json'
    input.onchange=()=>{
      const file=input.files?.[0]
      if (!file) return
      file.text().then(text=>{
        let payload
        try { payload=JSON.parse(text) }
        catch { return toast('这个文件读不了，可能不是备份文件，或者文件已经损坏') }
        try { store.importBackup(payload); toast('备份已恢复，已切到恢复账号'); reset() }
        catch(e){ toast(e.message) }
      }).catch(()=>toast('这个文件读不了，可能不是备份文件，或者文件已经损坏'))
    }
    input.click()
  },
  postMessage(id){
    const text=$('#msg-'+id)?.value || ''
    store.postMessage(id,text)
    toast('留言留下了，对方会在回响里看到')
  },
  replyMessage(id){
    const msg=store.listMessageInbox().find(m=>m.id===id)
    if (!msg) return
    store.postMessage(msg.fromId,$('#reply-'+id)?.value || '',id)
    toast('回过去啦')
  },
  erase(id){if(store.getUser().id===id){data.erase(); reset()}}
}
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-do]')
  if (!el) {
    if ((route==='#/invite' || route==='#/relation') && event.target.closest('a[href]')) {
      try { inviteStep('leave',inviteSource(store.getInvite(location.hash.split('/')[2]))) } catch {}
    }
    return
  }
  const {do:action,value}=el.dataset
  try {
    if (['adoptFirst','deferInvite','declineInvite','acceptInvite'].includes(action)) {
      try { inviteStep(action,inviteSource(store.getInvite(value))) } catch {}
    }
    if (action==='copyInvite' || action==='copyGroup') {
      const row=store.getInvite(value)
      const group=action==='copyGroup'
      try { await navigator.clipboard.writeText(inviteUrl(value,group)) }
      catch { return toast('无法自动复制，可长按上方链接复制') }
      inviteStep('copy',group?'group':row.snapshotId?'card':'face')
      return toast('邀请链接已复制')
    }
    if (action==='sticker') return await stickers.act(el,track,user.id)
    if (action==='png'||action==='share') {
      if (action==='share') track('share_tap',{share_id:'web-'+Date.now()})
      const r=value?account.records.find(r=>r.id===value):draft
      const notice=await cards.output(r.design || design,r,action==='share',store.getCardLang())
      if (notice) toast(notice)
      return
    }
    if (action==='jump') return $('#'+value).scrollIntoView()
    if (store.getUser().id!==user.id) return reset()
    const previous=location.hash
    actions[action](value)
    if (['petTease','petPat','petFeed','petGift','givePet','new','visitPat','visitGift','visitNote'].includes(action)) return
    if (stage && (action==='care' || action==='bring' || action==='playVariant' || action==='talkPhrase')) {
      $('#pet-details').innerHTML=petDetails(store.getPet())
    } else if (location.hash===previous) render()
    if (action==='buy') $('#orders').scrollIntoView()
  } catch(e) {
    if (action==='acceptInvite') render()
    toast(e.message)
  }
})
document.addEventListener('input',({target:t})=>{
  if (t.id==='firstNote' && editIll) editIll.firstNote=t.value
  if (t.id==='cubname' && editIll) editIll={...editIll,cubName:t.value}
  if (t.id==='share-line' && preview && !preview.id) {
    preview.line=t.value
    $('#share-art').innerHTML=shareCard(previewFields())
  }
})
document.addEventListener('change',({target:t})=>{
  if (t.id==='user') {store.switchUser(t.value); reset(); return}
  if (t.id==='expression-action' && draft) { draft.vertexKey=t.value; render(); return }
  if (t.name==='audience-friend' && draft) {
    draft.friendIds=Array.from(document.querySelectorAll('[name=audience-friend]:checked'),c=>c.value)
    return
  }
  if (t.id==='audience' && draft) { draft.visibility=t.value; render(); return }
  if (preview && !preview.id) {
    if (t.id==='attach-invite') {
      preview.invite=t.checked
      $('#friend-title').textContent=preview.word+(t.checked?' · 好友墙邀请':'')
      return
    }
    if (t.id==='share-vertex') {
      preview.fields.vertexKey=t.value
      const sp=species.get(preview.fields.speciesId)
      $('#friend-art').src=$('#share-image').href=sp.webPath(DailyAvatar.share.vertex(t.value,preview.fields.speciesId).vertex)
    }
    else if (t.name==='share-tag') preview.fields.tags=Array.from(document.querySelectorAll('[name=share-tag]:checked'),c=>c.value)
    else if (t.id==='share-extra') preview.fields.extraLine=preview.choices.extraLines[t.value] || null
    else return
    $('#share-art').innerHTML=shareCard(previewFields())
    return
  }
  if (t.id==='nickname') {
    const name=t.value.trim()
    if (!name || store.listUsers().some(c=>c.nickname===name)) {
      t.value=user.nickname
      return toast('请输入未被使用的昵称')
    }
    data.change(a=>a.user.nickname=name)
    $('#user').selectedOptions[0].textContent=name
    return
  }
  if (t.id==='preview') viewer=t.checked?contacts[0]?.id:null
  else if (t.id==='viewer') viewer=t.value
  else if (t.id==='interact') store.setPrivacy({allowInteraction:t.checked})
  else if (t.id==='visit-open') store.setVisitOpen(t.checked)
  else if (t.name==='friend') store.setPrivacy({friendIds:Array.from(document.querySelectorAll('[name=friend]:checked'),c=>c.value)})
  else return
  render()
})
document.addEventListener('submit',event=>{
  event.preventDefault()
  if (event.target.id==='new-account') {
    const name=event.target.elements.nickname.value.trim()
    if (!name || Array.from(name).length>12 || store.listUsers().some(c=>c.nickname===name) || name===user.nickname) {
      return toast('请输入未被使用的昵称，最多 12 字')
    }
    store.createUser(name)
    event.target.reset()
    event.target.hidden=true
    reset()
    return
  }
  const feedback=Object.fromEntries(new FormData(event.target))
  if (!feedback.message.trim()) return toast('请填写内容')
  data.change(a=>(a.feedback ||= []).push({...feedback,createdAt:new Date().toISOString()}))
  render()
  toast('已保存在本机')
})
window.addEventListener('storage',event=>{
  if (event.key!=='daily-state-avatar:v1') return
  if (data.read().current!==user.id) return reset()
  // 只同步好友侧权限和展示内容。主人正在看的首页与回响页保持打开时的快照。
  if (['#/friends','#/friend','#/copet','#/plaza','#/visit','#/invite','#/relation','#/face'].includes(route)) render()
})
window.addEventListener('hashchange',navigate)
navigate()
