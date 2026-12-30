const stickers = (() => {
  // 专辑跟随当前账号的物种：谁的宠物，就用谁的脸做表情。
  // 独立环境（无账号层）时回落折耳兔，保证专辑自身可独立渲染。
  const sp = () => {
    try {
      if (DailyAvatar.species && typeof data !== 'undefined') {
        return DailyAvatar.species.get(data.getIllustrated()?.libraryId)
      }
    } catch {}
    return DailyAvatar.rabbit
  }
  const current = () => sp().expressions.find(e => location.hash === '#/stickers/' + e.id)
  const button = (action, label, css = '') =>
    `<button class="${css}" data-do="sticker" data-value="${action}">${label}</button>`
  // 分组与排序：2026-12-29 表情语义对齐微信聊天波——按大众聊天使用频率分组，
  // 组内序由 species.expressions 的频率序决定；降级项 (album:'sub') 只进状态组、
  // 不占专辑主位 (留状态卡用)。对齐表正本 docs/shots_expr_align/DONE.md。
  const GROUPS = [
    { id:'daily', name:'常用组 · 天天用', ids:['agree','greeting','thanks','fist_salute','comfort_give','confused'] },
    { id:'reply', name:'接话组 · 有来有往', ids:['embarrassed','dismissive','comfort_seek','celebrate','proud','applause','cheer_on','spectate'] },
    { id:'close', name:'收尾组 · 收个尾', ids:['goodnight','lieflat','refuse'] },
    { id:'status', name:'状态组 · 状态卡常用', ids:['busywait'] }
  ]
  const groupOf = id => GROUPS.find(g => g.ids.includes(id))

  function tile({id, name, gif, tier, tierName, gifCheck}) {
    return `<a class="sticker-tile" href="#/stickers/${id}">
      <img src="${sp().webPath(gif)}" alt="" loading="lazy">
      <span class="sticker-tier ${tier}">${tierName}</span>
      <b>${name}</b>
      <small class="${gifCheck.passed ? 'check-ok' : 'check-error'}">${gifCheck.label}</small>
      <small>${gifCheck.dimensions}</small><small>${gifCheck.weight}</small>
    </a>`
  }

  function view() {
    const selected = current()
    const species = sp()
    if (!selected) return `<div class="between"><h1>${species.name}表情</h1><small>${species.expressions.length} 张 GIF</small></div>
      <p class="sticker-hint">点开一张，看静态大图、下载动图或逐帧看特效。专辑按聊天里怎么用分组。</p>
      ${GROUPS.map(g=>`<h2>${g.name}</h2><div class="sticker-grid">${species.expressions.filter(e=>groupOf(e.id)===g).map(tile).join('')}</div>`).join('')}`
    const { id, name, tierName, vertex, gifCheck } = selected
    const fx = species.fxExports[id]
    return `<div class="between"><a class="btn" href="#/stickers">‹ 专辑</a><h1>${name}</h1></div>
      <section class="sticker-detail">
        <img src="${species.webPath(vertex)}" alt="${name}静态顶点帧">
        <h2>${tierName} · 静态顶点帧</h2>
        <small>普通 GIF · ${gifCheck.dimensions} · ${gifCheck.weight}</small>
        ${gifCheck.passed ? button('download','下载普通 GIF','big primary') : '<p>文件自检未通过，暂不可下载。</p>'}
        <small>保存、添加或再发送后，图片可能变为静态。请在微信里自行确认。</small>
        <h2>使用反馈 <small>仅记录自报</small></h2>
        <div class="row">${button('saved','我已保存')}${button('added','我已添加')}${button('resent','我已再发送')}</div>
        <div aria-live="polite" id="sticker-note"></div>
      </section>
      <section class="sticker-detail">
        <h2>特效逐帧预览</h2>
        <p>${fx.format} 序列 · ${fx.size.join('×')} · ${fx.frames.length} 帧 · ${fx.fps} fps</p>
        <img id="fx-frame" src="${species.webPath(fx.frames[0])}" alt="${name}特效帧">
        <div class="row">${button('prev','上一帧')}
          <output id="fx-count">1 / ${fx.frames.length}</output>${button('next','下一帧')}</div>
      </section>`
  }

  const reports = {
    saved:'expression_saved_selfreport', added:'expression_added_selfreport', resent:'expression_resent_selfreport'
  }
  async function act(el, track, userId) {
    const selected = current()
    if (!selected || el.disabled) return
    const species = sp()
    const action = el.dataset.value
    const { id, gif, gifCheck } = selected
    const props = { source:'web', user_id:userId, expression_id:id }
    if (action === 'prev' || action === 'next') {
      const { frames } = species.fxExports[id]
      const image = document.querySelector('#fx-frame')
      const index = (Number(image.dataset.index || 0) + (action === 'next' ? 1 : -1) + frames.length) % frames.length
      image.dataset.index = index
      image.src = species.webPath(frames[index])
      document.querySelector('#fx-count').textContent = (index + 1) + ' / ' + frames.length
      return
    }
    const note = document.querySelector('#sticker-note')
    if (Object.hasOwn(reports, action)) {
      track(reports[action], props)
      note.textContent = '已记录你的自报。'
      return
    }
    if (action !== 'download' || !gifCheck.passed) return
    el.disabled = true
    try {
      const response = await fetch(species.webPath(gif))
      if (!response.ok) throw Error()
      const blob = await response.blob()
      if (blob.size !== gifCheck.bytes || !/^GIF8[79]a$/.test(await blob.slice(0,6).text())) throw Error()
      if (!('download' in HTMLAnchorElement.prototype)) throw Error()
      if (current() !== selected) return
      if (!cards.download(blob, id + '.gif')) throw Error()
      // 只知道浏览器已触发下载，无法核实是否保存到了设备。
      track('expression_exported', props)
      note.textContent = '已发起下载，请查看浏览器的下载记录。'
    } catch {
      note.textContent = '未能发起下载，请检查网络或更换浏览器后重试。'
    } finally {
      el.disabled = false
    }
  }
  return { view, act }
})()
