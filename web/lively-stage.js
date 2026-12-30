;(function () {
  // 灵动舞台(Web canvas 渲染器):消费 shared/lively.js 引擎的通道值画分层图,
  // 替换旧 GIF 待机/兔专用分层待机。图层:母图(自带奶油底)/ 签名件层
  // (idle/<layer>.png,绕自身根部枢轴小角旋转+微平移,弹簧值来自引擎)/
  // 眼贴片(睁眼压缩 + 闭眼贴片渐入,blink 对齐物种用真闭眼帧,其余纯压缩)。
  // 被戳/照料/表情由引擎反应链驱动(poke/care/expr),首反馈在事件栈内直画。
  const commonJS = typeof module !== 'undefined' && module.exports
  const lively = commonJS ? require('../shared/lively') : globalThis.DailyAvatar.lively
  const livelyConfig = commonJS ? require('../shared/lively_config') : globalThis.DailyAvatar.livelyConfig
  const facets = commonJS ? require('../shared/facets') : globalThis.DailyAvatar.facets
  const species = commonJS ? require('../shared/species') : globalThis.DailyAvatar.species
  const SIZE = 512

  function cornerColor(img) {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 8
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 8, 8)
      const d = x.getImageData(0, 0, 8, 8).data
      let r = 0, g = 0, b = 0, n = 0
      for (const [px, py] of [[0, 0], [7, 0], [0, 7], [7, 7]]) {
        const i = (py * 8 + px) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++
      }
      return `rgb(${r / n | 0},${g / n | 0},${b / n | 0})`
    } catch { return '#faf3e7' }
  }

  function makePatch(img, box) {
    const c = document.createElement('canvas'); c.width = box.w; c.height = box.h
    c.getContext('2d').drawImage(img, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h)
    return c
  }

  function mount(root, speciesId) {
    const cfg = livelyConfig.get(speciesId)
    const canvas = root.querySelector('canvas')
    const backup = root.querySelector('.rabbit-backup')
    if (!cfg || !canvas) return null
    const sp = species.get(speciesId)
    // SX-07 den 模式(波十八):舞台内有成品图(.den-visual 且 data-den-visual)
    // 时,主视觉是那张「一只一图」成品图,本舞台退为互动层——整幅成品图由
    // 引擎通道驱动微动(呼吸/戳压/转头同变换),prop 道具层照常叠加;
    // 成品图加载失败则回落下面的分层宠物舞台,不丢互动。
    const denImg = root.querySelector('.den-visual')
    const denMode = !!(root.dataset.denVisual && denImg && denImg.getAttribute('src'))
    const rootDir = cfg.assetRoot || speciesId
    const path = f => `../assets/${rootDir}/${f}`
    // 多面谱:按当前时段算这只现在是哪一面,招牌面传 NEUTRAL(本来的
    // 样子),反差面才带它自己的 stage 参数——常态不许装沉稳。
    const facet = facets.facetFor(speciesId, { hour: new Date().getHours(), interaction: 'life' })
    const engine = lively.create({ ...cfg, id: speciesId, facet, demeanor: facets.stageFor(speciesId, facet) })
    const images = {}
    let ctx = null, raf = null, ready = false, disposed = false, pendingPoke = false
    let bg = '#faf3e7'
    const origin = performance.now()
    const now = () => (performance.now() - origin) / 1000
    let lastT = 0
    const frameTimes = []

    function fallback() {
      if (disposed || root.dataset.mode === 'gif' || root.dataset.mode === 'static') return
      if (raf != null) cancelAnimationFrame(raf)
      ctx = null
      canvas.hidden = true
      root.dataset.mode = 'gif'
      if (backup) {
        backup.onerror = () => { backup.onerror = null; root.dataset.mode = 'static'; backup.src = path(sp.full) }
        backup.src = path(sp.idle.gif)
        backup.hidden = false
      }
    }
    function load(key, file) {
      return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => { images[key] = image; resolve() }
        image.onerror = reject
        image.src = path(file)
      })
    }

    function loadUrl(key, url) {
      return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => { images[key] = image; resolve() }
        image.onerror = reject
        image.src = url
      })
    }

    // 眼贴片几何(源图 512 口径)
    const eyes = cfg.eyes.map(e => {
      const cx = e.cx * SIZE, cy = e.cy * SIZE
      const pw = Math.round(e.w * SIZE * 2.0), ph = Math.round(e.h * SIZE * 2.3)
      return { cx, cy, pw, ph, x: Math.round(cx - pw / 2), y: Math.round(cy - ph / 2) }
    })
    let patches = null
    function buildPatches() {
      patches = eyes.map(e => ({
        fur: makePatch(images.base, { x: e.x, y: e.y - e.ph, w: e.pw, h: e.ph }),
        open: makePatch(images.base, { x: e.x, y: e.y, w: e.pw, h: e.ph }),
        closed: cfg.blinkAligned && images.blink ? makePatch(images.blink, { x: e.x, y: e.y, w: e.pw, h: e.ph }) : null,
        scratch: document.createElement('canvas')
      }))
      for (const p of patches) { p.scratch.width = p.open.width; p.scratch.height = p.open.height }
    }
    function drawEye(x, e, p, f) {
      const { pw, ph } = e
      const s = p.scratch, sx2 = s.getContext('2d')
      sx2.clearRect(0, 0, pw, ph)
      sx2.drawImage(p.fur, 0, 0)
      // 睁眼贴片纵向压缩(锚 62%),widen 时等比放大
      // [眨眼中间态修复 2026-12-29] 轻压(1-0.20·lid) + 闭眼贴片 α=lid 全程线性渐入,与离线引擎同口径
      const comp = 1 - 0.20 * f.lid
      const nh = Math.max(4, ph * comp * f.widen), nw = pw * f.widen
      sx2.drawImage(p.open, -(nw - pw) / 2, ph * 0.62 - nh * 0.62, nw, nh)
      if (p.closed && f.lid > 0) {
        const a = Math.min(1, Math.max(0, f.lid))
        sx2.globalAlpha = a
        sx2.drawImage(p.closed, 0, 0)
        sx2.globalAlpha = 1
      }
      // 羽化:径向渐隐 alpha(用 destination-in 渐变近似样张的圆角羽化掩膜)
      sx2.globalCompositeOperation = 'destination-in'
      const grad = sx2.createRadialGradient(pw / 2, ph / 2, Math.min(pw, ph) * 0.30, pw / 2, ph / 2, Math.max(pw, ph) * 0.62)
      grad.addColorStop(0, 'rgba(0,0,0,1)'); grad.addColorStop(1, 'rgba(0,0,0,0)')
      sx2.fillStyle = grad; sx2.fillRect(0, 0, pw, ph)
      sx2.globalCompositeOperation = 'source-over'
      x.drawImage(s, e.x + f.gazeX, e.y + f.gazeY)
    }

    function draw(f) {
      const x = ctx
      if (denMode && images.den) {
        // 互动层口径:成品图整幅同变换(宠物与场景同光同色不拆层),
        // 戳/照料的身体通道(sx/sy/rot/tx/ty)作用于整幅图;眼/签名等
        // 分层通道在 den 模式不消费(图已是成品),prop 道具层在下方共用段。
        x.clearRect(0, 0, SIZE, SIZE)
        x.save()
        x.translate(SIZE / 2, SIZE * 0.885)
        x.scale(f.sx, f.sy)
        x.rotate(f.rot * Math.PI / 180)
        x.translate(-SIZE / 2 + f.tx, -SIZE * 0.885 + f.ty)
        x.drawImage(images.den, 0, 0, SIZE, SIZE)
        x.restore()
      } else {
      x.fillStyle = bg; x.fillRect(0, 0, SIZE, SIZE)
      // 接地阴影
      x.save()
      x.fillStyle = 'rgba(96,78,60,0.20)'
      x.beginPath(); x.ellipse(SIZE / 2, SIZE * 0.972, SIZE * 0.262 * f.sx, SIZE * 0.020, 0, 0, 2 * Math.PI); x.fill()
      x.restore()
      x.save()
      x.translate(SIZE / 2, SIZE * 0.885)
      x.scale(f.sx, f.sy)
      x.rotate(f.rot * Math.PI / 180)
      x.translate(-SIZE / 2 + f.tx, -SIZE * 0.885 + f.ty)
      x.drawImage(images.base, 0, 0, SIZE, SIZE)
      // 签名件:绕其 alpha 包围盒底边中点小角旋转 + 弹簧平移(滞后摆动)
      if (images.sig && images.sigBox) {
        const b = images.sigBox
        x.save()
        x.translate(b.cx, b.bottom)
        x.rotate((f.sigDx * 0.14) * Math.PI / 180)
        x.translate(-b.cx + f.sigDx * 0.55, -b.bottom)
        x.drawImage(images.sig, 0, 0, SIZE, SIZE)
        x.restore()
      }
      for (let i = 0; i < eyes.length; i++) drawEye(x, eyes[i], patches[i], f)
      if (f.mouth > 0.01 && cfg.hasMouth) {
        const mx = (eyes[0].cx + eyes[eyes.length - 1].cx) / 2
        const sep = Math.abs(eyes[eyes.length - 1].cx - eyes[0].cx)
        const my = eyes[0].cy + sep * 0.55
        x.save()
        x.globalAlpha = f.mouth
        x.fillStyle = '#4a3428'
        x.beginPath(); x.ellipse(mx, my, SIZE * 0.020, SIZE * 0.028, 0, 0, 2 * Math.PI); x.fill()
        x.restore()
      }
      // 睡眠姿势(修复波三):入睡后同变换内渐入睡眠姿势母图(逐物种
      // masters/sleep.png,闭眼睡姿),盖住待机眼贴片;醒来随 sleepAmt
      // 衰减渐出,回引擎的惺忪段。无睡眠资产的角色只走引擎闭眼+慢呼吸。
      if (images.sleep && f.sleeping > 0.02) {
        x.save()
        x.globalAlpha = Math.min(1, Math.max(0, (f.sleeping - 0.3) / 0.5))
        x.drawImage(images.sleep, 0, 0, SIZE, SIZE)
        x.restore()
      }
      x.restore()
      }
      // 陪玩道具(引擎 prop 通道,画布坐标,不随身体变换):追点点的光点、
      // 抛接球的球;躲猫猫无道具,靠身体下沉探头。
      if (f.prop && f.prop.alpha > 0.01) {
        const p = f.prop
        x.save()
        x.globalAlpha = Math.min(1, p.alpha)
        if (p.kind === 'dot') {
          const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2.6)
          g.addColorStop(0, 'rgba(255,236,170,0.95)')
          g.addColorStop(0.35, 'rgba(255,179,64,0.75)')
          g.addColorStop(1, 'rgba(255,179,64,0)')
          x.fillStyle = g
          x.beginPath(); x.arc(p.x, p.y, p.r * 2.6, 0, 2 * Math.PI); x.fill()
          x.fillStyle = '#fff3c4'
          x.beginPath(); x.arc(p.x, p.y, p.r * 0.55, 0, 2 * Math.PI); x.fill()
        } else if (p.kind === 'ball') {
          x.fillStyle = 'rgba(96,78,60,0.18)'
          x.beginPath(); x.ellipse(p.x, SIZE * 0.972, p.r * 0.9, p.r * 0.22, 0, 0, 2 * Math.PI); x.fill()
          x.fillStyle = '#e2574c'
          x.beginPath(); x.arc(p.x, p.y, p.r, 0, 2 * Math.PI); x.fill()
          x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 2.4
          x.beginPath(); x.arc(p.x, p.y, p.r * 0.62, Math.PI * 0.15, Math.PI * 0.85); x.stroke()
          x.beginPath(); x.arc(p.x, p.y, p.r * 0.62, Math.PI * 1.15, Math.PI * 1.85); x.stroke()
          x.fillStyle = 'rgba(255,255,255,0.5)'
          x.beginPath(); x.arc(p.x - p.r * 0.34, p.y - p.r * 0.38, p.r * 0.20, 0, 2 * Math.PI); x.fill()
        }
        x.restore()
      }
      root.dataset.motion = f.sleeping > 0.6 ? 'sleep' : f.reacting || (f.micro ? 'micro-' + f.micro : 'idle')
    }
    function paint() {
      lastPaint = performance.now()
      const t = now()
      const dt = Math.min(0.05, t - lastT || 0.016); lastT = t
      const t0 = performance.now()
      draw(engine.sample(t, dt))
      frameTimes.push(performance.now() - t0)
      if (frameTimes.length > 240) frameTimes.shift()
      root.dataset.frameMs = (frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length).toFixed(2)
    }
    // 暂停门:舞台离屏(IntersectionObserver)或页面切后台(visibilitychange)时
    // 停 rAF,不再逐帧重绘 512x512 画布;回到视口/前台自动续跑。
    // 引擎时间是墙钟,paint 的 dt 已钳 0.05,恢复不会跳变。
    let ioHidden = false, docHidden = false
    const suspended = () => ioHidden || docHidden
    // 待机帧率上限 60fps(2026-12-28 流畅度波由 30 提升):引擎按墙钟连续
    // 采样,30fps 上限时帧间跳变肉眼可见;单帧 draw 约 5ms 占 60fps 帧预算
    // 约三成,离屏/后台暂停门保留,浪费只在不可见时发生、已被门挡住。
    // 被戳/照料/表情走 paint() 直画,不经 tick,首反馈不受上限影响。
    let lastPaint = 0
    function tick() {
      if (disposed || !ctx) return
      if (suspended()) { raf = null; return }
      try {
        if (performance.now() - lastPaint >= 16.7) paint()
        raf = requestAnimationFrame(tick)
      } catch { fallback() }
    }
    function resume() { if (!disposed && ctx && ready && raf == null && !suspended()) tick() }
    let io = null
    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver(es => { for (const e of es) ioHidden = !e.isIntersecting; resume() }, { threshold: 0.02 })
      io.observe(root)
    }
    const onVis = () => { docHidden = !!document.hidden; resume() }
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVis)
    function poke() {
      if (disposed || !ctx) return
      if (!ready) { pendingPoke = true; return }
      engine.poke(now()); paint() // 事件栈内直画首反馈,不等 RAF
    }
    function pointer(event) { if (event.isPrimary !== false && event.button === 0) poke() }
    function click(event) { if (!event.detail || !('PointerEvent' in window)) poke() }
    root.addEventListener('pointerdown', pointer)
    root.addEventListener('click', click)
    canvas.addEventListener('contextlost', fallback)
    try { ctx = canvas.getContext('2d') } catch { ctx = null }
    // 画布实际位图降到 384(显示宽约 350-420px,软质插画无感):512 口径几何
    // 全部经一次 setTransform 缩放,draw 路径不改;栅格像素量降 44%。
    if (ctx) { const R = 384; canvas.width = R; canvas.height = R; ctx.setTransform(R / SIZE, 0, 0, R / SIZE, 0, 0) }
    if (!ctx || typeof requestAnimationFrame !== 'function') fallback()
    else if (denMode) {
      loadUrl('den', denImg.getAttribute('src')).then(() => {
        if (disposed || !ctx) return
        ready = true
        if (pendingPoke) engine.poke(now())
        root.dataset.mode = 'den'
        tick()
      }).catch(() => { startLayered() })
    } else startLayered()
    function startLayered() {
      const jobs = [load('base', 'masters/base_full.png'), load('sig', 'idle/' + cfg.sigLayer).catch(() => { images.sig = null }),
        load('sleep', 'masters/sleep.png').catch(() => { images.sleep = null })]
      if (cfg.blinkAligned) jobs.push(load('blink', 'masters/blink.png').catch(() => { images.blink = null }))
      Promise.all(jobs).then(() => {
        if (disposed || !ctx) return
        bg = cornerColor(images.base)
        // 签名层 alpha 包围盒(枢轴用)
        if (images.sig) {
          try {
            const c = document.createElement('canvas'); c.width = c.height = SIZE
            const cx2 = c.getContext('2d'); cx2.drawImage(images.sig, 0, 0, SIZE, SIZE)
            const d = cx2.getImageData(0, 0, SIZE, SIZE).data
            let x0 = SIZE, x1 = 0, y1 = 0
            for (let yy = 0; yy < SIZE; yy++) for (let xx = 0; xx < SIZE; xx++) {
              if (d[(yy * SIZE + xx) * 4 + 3] > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy > y1) y1 = yy }
            }
            if (x1 > x0) images.sigBox = { cx: (x0 + x1) / 2, bottom: y1 }
          } catch { images.sigBox = null }
        }
        buildPatches()
        ready = true
        if (pendingPoke) engine.poke(now())
        root.dataset.mode = 'canvas'
        tick()
      }).catch(fallback)
    }
    return {
      poke,
      // 睡眠态入口:页面把 autolife 此刻活动 kind 交进来(kind==='sleep'
      // 入睡,其余值/空=醒来走惺忪段),引擎与睡眠姿势层据此切换。
      setActivity(kind) { if (!disposed) engine.setActivity(kind || null, now()) },
      care(id) { if (ready && !disposed) { engine.care(now()); paint() } },
      play(variant) { if (ready && !disposed) { engine.play(variant, now()); paint() } },
      expr() { if (ready && !disposed) { engine.expr(now()); paint() } },
      destroy() {
        disposed = true
        if (raf != null) cancelAnimationFrame(raf)
        io?.disconnect()
        if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', onVis)
        root.removeEventListener('pointerdown', pointer)
        root.removeEventListener('click', click)
        canvas.removeEventListener('contextlost', fallback)
      }
    }
  }
  const api = { mount }
  if (commonJS) module.exports = api
  else globalThis.DailyAvatar.livelyStage = api
})()
