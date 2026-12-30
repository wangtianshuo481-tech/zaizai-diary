// 普通模式的邀请和确认页。只引用本机公开副本，不从邀请人的原记录补内容。
let inviteExpiry
function inviteUrl(id,group=false) {
  return (location.href || '').split(/[?#]/)[0] + (group?'?via=group':'') + '#/invite/' + id
}
// 只记本机操作。来源提示不参与权限判断，不代表发送成功或群身份。
function inviteStep(step,source) {
  track('invite_step',{source,step,scene:route,user_id:'local-invite'})
}
function inviteSource(row) {
  const via=new URLSearchParams(location.search).get('via')
  if (via==='group' || via==='timeline') return via
  return row.snapshotId?'card':'face'
}
function inviteLink(row) {
  const id = row.id
  return `<div class="invite-link"><small>应用内邀请码</small>
    <strong>${esc(id)}</strong><a href="${esc(inviteUrl(id))}">${esc(inviteUrl(id))}</a>
    <div class="row">${btn('copyInvite','复制链接',id)}${btn('copyGroup','复制群邀请链接',id)}${btn('revokeInvite','撤回整条邀请',id,'danger')}</div></div>`
}
function invitationTerms() {
  return '<p>每位持有链接的人都能单独接受，成为你的应用内好友。双方只看到彼此允许展示的宠物与表达，互动由各自设置。可随时移除好友。撤回链接不解除已有关系。</p>'
}
function myInvites(exclude) {
  const rows=store.listInvites().filter(i=>i.id!==exclude)
  return rows.length ? `<section><h2>我的邀请</h2><small>仅保存在本机。撤回后其他人无法再接受。</small>
    ${join(rows,i=>`<details><summary>${esc(i.petName)} · ${i.snapshotId?'分享卡':'面对面'} · ${i.id}</summary>${inviteLink(i)}</details>`)}</section>` : ''
}
function faceCard(petName,ownerName) {
  return `<section class="welcome"><img class="pose" src="${rabbit.webPath(rabbit.idle.gif)}" alt="折耳兔">
    <h2>${esc(petName)}的小屋</h2><span>主人 · ${esc(ownerName)}</span></section>`
}
function facePage() {
  const id=location.hash.split('/')[2]
  const current=store.listInvites().find(i=>i.id===id && !i.snapshotId)
  const row=current && store.getInvite(id)
  return `<div class="between"><h1>面对面邀请</h1>${link('friends','返回')}</div>
    <small>本机演示 · 应用内邀请码，非微信小程序码。仅同一浏览器可用。</small>
    <section><label>收到的邀请码<input id="invite-code" placeholder="输入邀请码或粘贴链接"></label>
      ${btn('enterCode','查看邀请')}</section>
    ${faceCard(row?.petName || account.illustrated?.cubName || '折耳兔',row?.ownerName || user.nickname)}
    <section>${id&&!row?'<p>邀请已失效。</p>':''}
      <small>仅公开上方的宠物和称呼。</small>${invitationTerms()}
      ${row?inviteLink(row):btn('createInvite','确认公开并生成邀请','','primary big')}
    </section>${myInvites(id)}`
}
function pendingLink() {
  return account.pendingInvite ? link('relation/'+account.pendingInvite,'查看收到的邀请','big') : ''
}
function invitePage() {
  const id=location.hash.split('/')[2]
  const back=link('home','回小屋')
  let row
  try { row=store.getInvite(id) }
  catch {
    return `<h1>邀请已失效</h1><p>仍可以独自使用小屋。</p>${back}
      ${id && account.pendingInvite===id?btn('declineInvite','移除这条邀请',id):''}`
  }
  if (row.snapshot) inviteExpiry=setTimeout(render,Math.max(0,row.snapshot.expiresAt-Date.now()))
  const preview=row.snapshot?shareCard(row.snapshot):faceCard(row.petName,row.ownerName)
  const title=route==='#/relation'?'关系确认':'好友墙邀请'
  return `<div class="between"><h1>${title}</h1>${back}</div>
    <p>来自 ${esc(row.ownerName)} · ${row.snapshot?'分享卡邀请':'面对面邀请'} · 本机演示</p>${preview}
    <section>${row.own ? inviteLink(row) : row.connected ? link('friends','查看好友墙') : `
      <h2>是否成为应用内好友？</h2>
      <p>双方只看到彼此允许展示的宠物与表达。互动由各自设置，随时可在好友墙移除。只在本机模拟，微信好友关系不变。</p>
      ${!account.illustrated?btn('adoptFirst','先去领养，稍后决定',id,'big'):''}
      ${btn('acceptInvite','接受邀请成为好友墙好友',id,'primary big')}
      <div class="row">${btn('deferInvite','稍后决定',id)}${btn('declineInvite','拒绝并离开',id)}</div>
    `}</section>`
}

function adoptPage() {
  return `<div class="between"><h1>选一只陪你的宠物</h1>${link('home','回小屋')}</div>
    <section class="welcome"><h2>${DailyAvatar.species.ORDER.length} 只小家伙都在等你</h2>
      <p>每只都有自己的长相和脾气。选一只，亲手给它起名、配色、做记号；以后也可以换。</p>
      <div class="grid species-grid">${join(DailyAvatar.species.ORDER,id=>{
        const sp=DailyAvatar.species.get(id)
        return `<article class="species-card"><img class="pose" src="${sp.webPath(sp.idle.gif)}" alt="${sp.name}待机">
          <h3>${sp.name}</h3><p>${sp.persona}</p>
          ${btn('pickSpecies',account.illustrated?'换成这只':'愿意领养，亲手定制',id,'primary')}</article>`})}</div>
    </section>`
}
function bringPage() {
  if (!account.illustrated) return adoptPage()
  const {bring}=store.getPet()
  return `<div class="between"><h1>从小屋外带回来</h1>${link('home','回小屋')}</div>
    <section class="welcome">${portrait(account)}<p>${esc(account.illustrated.cubName)} · ${bring.item.date} 带回</p>
    <h2>${esc(bring.item.name)}</h2><p>${esc(bring.item.text)}</p>
    ${bring.collected ? '<small>已在宠物收藏里</small>' :
      `<div class="row">${btn('bring','保留到收藏',bring.item.date)}${link('state','暂不保留')}</div>`}
    ${link('state','选一句本次表达','big')}</section>`
}
