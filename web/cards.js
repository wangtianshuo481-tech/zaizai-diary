const cards = (() => {
  const { rabbit, illustratedAvatar, species } = DailyAvatar
  // 卡面固定要素与 shared/cardMeta.js 逐字一致 (测试断言), 改文案须三处同改。
  const ENTERTAINMENT_NOTICE = (DailyAvatar.cardMeta || {}).ENTERTAINMENT_NOTICE ||
    '本产品仅用于娱乐、情绪表达和状态记录，不构成医疗诊断、治疗建议或健康风险评估；如持续不适请咨询专业医生。'
  const QR_PLACEHOLDER_TEXT = (DailyAvatar.cardMeta || {}).QR_PLACEHOLDER_TEXT || '扫码看 TA 今天的状态'
  const CARD_CONFIG = { miniProgramCodeImage: '' }
  function codeSlot() {
    const meta = DailyAvatar.cardMeta
    if (meta) return meta.codeSlot(CARD_CONFIG)
    return CARD_CONFIG.miniProgramCodeImage
      ? { mode: 'image', src: CARD_CONFIG.miniProgramCodeImage }
      : { mode: 'placeholder', text: QR_PLACEHOLDER_TEXT }
  }
  function download(blob,name) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    let click
    a.onclick = event => { click = event }
    document.body.append(a)
    try {
      a.click()
      return !!click && !click.defaultPrevented
    } finally {
      a.remove()
      setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    }
  }
  const motifs = {energetic:'✦',calm:'☁',happy:'♡',tired:'…',quiet:'♪',lieflat:'☁',annoyed:'ϟ',goodnight:'☾'}
  const positions = [[13,24],[15,62],[86,40],[87,69]]
  function details(design,item,lang) {
    const {TINTS,STICKERS,resolveDesign}=DailyAvatar.characters
    const d=resolveDesign(design)
    const state=DailyAvatar.states.getState(item.stateId)
    const whole=illustratedAvatar.wholePlan(item.illustrated,state.id)
    const sp=species.get(item.illustrated?.libraryId)
    const tags=DailyAvatar.tags.resolveCardTags((item.cardTags || []).map(t=>typeof t==='string'?t:t.id))
    const en = lang === 'en'
    // 双语开关 (GAP #10): en 时状态名走 getStateName(en), 主文案若是状态默认
    // 文案则按同序取 textsEn; 用户自填文字不翻译、原样保留。免责原文不随语言变。
    const main=item.personaId ? DailyAvatar.personas.getPersona(item.personaId).name
      : item.word || (en ? DailyAvatar.states.getStateName(state,'en') : state.zh)
    let text = item.text
    if (en) {
      const idx = state.texts.indexOf(item.text)
      if (idx >= 0) text = DailyAvatar.states.getStateText(state,'en',idx)
    }
    return {
      tags, mbtiTag:item.mbti ? DailyAvatar.tags.getMbtiType(item.mbti) : null,
      colorGroup:tags.find(t=>t.color)?.color || null, speciesName:sp.name,
      tint:item.illustrated ? whole.color.tint : TINTS.find(t=>t.id===d.tintId).color,
      mark:STICKERS.find(s=>s.id===d.stickerId).mark,
      motif:motifs[state.id], text,
      src:sp.webPath(item.vertexKey ? sp.byId[item.vertexKey].vertex : whole.file), band:whole.color.band, accessory:whole.accessory,
      caption:`${item.illustrated ? whole.config.cubName+' · ' : ''}${main} · ${item.date} · ${en ? 'For entertainment only' : '仅供娱乐'}`,
      notice: ENTERTAINMENT_NOTICE, code: codeSlot()
    }
  }
  function escapeText(text) {
    return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  }
  function cardHtml(design,item,lang) {
    const {tint,mark,motif,src,band,accessory,caption,tags,colorGroup,speciesName,mbtiTag,notice,code,text}=details(design,item,lang)
    const pendant=tags.find(t=>t.category==='hobby' && t.symbol)
    const codeHtml = code.mode === 'image'
      ? `<span class="card-code" style="position:absolute;left:4%;top:3%;width:17%;aspect-ratio:1;background:#fff;border:2px solid #E7DCCB;border-radius:12px;display:flex;align-items:center;justify-content:center;overflow:hidden"><img src="${code.src}" alt="小程序码" style="width:100%;height:100%;object-fit:contain"></span>`
      : `<span class="card-code card-code-placeholder" style="position:absolute;left:4%;top:3%;width:17%;aspect-ratio:0.82;background:#fff;border:2px dashed #C9B896;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px;box-sizing:border-box"><img src="${src}" alt="" style="width:62%;aspect-ratio:1;object-fit:cover;border-radius:8px"><i style="font-style:normal;font-size:10px;line-height:1.25;color:#8A7B8C;text-align:center">${QR_PLACEHOLDER_TEXT}</i></span>`
    return `<div class="statecard" style="--tint:${tint};position:relative">
      ${codeHtml}
      ${positions.map(([x,y])=>`<span class="motif" style="left:${x}%;top:${y}%">${motif}</span>`).join('')}
      <img class="cardpose" src="${src}" alt="${speciesName}">
      <span class="rabbit-band" style="background:${band}"></span>
      ${mbtiTag?`<span class="card-mbti" style="--mbti-color:${mbtiTag.color}" aria-label="MBTI 徽章 ${mbtiTag.label}">${mbtiTag.label}</span>`:''}
      ${accessory?`<span class="card-accessory" aria-label="${accessory.name}">${accessory.mark}</span>`:''}
      ${colorGroup?`<span class="colorband" style="background:${colorGroup}"></span>`:''}
      ${pendant?`<span class="pendant">${pendant.symbol}</span>`:''}
      <b>${escapeText(text)}</b>${tags.map(t=>`<span class="tagchip">${t.label}</span>`).join('')}<small>${escapeText(caption)}</small><small class="card-notice">${escapeText(notice)}</small>
      ${mark?`<span class="sticker-mark">${mark}</span>`:''}
    </div>`
  }
  async function loadImage(src) {
    const img = new Image()
    img.src = src
    await img.decode()
    return img
  }
  async function output(design,item,share,lang) {
    const {tint,mark,motif,src,band,accessory,caption,tags,mbtiTag,notice,code,text}=details(design,item,lang)
    const img = await loadImage(src)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 1024
    const ctx = canvas.getContext('2d')
    ctx.fillStyle=tint
    ctx.fillRect(0,0,1024,1024)
    ctx.fillStyle='white'
    ctx.beginPath()
    ctx.roundRect(48,48,928,928,80)
    ctx.fill()
    const fonts='"Yuanti SC","PingFang SC","Microsoft YaHei",sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.save()
    ctx.globalAlpha=0.18
    ctx.fillStyle='#8B7CF0'
    ctx.font='96px '+fonts
    for (const [x,y] of positions) ctx.fillText(motif,x*10.24,y*10.24)
    ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(194,84,636,636,64)
    ctx.clip()
    ctx.drawImage(img,194,84,636,636)
    ctx.restore()
    ctx.fillStyle=band
    ctx.fillRect(48,720,928,18)
    if (accessory) {
      ctx.font='72px '+fonts
      ctx.fillText(accessory.mark,896,632)
    }
    if (mbtiTag) {
      ctx.font='bold 40px '+fonts
      const w=ctx.measureText(mbtiTag.label).width+48
      ctx.fillStyle=mbtiTag.color
      ctx.beginPath()
      ctx.roundRect(214,628,w,64,32)
      ctx.fill()
      ctx.fillStyle='#FFFFFF'
      ctx.fillText(mbtiTag.label,214+w/2,662,w-16)
    }
    // 小程序码位 (固定左上): 有码图画码图, 无码图画占位框+宠物小图+引导字样, 不伪造真码。
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(72,72,150,code.mode === 'image' ? 150 : 184,20)
    ctx.fillStyle='#FFFFFF'
    ctx.fill()
    ctx.lineWidth=3
    ctx.strokeStyle='#C9B896'
    if (code.mode === 'placeholder') ctx.setLineDash([10,8])
    ctx.stroke()
    ctx.clip()
    if (code.mode === 'image') {
      try { ctx.drawImage(await loadImage(code.src),78,78,138,138) } catch { ctx.drawImage(img,78,78,138,138) }
    } else {
      // 宠物小图用路径画一只小宠物图标 (不另加载图片, 保持整图绘制次数口径)。
      ctx.fillStyle=tint
      ctx.beginPath(); ctx.ellipse(122,102,13,30,-0.35,0,Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.ellipse(172,102,13,30,0.35,0,Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(147,140,42,0,Math.PI*2); ctx.fill()
      ctx.fillStyle='#3D2C3F'
      ctx.beginPath(); ctx.arc(132,136,5,0,Math.PI*2); ctx.fill()
      ctx.beginPath(); ctx.arc(162,136,5,0,Math.PI*2); ctx.fill()
      ctx.font='20px '+fonts
      ctx.fillText('ω',147,156,30)
      ctx.fillStyle='#8A7B8C'
      ctx.font='22px '+fonts
      ctx.fillText('扫码看 TA',147,206,140)
      ctx.fillText('今天的状态',147,234,140)
    }
    ctx.restore()
    ctx.fillStyle='#3D2C3F'
    ctx.font='bold 64px '+fonts
    ctx.fillText(text,512,790,880)
    ctx.fillStyle='#8A7B8C'
    ctx.font='36px '+fonts
    ctx.fillText(caption,512,858,880)
    if (tags.length) ctx.fillText(tags.map(t=>t.label).join(' · '),512,906,880)
    ctx.font='24px '+fonts
    ctx.fillText(notice,512,958,920)
    if (mark) {
      ctx.fillStyle='#FF7D9C'
      ctx.font='80px '+fonts
      ctx.fillText(mark,896,132)
    }
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
    if (!blob) throw Error('生成图片失败')
    const name = item.date+'-'+DailyAvatar.states.getState(item.stateId).zh+'.png'
    if (share && navigator.share && navigator.canShare) {
      try {
        const files = [new File([blob],name,{type:blob.type})]
        if (navigator.canShare({files})) {
          await navigator.share({files,text})
          return
        }
      } catch (e) {
        if (e.name === 'AbortError') return
      }
    }
    download(blob,name)
    if (share) return '已下载 PNG，可手动分享'
  }
  return {cardHtml,output,download}
})()
