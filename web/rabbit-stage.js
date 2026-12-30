;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const rabbit = commonJS ? require('../shared/rabbit') : globalThis.DailyAvatar.rabbit
  const { params: p, follow, webPath } = rabbit
  const size = 512
  const fade = p.state_transition_ms
  const microMs = 1600
  const inhale = Number(p.breath_in_out.split(':')[0]) / 100
  const clamp = n => Math.max(0, Math.min(1, n))
  const ease = n => (1 - Math.cos(Math.PI * clamp(n))) / 2

  function breath(phase) {
    const amount = phase < inhale ? ease(phase / inhale) : 1 - ease((phase - inhale) / (1 - inhale))
    return 1 + (2 * amount - 1) * p.breath_amplitude_pct / 100
  }
  function blink(dt) {
    const { close, hold, open } = p.blink_ms
    if (dt < close) return ease(dt / close)
    return 1 - ease((dt - close - hold) / open)
  }
  function squash(dt) {
    // 触点这一帧即达压缩位，随后轻微过冲再收稳。
    const t = clamp(dt / p.squash_ms)
    const k = (1 - t) * Math.cos(t * Math.PI)
    return { sx: 1 + (p.squash_sx - 1) * k, sy: 1 + (p.squash_sy - 1) * k }
  }
  function envelope(dt, duration) {
    return ease(Math.min(dt, duration - dt) / fade)
  }

  // 各通道以毫秒独立推进。触摸只接管短反应，不重置呼吸/眨眼等时钟。
  function timeline(random = Math.random) {
    const range = ([lo, hi]) => lo + random() * (hi - lo)
    const cycle = () => p.breath_cycle_ms * (1 + (random() * 2 - 1) * p.breath_jitter_pct / 100)
    let period = cycle(), start = -random() * period
    let nextBlink = 500 + random() * 2400, blinkAt = -Infinity
    let nextMicro = range(p.micro_interval_s) * 1000, lastMicro, microAt, microStop
    let pokeAt = -Infinity
    const gaze = { next: range(follow.gaze_hold_ms), from: 0, to: 0, at: -Infinity }
    const weight = { next: range(p.gravity_interval_s) * 1000, from: 0, to: 0, at: -Infinity }

    function move(track, t, duration, wait) {
      track.at = t
      track.from = track.to
      track.to = random() * 2 - 1
      track.duration = duration
      track.next = t + wait
    }
    function interpolate(track, dt, duration) {
      if (!track.duration) return 0
      return track.from + (track.to - track.from) * ease(dt / duration)
    }
    function ear(track, dt, duration) {
      // 新跳视可以早于上一次耳尖收稳。等延迟到期才交接目标，保留前一段的收稳帧。
      const late = dt - p.follow_delay_ms
      if (track.duration && late >= 0 && track.follow?.at !== track.at) {
        track.follow = { at: track.at, from: track.from, to: track.to, duration, settle: 0 }
      }
      const leg = track.follow
      if (!leg) return 0
      const elapsed = late + (track.at - leg.at)
      const value = interpolate(leg, elapsed, leg.duration)
      if (elapsed < leg.duration || leg.settle >= 3) return value
      return value + (leg.to - leg.from) * [0.08, -0.025, 0][leg.settle++]
    }
    function interrupt(t) {
      if (microStop === undefined) microStop = t
    }
    function sample(t, caring = false) {
      while (t >= start + period) {
        start += period
        period = cycle()
      }
      while (t >= nextBlink) {
        blinkAt = nextBlink
        nextBlink += range(p.blink_interval_ms)
      }
      if (t >= gaze.next) {
        const jump = range(follow.saccade_ms)
        move(gaze, t, jump, jump + range(follow.gaze_hold_ms))
      }
      if (t >= weight.next) move(weight, t, 1300, range(p.gravity_interval_s) * 1000)
      const dt = t - gaze.at
      const headTime = dt - p.eye_before_head_ms
      const headDuration = gaze.duration + 60
      const shift = 2.4 * interpolate(weight, t - weight.at, weight.duration)
        + 0.6 * interpolate(gaze, headTime, headDuration)
      const target = 0.72 * ear(weight, t - weight.at, weight.duration)
        + 0.28 * ear(gaze, headTime, headDuration)
      const angle = Math.max(-1, Math.min(1, target)) * follow.angle_deg_max

      if (t >= nextMicro) {
        // 触摸占用时跳过本次，不在回待机的第一帧补播。
        if (!caring && t - pokeAt >= p.squash_ms) {
          const pool = rabbit.micro.filter(a => a !== lastMicro)
          lastMicro = pool[Math.floor(random() * pool.length)]
          microAt = t
          microStop = undefined
        }
        nextMicro = t + range(p.micro_interval_s) * 1000
      }
      const alpha = lastMicro ? envelope(t - microAt, microMs) : 0
      return { scale: breath((t - start) / period), blink: blink(t - blinkAt),
        eye: interpolate(gaze, dt, gaze.duration), shift, angle,
        ...squash(t - pokeAt), micro: lastMicro, alpha: microStop === undefined ? alpha : alpha * (1 - ease((t - microStop) / fade)) }
    }
    return { sample, interrupt, poke(t) { pokeAt = t; interrupt(t) } }
  }

  function draw(ctx, images, frame) {
    const { body, full, ear, blink } = images
    const { scale, sx, sy, shift, angle, eye, alpha, micro } = frame
    ctx.fillStyle = '#fcf1e4'
    ctx.fillRect(0, 0, size, size)
    ctx.save()
    ctx.translate(size / 2, size)
    ctx.scale(sx, sy)
    ctx.translate(-size / 2, -size)
    ctx.save()
    // 水平剪切的位移从顶部最多 3px 递减至底边 0，呼吸同样以底边为支点。
    ctx.transform(1, 0, -shift / size, scale, shift, size * (1 - scale))
    ctx.drawImage(body, 0, 0)
    // 身体的留空比耳层的羽化边稍宽，用中性母图局部补齐耳根、脸颊接缝。
    ctx.drawImage(full, 138, 96, 126, 200, 138, 96, 126, 200)
    ctx.save()
    ctx.translate(210, 158)
    ctx.rotate(angle * Math.PI / 180)
    ctx.translate(-210, -158)
    ctx.drawImage(full, 28, 92, 114, 177, 28, 92, 114, 177)
    ctx.drawImage(ear, 0, 0)
    ctx.restore()
    // 耳层下缘也包含脸颊。渐进恢复静止的脸部轮廓，避免跟随时出现双边。
    for (let i = 0; i < 8; i++) {
      const x = 119 + 3*i, y = 218 + 3*i
      ctx.globalAlpha = 1 / (8 - i)
      ctx.drawImage(full, x, y, 110, 62, x, y, 110, 62)
    }

    // 眼层单独跳视。blink_layer 是整幅闭眼稿，只在眼眶内交叉淡化，保留勺耳控制权。
    for (const x of [206, 312]) {
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(x, 267, 23, 25, 0, 0, 2 * Math.PI)
      ctx.clip()
      ctx.drawImage(full, eye * 1.5, 0)
      ctx.restore()
      if (frame.blink) {
        ctx.save()
        // U05：下睑参与 15% 暂映射为闭眼层整体上移 2px，未测独立下睑行程。
        // 母图脸颊的明暗略有差异。逐圈羽化，叠加后的中心透明度恰为眨眼曲线值。
        const rings = 8
        for (let i = 0; i < rings; i++) {
          ctx.beginPath()
          ctx.ellipse(x, 267, 34 - 2*i, 36 - 2*i, 0, 0, 2 * Math.PI)
          ctx.clip()
          ctx.globalAlpha = frame.blink / (rings - i * frame.blink)
          ctx.drawImage(blink, 0, -2 * frame.blink)
        }
        ctx.restore()
      }
    }
    ctx.restore()
    if (alpha && images[micro.id]) {
      ctx.globalAlpha = alpha
      ctx.drawImage(images[micro.id], 0, 0)
    }
    ctx.restore()
  }

  function mount(root) {
    const canvas = root.querySelector('canvas')
    const backup = root.querySelector('.rabbit-backup')
    const ornament = root.querySelector('.rabbit-ornament')
    const motion = timeline()
    const images = {}
    let ctx, raf, ready = false, disposed = false, pendingPoke = false
    let careImage, careStart, careEnd, careTimer
    const origin = performance.now()
    const now = () => performance.now() - origin

    function fallback() {
      if (disposed || root.dataset.mode === 'gif' || root.dataset.mode === 'static') return
      if (raf != null) cancelAnimationFrame(raf)
      ctx = null
      if (careImage) careImage.style.opacity = 1
      canvas.hidden = true
      root.dataset.mode = 'gif'
      backup.onerror = () => {
        backup.onerror = null
        root.dataset.mode = 'static'
        backup.src = webPath(rabbit.full)
      }
      backup.src = webPath(rabbit.idle.gif)
      backup.hidden = false
    }
    function load(key, file) {
      return new Promise((resolve, reject) => {
        const image = new Image()
        image.onload = () => { images[key] = image; resolve() }
        image.onerror = reject
        image.src = webPath(file)
      })
    }
    function paint(t) {
      const f = motion.sample(t, !!careImage)
      draw(ctx, images, f)
      if (careImage && careStart !== undefined) {
        careImage.style.opacity = envelope(t - careStart, careEnd - careStart)
        careImage.style.transform = 'scale(' + f.sx + ',' + f.sy + ')'
      }
      if (ornament) ornament.style.opacity = careImage ? 0 : 1 - f.alpha
      root.dataset.motion = careImage ? careImage.dataset.action : f.alpha ? f.micro.id : 'idle'
    }
    // 暂停门(与 lively-stage 同口径):离屏/切后台停 rAF,回视口/前台续跑。
    let ioHidden = false, docHidden = false
    const suspended = () => ioHidden || docHidden
    function tick() {
      if (disposed || !ctx) return
      if (suspended()) { raf = null; return }
      try {
        paint(now())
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
    function stopCare() {
      clearTimeout(careTimer)
      careImage?.remove()
      careImage = null
      careStart = undefined
      if (ornament) ornament.style.opacity = 1
    }
    function care(id) {
      const action = rabbit.care.find(a => a.id === id)
      if (disposed || !action) return
      stopCare()
      pendingPoke = false
      motion.interrupt(now())
      // Canvas 的 drawImage(GIF) 可能只取首帧。让浏览器原生播放一轮，按加载完成计时。
      const image = careImage = new Image()
      image.className = 'rabbit-care'
      image.alt = action.name
      image.dataset.action = id
      image.onload = () => {
        if (disposed || careImage !== image) return
        careStart = now()
        careEnd = careStart + action.durationMs
        image.style.opacity = ctx && ready ? 0 : 1
        root.append(image)
        careTimer = setTimeout(stopCare, action.durationMs)
      }
      image.onerror = () => { if (image === careImage) stopCare() }
      image.src = webPath(action.gif)
    }
    function poke() {
      if (disposed || !ctx) return
      const t = now()
      if (careImage && careStart === undefined) stopCare()
      if (careImage && t + fade < careEnd) {
        careEnd = t + fade
        clearTimeout(careTimer)
        careTimer = setTimeout(stopCare, fade)
      }
      if (!ready) { pendingPoke = true; return }
      // 在事件栈内直接画压缩帧，不等下一次 RAF 或写入。
      motion.poke(t)
      paint(t)
    }
    function pointer(event) {
      if (event.isPrimary !== false && event.button === 0) poke()
    }
    function click(event) {
      if (!event.detail || !('PointerEvent' in window)) poke()
    }
    root.addEventListener('pointerdown', pointer)
    root.addEventListener('click', click)
    canvas.addEventListener('contextlost', fallback)
    try { ctx = canvas.getContext('2d') } catch { ctx = null }
    if (!ctx || typeof requestAnimationFrame !== 'function') fallback()
    else {
      const { body, ear, blink } = rabbit.idle
      Promise.all([load('body', body), load('ear', ear), load('blink', blink), load('full', rabbit.full)])
        .then(() => {
          if (disposed || !ctx) return
          ready = true
          if (pendingPoke) motion.poke(now())
          root.dataset.mode = 'canvas'
          tick()
          for (const a of rabbit.micro) load(a.id, a.master).catch(() => {})
        }).catch(fallback)
    }
    function destroy() {
      disposed = true
      stopCare()
      if (raf != null) cancelAnimationFrame(raf)
      io?.disconnect()
      if (typeof document !== 'undefined' && document.removeEventListener) document.removeEventListener('visibilitychange', onVis)
      backup.onerror = null
      root.removeEventListener('pointerdown', pointer)
      root.removeEventListener('click', click)
      canvas.removeEventListener('contextlost', fallback)
    }
    return { poke, care, destroy }
  }
  const api = { mount, timeline, breath, blink, squash, draw }
  if (commonJS) module.exports = api
  else globalThis.DailyAvatar.rabbitStage = api
})()
