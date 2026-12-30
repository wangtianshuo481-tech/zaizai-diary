;(function () {
  // 灵动引擎(运行时正本):与 tools/lively_engine.py / DESIGN_LANGUAGE_V2.md 同构。
  // 通道:呼吸(基准 3.7s 逐周期 ±15% 抖动,吸呼 40:60)/ 重心摆 5.9s /
  // 签名件弹簧跟随(k=90,c=11,滞后 90–140ms)/ 事件眨眼(三段 110/40/190ms,
  // 非周期,含双连眨)/ 视线张望(眼先行、头晚 110ms)/ 小动作池(peek/sig/
  // bounce/look)/ 反应(触碰=微反应组合,见 TOUCH_PROFILES:视线先到→靠向
  // 触碰→过阻尼微沉→满足慢眨→签名件小抽动,禁弹簧弹跳;照料倾身 + 长闭眼
  // 笑 + 微沉,无弹跳;表情切换 ≥240ms 混合,禁跳帧)。
  // 本模块只算通道值,不碰渲染:渲染器(Web canvas / 小程序 canvas)按 frame
  // 值画分层图。frame 字段(单位:px @512 画布,渲染器按自身尺寸缩放):
  // {sx, sy, rot, tx, ty, lid, gazeX, gazeY, widen, sigDx, mouth, micro,
  //  prop} —— prop 为陪玩专属反应的道具通道 {kind:'dot'|'ball', x, y, r,
  //  alpha}(512 画布口径),无道具时为 null;陪玩三玩法 chase/catch/hide
  //  各有独立动作编排(追光点扑/抛接球/躲猫猫探头),不再共用 care 反应。
  const BREATH_CYCLES = [3.9, 3.3, 4.1, 3.8]
  const BOUNDS = [0]
  for (const c of BREATH_CYCLES) BOUNDS.push(BOUNDS[BOUNDS.length - 1] + c)
  const easeInOut = x => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(Math.max(x, 0), 1))
  const easeOut = x => { x = Math.min(Math.max(x, 0), 1); return 1 - (1 - x) ** 3 }
  const easeIn = x => { x = Math.min(Math.max(x, 0), 1); return x * x }

  function breathValue(t) {
    const tt = t % BOUNDS[BOUNDS.length - 1]
    for (let i = 0; i < BREATH_CYCLES.length; i++) {
      if (tt < BOUNDS[i + 1]) {
        const p = (tt - BOUNDS[i]) / BREATH_CYCLES[i]
        return p < 0.4 ? easeInOut(p / 0.4) : 1 - easeInOut((p - 0.4) / 0.6)
      }
    }
    return 0
  }
  // [眨眼中间态修复 2026-12-29] 闭眼曲线 u^0.9(110ms 内均匀过 1/4、1/2、3/4),睁开 easeInOut(190ms 均匀渐开)
  const easeLidClose = x => { x = Math.min(Math.max(x, 0), 1); return x ** 0.9 }
  function blinkLid(t, events) {
    let lid = 0
    for (const [s, c, h, o] of events) {
      if (s <= t && t < s + c) lid = Math.max(lid, easeLidClose((t - s) / c))
      else if (s + c <= t && t < s + c + h) lid = 1
      else if (s + c + h <= t && t < s + c + h + o) lid = Math.max(lid, 1 - easeInOut((t - s - c - h) / o))
    }
    return lid
  }
  function track(t, keys, eases) {
    if (t <= keys[0][0]) return keys[0][1]
    for (let i = 0; i < keys.length - 1; i++) {
      const [t0, v0] = keys[i]; const [t1, v1] = keys[i + 1]
      if (t0 <= t && t < t1) {
        const u = (t - t0) / (t1 - t0)
        const ez = (eases || {})[i] || 'io'
        const e = ez === 'io' ? easeInOut(u) : ez === 'o' ? easeOut(u) : ez === 'i' ? easeIn(u) : u
        return v0 + (v1 - v0) * e
      }
    }
    return keys[keys.length - 1][1]
  }
  class Spring {
    constructor(x = 0, k = 120, c = 12) { this.x = x; this.v = 0; this.k = k; this.c = c }
    step(target, dt) {
      for (let i = 0; i < 4; i++) {
        const h = dt / 4
        this.v += (this.k * (target - this.x) - this.c * this.v) * h
        this.x += this.v * h
      }
      return this.x
    }
    impulse(v) { this.v += v }
  }

  // 确定性事件表:与 Python idle_events 同规则(眨眼非周期、张望、小动作池)。
  function mulberry(seed) {
    let a = seed >>> 0
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0
      let t = Math.imul(a ^ a >>> 15, 1 | a)
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t
      return ((t ^ t >>> 14) >>> 0) / 4294967296
    }
  }
  function idleEvents(seed) {
    const rng = mulberry(seed * 7919 + 13)
    const uni = (a, b) => a + rng() * (b - a)
    const blinks = []
    let t = uni(1.2, 2.0)
    for (let i = 0; i < 4; i++) {
      blinks.push([+t.toFixed(2), 0.133, 0.04, 0.20])
      if (i === 1) blinks.push([+(t + 0.38).toFixed(2), 0.133, 0.03, 0.20])
      t += uni(2.1, 3.4)
    }
    const gazes = []
    let gt = uni(3.0, 4.2)
    for (let i = 0; i < 2; i++) {
      gazes.push([+gt.toFixed(2), [-6, -5, 5, 6][Math.floor(rng() * 4)], [-1, 0, 2][Math.floor(rng() * 3)]])
      gt += uni(4.6, 5.4)
    }
    const pool = ['peek', 'sig', 'bounce', 'look']
    const picks = []
    while (picks.length < 2) { const p = pool[Math.floor(rng() * 4)]; if (!picks.includes(p)) picks.push(p) }
    const micros = []
    let mt = uni(2.8, 3.8)
    for (const p of picks) { micros.push([+mt.toFixed(2), p]); mt += uni(3.4, 4.4) }
    return { blinks, gazes, micros }
  }

  // 多面舞台参数(2026-12-29 Wang 纠正后定版,覆盖气质锚旧口径):
  // 引擎本身不再内置任何「常态气质」参数——常态就是宠物本来的样子,
  // 不许装沉稳。舞台(web/lively-stage、小程序 livelyStage)按多面谱
  // (shared/facets.js)算出当前是哪一面,把那一面的 stage 参数经
  // config.demeanor 传入:招牌面传 NEUTRAL(等于不加工),只有反差面里
  // 安静向的那一面才带收敛参数,且只在该面被触发时生效。
  const NEUTRAL_DEMEANOR = { lidBase: 0, breathScale: 1, headTilt: 0, mouthCalm: 1 }

  // 触碰微反应谱(2026-12-30 整改定版):业主看 v4.2 后判「摸一下弹一下」
  // 荒谬——真实宠物被摸不会弹。对标 Finch / Nintendogs / LOVOT 的共同
  // 规律:被摸的反应是「朝向触碰」而不是「被弹开」——先注意到(视线先
  // 到,看向来摸的手)、靠过去(头身朝触碰微倾、微微低头)、身体微沉落稳
  // (过阻尼弹簧,只沉不弹、无过冲)、满足慢眨(闭得慢、停得久)、签名件
  // (耳/尾/冠/颊)小抽动或小摆。逐物种参数:lean 靠向幅度 / settle 微沉
  // 深度 / twitch 签名件抽动 / blinkHold 慢眨保持秒数 / startle 瞬时瞪眼
  // 幅度系数(峰值 ≤0.05,只给易惊的物种留一点)/ wag 保持段尾摆(狗)。
  const TOUCH_DEFAULT = { lean: 0.85, settle: 0.028, twitch: 0.9, blinkHold: 0.45, startle: 0.2, wag: 0 }
  const TOUCH_PROFILES = {
    cat:          { lean: 1.00, settle: 0.030, twitch: 1.0, blinkHold: 0.55, startle: 0.3 },
    dog:          { lean: 1.10, settle: 0.026, twitch: 1.2, blinkHold: 0.40, startle: 0.2, wag: 1 },
    koala:        { lean: 0.50, settle: 0.020, twitch: 0.5, blinkHold: 0.70, startle: 0.0 },
    hedgehog:     { lean: 0.15, settle: 0.042, twitch: 0.3, blinkHold: 0.30, startle: 0.5 },
    elephant:     { lean: 0.60, settle: 0.024, twitch: 0.8, blinkHold: 0.50, startle: 0.1 },
    owl:          { lean: 0.30, settle: 0.016, twitch: 0.6, blinkHold: 0.45, startle: 0.4 },
    otter:        { lean: 0.90, settle: 0.028, twitch: 0.9, blinkHold: 0.45, startle: 0.2 },
    hamster:      { lean: 0.70, settle: 0.032, twitch: 0.8, blinkHold: 0.35, startle: 0.6 },
    parrot:       { lean: 0.80, settle: 0.018, twitch: 1.2, blinkHold: 0.30, startle: 0.5 },
    spoon_rabbit: { lean: 1.00, settle: 0.028, twitch: 1.1, blinkHold: 0.50, startle: 0.4 },
    juanjuan:     { lean: 0.90, settle: 0.028, twitch: 1.0, blinkHold: 0.50, startle: 0.2 },
    doudou:       { lean: 0.80, settle: 0.030, twitch: 0.9, blinkHold: 0.45, startle: 0.3 },
    mitata:       { lean: 0.85, settle: 0.034, twitch: 0.7, blinkHold: 0.55, startle: 0.1 },
    tuanjiu:      { lean: 0.90, settle: 0.028, twitch: 1.0, blinkHold: 0.50, startle: 0.2 },
    mianmian:     { lean: 0.80, settle: 0.030, twitch: 0.8, blinkHold: 0.60, startle: 0.1 },
    wenwen:       { lean: 0.50, settle: 0.022, twitch: 0.5, blinkHold: 0.70, startle: 0.0 },
    pengpeng:     { lean: 0.90, settle: 0.026, twitch: 1.0, blinkHold: 0.40, startle: 0.3 },
    jiutuan:      { lean: 0.90, settle: 0.030, twitch: 1.1, blinkHold: 0.50, startle: 0.2 }
  }
  const SEED_TO_ID = { 1: 'cat', 2: 'dog', 3: 'koala', 4: 'hedgehog', 5: 'elephant', 6: 'owl', 7: 'otter', 8: 'hamster', 9: 'parrot', 10: 'spoon_rabbit', 11: 'juanjuan', 12: 'doudou', 13: 'mitata', 14: 'tuanjiu', 15: 'mianmian', 16: 'wenwen', 17: 'pengpeng', 21: 'jiutuan' }

  // config: {seed, hasMouth, id, demeanor} —— 每只一份,见 lively_config.js
  function create(config = {}) {
    const dem = config.demeanor ? { ...NEUTRAL_DEMEANOR, ...config.demeanor } : null
    const events = idleEvents(config.seed || 1)
    const sigSpring = new Spring(0, 90, 11)
    const sySpring = new Spring(1, 120, 13)
    // 微沉弹簧:过阻尼(k=48,c=15,ζ≈1.08)——只沉不弹、永不过冲回弹,
    // 与旧 poke 的欠阻尼弹跳弹簧(k=170,c=10.5)正相反,是整改的核心件。
    const settleSpring = new Spring(1, 48, 15)
    const touch = { ...TOUCH_DEFAULT, ...(TOUCH_PROFILES[config.id || SEED_TO_ID[config.seed]] || {}) }
    let reaction = null // {kind, start}
    // 睡眠态(F10 定版,2026-12-30 修复波三落地):舞台消费 autolife 当前
    // 活动 kind——kind==='sleep' 时持续闭眼(lid→1)+呼吸放缓(呼吸时钟
    // 降速,睡/醒呼吸可分辨)+张望/小动作/摆动全收;离开 sleep 先进入
    // 2.4s 睡眼惺忪段(重眼睑下限随时间衰减)再回常态。睡着时被戳/照料
    // 不触发反应,先醒过来(同样走惺忪段)。
    let actKind = null, sleepAmt = 0, sleepyUntil = -1, breathClock = 0
    function setActivity(kind, t) {
      if (kind === 'sleep') { actKind = 'sleep'; reaction = null; return }
      if (actKind === 'sleep' || sleepAmt > 0.3) sleepyUntil = t + 2.4
      actKind = kind || null
    }
    const IMPULSES = {
      poke: [],
      care: [],
      expr: [[0.66, 'sy', 0.50], [2.02, 'sy', -0.50], [2.05, 'sig', 65]],
      // 陪玩三玩法专属反应(与 pet.PLAY_VARIANTS 同 id):追点点两次扑、
      // 抛接球两抛两接、躲猫猫最后探头一弹。道具轨迹在 sample 内按
      // 同一时刻表算出 prop 通道,渲染器据此画光点/球。
      chase: [[0.90, 'sy', -2.6], [0.92, 'sig', -52], [1.90, 'sy', -2.6], [1.92, 'sig', 54]],
      catch: [[0.30, 'sy', 0.7], [1.08, 'sy', -1.1], [1.10, 'sig', 48], [1.50, 'sy', 0.7], [2.28, 'sy', -1.1], [2.30, 'sig', -48]],
      hide: [[2.24, 'sy', -1.8], [2.26, 'sig', 58]]
    }
    const DUR = { poke: 2.6, care: 2.6, expr: 3.4, chase: 3.2, catch: 3.2, hide: 3.2 }
    function startReaction(kind, t) {
      if (actKind === 'sleep' || sleepAmt > 0.4) { setActivity(null, t); return }
      reaction = { kind, start: t, fired: new Set() }
      sySpring.k = kind === 'chase' ? 170 : 120
      sySpring.c = kind === 'chase' ? 10.5 : 13
    }
    function sample(t, dt) {
      // 睡眠态推进:睡意量约 1.6s 缓入缓出;呼吸时钟按睡意降速(醒 1.0 →
      // 睡 0.42),惺忪段再压一档;张望/小动作/摆动按醒着的比例收。
      const sTarget = actKind === 'sleep' ? 1 : 0
      const sStep = dt / 1.6
      sleepAmt = Math.abs(sTarget - sleepAmt) <= sStep ? sTarget
        : sleepAmt + Math.sign(sTarget - sleepAmt) * sStep
      const sleepyAmt = t < sleepyUntil ? Math.min(1, Math.max(0, (sleepyUntil - t) / 2.4)) : 0
      const awake = 1 - sleepAmt
      breathClock += dt * (1 - 0.58 * sleepAmt) * (1 - 0.25 * sleepyAmt * awake)
      // 待机通道
      const sway = Math.sin(2 * Math.PI * t / 5.9 + 1.3) * (1 - 0.8 * sleepAmt)
      let sigTarget = (2.2 * sway * 1.7 + 0.8 * Math.sin(2 * Math.PI * t / 4.6)) * awake
      let sigExtra = 0, peekRot = 0, peekTy = 0, bounceSy = 1, micro = null
      for (const [mt, kind] of events.micros) {
        const u = t - mt
        if (u < 0 || u > 1.4) continue
        if (sleepAmt > 0.5) continue // 睡着了不做小动作(动作挂日程,F10 判死②同源)
        micro = kind
        if (kind === 'sig') sigExtra = Math.sin(u * 9.0) * Math.exp(-u * 3.2) * 7.0
        else if (kind === 'peek' && u < 1.1) {
          const e = u < 0.8 ? easeOut(Math.min(u / 0.25, 1)) : 1 - easeInOut((u - 0.8) / 0.3)
          peekRot = -0.55 * e; peekTy = -3.2 * e
        } else if (kind === 'bounce' && u < 0.9) bounceSy = 1 + Math.sin(Math.min(u / 0.9, 1) * Math.PI) * 0.018
      }
      let gx = 0, gy = 0, lookRot = 0
      for (const [gt, dx, dy] of events.gazes) {
        gx += track(t, [[0, 0], [gt, 0], [gt + 0.06, dx], [gt + 0.62, dx], [gt + 0.82, 0], [1e9, 0]], { 1: 'lin' })
        gy += track(t, [[0, 0], [gt, 0], [gt + 0.06, dy], [gt + 0.62, dy], [gt + 0.82, 0], [1e9, 0]], { 1: 'lin' })
        lookRot += track(t, [[0, 0], [gt + 0.11, 0], [gt + 0.35, dx * 0.055], [gt + 0.65, dx * 0.055], [gt + 0.95, 0], [1e9, 0]])
      }
      gx *= awake; gy *= awake; lookRot *= awake // 睡着时视线张望收掉
      let lid = blinkLid(t, events.blinks)
      let widen = 1, mouth = 0, lean = 0
      let breathAmp = 1, syExtra = bounceSy
      let txR = 0, tyR = 0, syMul = 1, prop = null
      let sigTouch = 0, txTouch = 0, tyTouch = 0, settleTarget = 1
      // 反应通道(与待机叠加,弹簧跨反应保留)
      if (reaction) {
        const rt = t - reaction.start
        const kind = reaction.kind
        if (rt > DUR[kind]) { reaction = null }
        else {
          for (let j = 0; j < IMPULSES[kind].length; j++) {
            const [it, which, v] = IMPULSES[kind][j]
            if (!reaction.fired.has(j) && rt >= it) {
              (which === 'sy' ? sySpring : sigSpring).impulse(v); reaction.fired.add(j)
            }
          }
          breathAmp = kind === 'care' ? 0.6
            : (kind === 'chase' || kind === 'catch' || kind === 'hide') ? 0.7 : 0.5
          if (kind === 'poke') {
            // 触碰微反应组合(2026-12-30 定版,谱见 TOUCH_PROFILES):
            // 视线先到(0.05s 起动,朝下看向来摸的手)→ 头身靠过去(leanIn
            // 段)→ 身体微沉落稳(settleTarget,过阻尼)→ 满足慢眨(0.30 起
            // 慢闭、按物种保持、慢开)→ 签名件小抽动;易惊物种只留 ≤0.05
            // 的一瞬瞪眼。全程无弹簧冲量、无回弹过冲。
            const leanE = track(rt, [[0, 0], [0.26, 0], [0.62, 1], [1.55, 1], [2.25, 0], [2.6, 0]], { 1: 'o' })
            lean = touch.lean * 1.05 * leanE
            txTouch = touch.lean * 2.8 * leanE
            tyTouch = 1.6 * leanE
            gx += track(rt, [[0, 0], [0.05, 0], [0.16, 1.6], [0.55, 1.6], [0.85, 0], [2.6, 0]], { 1: 'lin' })
            gy += track(rt, [[0, 0], [0.05, 0], [0.16, 2.6], [0.60, 2.6], [0.90, 0], [2.6, 0]], { 1: 'lin' })
            widen = 1 + 0.05 * touch.startle * track(rt, [[0, 0], [0.06, 0], [0.14, 1], [0.34, 0], [2.6, 0]], { 1: 'o' })
            lid = Math.max(lid, blinkLid(rt, [[0.30, 0.16, touch.blinkHold, 0.36]]))
            const tw = rt - 0.30
            if (tw >= 0 && tw <= 0.34) sigTouch += touch.twitch * 5.0 * Math.sin((tw / 0.34) * Math.PI)
            if (touch.wag) sigTouch += touch.wag * 3.2 * Math.sin(2 * Math.PI * (rt - 0.55) / 0.55)
              * track(rt, [[0, 0], [0.55, 0], [0.80, 1], [1.60, 1], [2.05, 0], [2.6, 0]])
            settleTarget = 1 - touch.settle * track(rt, [[0, 0], [0.30, 0], [0.80, 1], [1.55, 1], [2.30, 0], [2.6, 0]])
          } else if (kind === 'care') {
            // 照料:倾身 + 长闭眼笑保留;旧「两次小弹跳」(sy 冲量)删除,
            // 换成同款过阻尼微沉(深度 0.6 倍)+ 签名件慢摆。
            lean = track(rt, [[0, 0], [0.30, 0], [0.46, 1.05], [1.45, 1.05], [1.75, 0], [2.6, 0]], { 1: 'o' })
            lid = Math.max(lid, blinkLid(rt, [[0.36, 0.15, 0.55, 0.22]]))
            settleTarget = 1 - touch.settle * 0.6 * track(rt, [[0, 0], [0.35, 0], [0.85, 1], [1.50, 1], [2.20, 0], [2.6, 0]])
            if (rt > 0.40) sigTouch += 5.0 * Math.sin(2 * Math.PI * (rt - 0.40) / 0.95)
              * track(rt, [[0, 0], [0.40, 0], [0.65, 1], [1.55, 1], [1.90, 0], [2.6, 0]])
          } else if (kind === 'expr') {
            lid = Math.max(lid, track(rt, [[0, 0], [0.60, 0], [0.86, 1], [1.50, 1], [1.76, 0], [3.4, 0]]))
            widen = track(rt, [[0, 1], [2.00, 1], [2.12, 1.13], [2.80, 1.13], [3.12, 1], [3.4, 1]], { 1: 'o' })
            gy += track(rt, [[0, 0], [2.00, 0], [2.12, -3], [2.80, -3], [3.12, 0], [3.4, 0]])
            mouth = config.hasMouth === false ? 0 : track(rt, [[0, 0], [2.02, 0], [2.17, 1], [2.78, 1], [3.05, 0], [3.4, 0]])
          } else if (kind === 'chase') {
            // 光点轨迹:身前低处横扫两遍后升到中央;视线与身体追着点走,
            // 两次扑的弹簧冲量在 IMPULSES 表里(0.90/1.90)。
            const dx = track(rt, [[0, 256], [0.35, 250], [0.75, 128], [1.25, 150], [1.70, 388], [2.15, 360], [2.45, 256], [3.2, 256]])
            const dy = track(rt, [[0, 405], [0.75, 368], [1.70, 352], [2.45, 318], [3.2, 318]])
            const pa = track(rt, [[0, 0], [0.18, 1], [2.70, 1], [3.05, 0], [3.2, 0]])
            prop = { kind: 'dot', x: dx, y: dy, r: 16, alpha: pa }
            gx += Math.min(7.5, Math.max(-7.5, (dx - 256) / 13))
            gy += Math.min(4.5, Math.max(-3.5, (dy - 345) / 15))
            txR += (dx - 256) * 0.10 * pa
            widen = 1 + 0.07 * track(rt, [[0, 0], [0.20, 0], [0.35, 1], [2.60, 1], [2.90, 0], [3.2, 0]])
          } else if (kind === 'catch') {
            // 球:两抛两接的弧线(升-落-接住各一次),视线跟球高低走,
            // 接住瞬间瞪眼;弹簧冲量在 IMPULSES 表里。
            const by = track(rt, [[0, 398], [0.30, 398], [0.70, 205], [1.08, 392], [1.50, 398], [1.90, 215], [2.28, 392], [2.70, 398], [3.2, 398]],
              { 1: 'lin', 2: 'lin', 4: 'lin', 5: 'lin' })
            const bx = track(rt, [[0, 306], [1.08, 322], [2.28, 296], [3.2, 306]])
            prop = { kind: 'ball', x: bx, y: by, r: 30, alpha: 1 }
            gx += Math.min(6, Math.max(-6, (bx - 256) / 13))
            gy += Math.min(3.5, Math.max(-4.5, (by - 340) / 16))
            widen = 1 + 0.09 * (track(rt, [[0, 0], [1.02, 0], [1.12, 1], [1.38, 0], [3.2, 0]])
              + track(rt, [[0, 0], [2.22, 0], [2.32, 1], [2.58, 0], [3.2, 0]]))
            lid = Math.max(lid, blinkLid(rt, [[1.30, 0.133, 0.30, 0.20]]))
          } else if (kind === 'hide') {
            // 躲:沉下去只剩头顶(压扁+下沉),探头向一侧张望,最后弹起。
            tyR = track(rt, [[0, 0], [0.45, 128], [1.55, 128], [1.95, 64], [2.24, 0], [3.2, 0]])
            const duck = tyR / 128
            syMul = 1 - 0.15 * duck
            lid = Math.max(lid, 0.30 * duck)
            gx += 5 * track(rt, [[0, 0], [1.55, 0], [1.70, 1], [2.10, 1], [2.24, 0], [3.2, 0]])
            widen = 1 + 0.12 * track(rt, [[0, 0], [2.24, 0], [2.38, 1], [2.75, 1], [3.00, 0], [3.2, 0]], { 1: 'o' })
          }
        }
      }
      sySpring.step(1, dt)
      settleSpring.step(settleTarget, dt)
      syExtra = sySpring.x * settleSpring.x * bounceSy
      sigSpring.step(sigTarget, dt)
      const b = breathValue(breathClock) * breathAmp * (dem ? dem.breathScale : 1)
      const syB = 0.990 + 0.020 * b
      const sxB = 1 - (syB - 1) * 0.45
      const sy = syB * syExtra * syMul
      const sx = sxB * (syExtra !== 0 ? 1 / (syExtra * syMul) : 1)
      // 面参数:眼睑基线只抬下限(眨眼/闭眼笑顶点不受影响),嘴部收敛只压幅度;无 demeanor 时整段跳过(本来的样子)
      if (dem) { lid = Math.max(lid, dem.lidBase); mouth *= dem.mouthCalm }
      // 睡眠盖住一切:睡意量即闭眼下限(全睡 lid=1 持续闭眼);惺忪段留
      // 半开重眼睑下限,随醒着的比例生效;瞪眼通道睡时归 1。
      if (sleepAmt > 0 || sleepyAmt > 0) {
        lid = Math.max(lid, sleepAmt, 0.5 * sleepyAmt * awake)
        widen = 1 + (widen - 1) * awake
      }
      return {
        sx, sy, rot: 0.45 * sway + lookRot + peekRot + lean + (dem ? dem.headTilt : 0), tx: 2.2 * sway + lean * 2.6 + txR + txTouch,
        ty: peekTy - 2.4 * b + tyR + tyTouch, lid, gazeX: gx, gazeY: gy, widen,
        sigDx: sigSpring.x + sigExtra + sigTouch, mouth, micro, prop,
        settle: settleSpring.x,
        sleeping: sleepAmt, sleepy: sleepyAmt * awake, activity: actKind,
        reacting: reaction ? reaction.kind : null
      }
    }
    return {
      sample,
      setActivity,
      poke(t) { startReaction('poke', t) },
      care(t) { startReaction('care', t) },
      expr(t) { startReaction('expr', t) },
      // 陪玩专属反应:variant 与 pet.PLAY_VARIANTS 同 id(chase/catch/hide)
      play(variant, t) { if (DUR[variant]) startReaction(variant, t) },
      events
    }
  }

  const api = { create, idleEvents, breathValue, blinkLid, track, Spring, NEUTRAL_DEMEANOR, TOUCH_PROFILES, TOUCH_DEFAULT }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else globalThis.DailyAvatar = { ...(globalThis.DailyAvatar || {}), lively: api }
})()
