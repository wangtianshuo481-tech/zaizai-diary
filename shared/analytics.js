;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const EVENTS = Object.freeze([
  'app_launch', 'return_visit', 'onboarding_view', 'character_select', 'character_complete',
  'card_editor_view', 'state_select', 'expression_exposure', 'card_save_attempt', 'card_save_success',
  'card_save_fail', 'card_visibility_change', 'card_delete', 'card_export_attempt', 'card_export_success',
  'share_tap', 'original_card_open', 'friend_wall_view', 'wall_card_impression', 'sticker_reaction_send',
  'sticker_reaction_receive', 'library_view', 'library_save_success', 'library_reuse',
  'shop_view', 'pack_exposure', 'pack_detail_view', 'try_on', 'order_create', 'pay_start',
  'pay_success', 'pay_fail', 'refund_apply', 'refund_complete', 'refund_fail'
])
const EXTRA_EVENTS = Object.freeze([
  'gift_create', 'gift_pay_success', 'gift_claim', 'gift_expire_refund', 'paywall_blocked_exposure',
  'expression_exported', 'expression_saved', 'expression_added', 'expression_resent',
  'invite_opened', 'invite_accepted', 'relation_established', 'first_friend_shown', 'invite_step',
  'expression_saved_selfreport', 'expression_added_selfreport', 'expression_resent_selfreport',
  // 第四波 (数据回流指标对齐 BIGFACTORY_METRICS2 M2-12/13): 回响发出、串门动作、换装完成。
  // 此前 echo/visiting/dress 三条链只有业务记录、没有埋点, 回响率/串门率/换装率无数据源;
  // 本波起 Web 端在动作成功点补发这三类事件 (见 web/app.js interact/visit*/saveIllustrated)。
  'echo_sent', 'visit_act', 'dress_change'
])

function suffix() {
  return Math.random().toString(36).slice(2) || '0'
}

function copy(value) {
  return JSON.parse(JSON.stringify(value))
}

function createAnalytics(options = {}) {
  const { userId = 'local-user', isSandbox = true, sessionId = 's-' + suffix(),
    now = () => new Date().toISOString() } = options
  const entries = new Map()
  let sequence = 0

  function track(name, props = {}) {
    if (!EVENTS.includes(name) && !EXTRA_EVENTS.includes(name)) throw new Error('未知事件：' + name)
    let id = props.event_id
    if (id == null) {
      do { id = 'e' + ++sequence + '-' + suffix() } while (entries.has(id))
    }
    if (entries.has(id)) return entries.get(id)
    const event = {
      ...copy(props), event_id: id, event_name: name, schema_version: 1,
      event_time: props.event_time || now(), received_at: now(),
      user_id: props.user_id || userId, session_id: sessionId, is_sandbox: isSandbox,
      source: props.source || 'unknown', scene: props.scene ?? null,
      campaign_id: props.campaign_id ?? null, share_id: props.share_id ?? null
    }
    entries.set(id, event)
    return event
  }

  function query(filter = {}) {
    const keys = ['event_name', 'user_id', 'source'].filter(key => filter[key] !== undefined)
    return copy(Array.from(entries.values()).filter(event => keys.every(key => event[key] === filter[key])))
  }

  return { track, log: () => copy(Array.from(entries.values())), query, clear: () => entries.clear() }
}

// E3 §3.3 按北京时间自然日分组，不依赖设备时区。
const DAY_MS = 86400000
function dayOf(ms) {
  return Math.floor((ms + 8 * 3600000) / DAY_MS)
}

function retentionFor(users, lastDay) {
  const groups = new Map()
  for (const user of users.values()) {
    if (!Number.isFinite(user.firstSeen)) continue
    const day = dayOf(user.firstSeen)
    if (!groups.has(day)) groups.set(day, [])
    groups.get(day).push(user.launchDays)
  }
  const cohorts = {}
  for (const [day, visits] of groups) {
    const date = new Date(day * DAY_MS).toISOString().slice(0, 10)
    const cohort = { size: visits.length }
    for (const n of [1, 7, 30]) {
      cohort['d' + n] = lastDay < day + n ? null :
        visits.filter(days => days.has(day + n)).length / visits.length
    }
    cohorts[date] = cohort
  }
  return { cohorts }
}

function increment(counts, key) {
  counts[key] = (counts[key] || 0) + 1
}

function summarize(events) {
  const byName = Object.create(null)
  const sources = Object.create(null)
  const stateMatrix = Object.create(null)
  const byZone = Object.create(null)
  const users = new Map()
  const shares = new Set()
  const opens = new Set()
  let lastDay = -Infinity
  let reuseToCard = 0
  let anonymousSave = false
  let albumSuccess = 0
  let albumFail = 0

  for (const event of events) {
    const { event_name: name, user_id: id, event_time, share_id } = event
    const time = typeof event_time === 'number' ? event_time : Date.parse(event_time)
    const dated = Number.isFinite(time)
    if (dated) lastDay = Math.max(lastDay, dayOf(time))
    increment(byName, name)
    // byName 保留全部回调数。只有相册明确返回成功才计入实证保存。
    if (name === 'expression_saved') {
      if (event.result === 'success') albumSuccess++
      if (event.result === 'fail') albumFail++
    }
    if (name === 'app_launch') increment(sources, event.source || 'unknown')
    if (name === 'paywall_blocked_exposure') increment(byZone, event.zone || 'unknown')
    if (name === 'share_tap' && share_id != null && share_id !== '') shares.add(share_id)
    if (name === 'card_save_success') {
      increment(stateMatrix, (event.character_id || 'unknown') + '|' + (event.state_id || 'unknown'))
      if (event.reuse_attempt_id) reuseToCard++
    }
    const externalOpen = name === 'original_card_open' && event.is_self_open !== true
    if (externalOpen) opens.add(event.open_id ?? event.event_id ?? event)

    if (id == null || id === '') {
      if (name === 'card_save_success') anonymousSave = true
      continue
    }
    if (!users.has(id)) users.set(id, {
      firstSeen: Infinity, launch: Infinity, save: Infinity, open: Infinity, launchDays: new Set()
    })
    const user = users.get(id)
    if (name === 'app_launch' || name === 'original_card_open' || name === 'return_visit') {
      user.active = true
      if (dated) user.firstSeen = Math.min(user.firstSeen, time)
    }
    if (name === 'app_launch' && dated) {
      user.launch = Math.min(user.launch, time)
      user.launchDays.add(dayOf(time))
    }
    if (name === 'character_complete') user.completed = true
    if (name === 'card_save_success') {
      user.saved = true
      if (dated) user.save = Math.min(user.save, time)
    }
    if (externalOpen) {
      user.opened = true
      if (dated) user.open = Math.min(user.open, time)
    }
  }

  let activatedUsers = 0
  let active = 0
  let newActivations = 0
  let approximate = false
  const times = []
  for (const user of users.values()) {
    if (user.active) active++
    if (user.completed && user.saved) activatedUsers++
    if (Number.isFinite(user.save) && user.save >= user.launch) times.push(user.save - user.launch)
    if (!user.opened) continue
    if (user.saved && Number.isFinite(user.open) && Number.isFinite(user.save)) {
      if (user.save >= user.open) newActivations++
    } else if (user.saved || anonymousSave) {
      approximate = true
      newActivations++
    }
  }
  times.sort((a, b) => a - b)
  const n = times.length
  const percentile = p => n ? times[Math.ceil(n * p) - 1] : null
  const kProxy = {
    shareTaps: shares.size, opens: opens.size, newActivations,
    kTap: active && opens.size ? (shares.size / active) * (newActivations / opens.size) : null,
    kOpen: active ? newActivations / active : null
  }
  if (approximate) kProxy.note = '部分首卡缺少用户或时间关联，按非自开原卡的去重用户近似。'

  const count = name => byName[name] || 0
  const reuses = count('library_reuse')
  return {
    total: events.length, byName: { ...byName }, sources: { ...sources },
    activation: { activatedUsers, ttfcMs: { p50: percentile(0.5), p90: percentile(0.9), n } },
    retention: retentionFor(users, lastDay), kProxy,
    wall: { views: count('friend_wall_view'), impressions: count('wall_card_impression'),
      sent: count('sticker_reaction_send'), received: count('sticker_reaction_receive') },
    libraryChain: { views: count('library_view'), saves: count('library_save_success'), reuses,
      reuseToCard, reuseToCardRate: reuses ? reuseToCard / reuses : null },
    expressions: {
      verified: { exported:count('expression_exported'), saved:albumSuccess,
        added:count('expression_added'), resent:count('expression_resent') },
      saveFailures:albumFail,
      selfReported: { saved:count('expression_saved_selfreport'), added:count('expression_added_selfreport'),
        resent:count('expression_resent_selfreport') }
    },
    stateMatrix: { ...stateMatrix },
    gifts: { created: count('gift_create'), paid: count('gift_pay_success'),
      claimed: count('gift_claim'), expiredRefunded: count('gift_expire_refund') },
    paywallBlocked: { total: count('paywall_blocked_exposure'), byZone: { ...byZone } }
  }
}

// ── 数据回流指标层 (第四波, 对齐 research_archive/deep_needs/BIGFACTORY_METRICS2.md) ──
// 每项指标: 口径写死在 definition, 目标值取 METRICS2 的 [O] 定版线; 报表脚本
// tools/metrics_report.js 与端上共用本函数, 不许另起一套算法。
// 时间口径: 全部按北京时间自然日 (dayOf); 回响窗口 24h 按事件时间差。
const METRIC_TARGETS = Object.freeze({
  postRate: 0.40,        // M2-12 发图率 >= 40%
  echoRate: 0.70,        // M2-13 回响率 >= 70%
  echoLatencyMedianMs: 2 * 3600000, // M2-13 回响时延中位数 <= 2h
  d1RetentionFloor: 0.45 // M2-10 留存对标线 D1 >= 45% (地板, 非单日指标)
})

function metrics(events) {
  const byDay = new Map() // day -> { active:Set, posted:Set, dressed:Set, visited:Set }
  const shares = []        // { user, time } 发出动作 (share_tap / card_export_success)
  const echoes = []        // { actor, target, time, kind }
  const dayBucket = day => {
    if (!byDay.has(day)) byDay.set(day, { active: new Set(), posted: new Set(), dressed: new Set(), visited: new Set() })
    return byDay.get(day)
  }
  for (const event of events) {
    const time = typeof event.event_time === 'number' ? event.event_time : Date.parse(event.event_time)
    if (!Number.isFinite(time)) continue
    const id = event.user_id
    const bucket = dayBucket(dayOf(time))
    if (id != null && id !== '') bucket.active.add(id)
    if (id == null || id === '') continue
    if (event.event_name === 'card_save_success') bucket.posted.add(id + '|saved')
    if (event.event_name === 'share_tap' || event.event_name === 'card_export_success') {
      bucket.posted.add(id + '|sent')
      shares.push({ user: id, time })
    }
    if (event.event_name === 'dress_change' || event.event_name === 'try_on') bucket.dressed.add(id)
    if (event.event_name === 'visit_act') bucket.visited.add(id)
    if (event.event_name === 'echo_sent') {
      echoes.push({ actor: id, target: event.target_user_id ?? null, time, kind: event.kind ?? null })
    }
  }
  // 发图率: 当日「生成并发出」= 同日既有 card_save_success 又有发出动作; 逐日算率后取日均,
  // 同时给合并口径 (全部活跃用户日)。无活跃日时为 null。
  let postDays = 0, postRateSum = 0, pooledActive = 0, pooledPosted = 0
  let dressDays = 0, dressRateSum = 0, visitDays = 0, visitRateSum = 0
  for (const bucket of byDay.values()) {
    const active = bucket.active.size
    if (!active) continue
    // 发出动作 (share_tap/card_export_success) 本身即「生成并发出」的完成点 (M2-12 口径:
    // 分享/推送/上墙任一); card_save_success 只存未发不计入分子。
    const postedUsers = new Set()
    for (const key of bucket.posted) {
      const [uid, kind] = key.split('|')
      if (kind === 'sent') postedUsers.add(uid)
    }
    postDays++; postRateSum += postedUsers.size / active
    pooledActive += active; pooledPosted += postedUsers.size
    dressDays++; dressRateSum += bucket.dressed.size / active
    visitDays++; visitRateSum += bucket.visited.size / active
  }
  // 回响率: 每条发出 (share) 在 24h 内收到 >=1 次指向发出者的 echo_sent 即算被回响;
  // 时延 = 首个回响与发出的时间差, 取中位数。
  let echoedShares = 0
  const latencies = []
  for (const share of shares) {
    const hits = echoes.filter(e => e.target === share.user && e.time >= share.time && e.time - share.time <= 86400000)
    if (hits.length) {
      echoedShares++
      latencies.push(Math.min(...hits.map(e => e.time)) - share.time)
    }
  }
  latencies.sort((a, b) => a - b)
  const latencyMedian = latencies.length ? latencies[Math.floor((latencies.length - 1) / 2)] : null
  // 次日回访: 复用 summarize 的 cohort 口径, 取已成熟 (d1 非 null) 队列的合并值。
  const retention = summarize(events).retention.cohorts
  let d1Num = 0, d1Den = 0
  for (const cohort of Object.values(retention)) {
    if (cohort.d1 != null) { d1Num += cohort.d1 * cohort.size; d1Den += cohort.size }
  }
  const rate = (num, den) => den ? num / den : null
  return {
    postRate: {
      definition: '当日活跃用户中, 当日完成「生成状态卡并发出 (share_tap/card_export_success)」的人数占比; 逐日算率取日均, pooled 为合并口径',
      value: postDays ? postRateSum / postDays : null, pooled: rate(pooledPosted, pooledActive),
      target: METRIC_TARGETS.postRate, days: postDays
    },
    echoRate: {
      definition: '每条发出动作在 24h 内收到 >=1 次指向发出者的 echo_sent (拍一拍/陪伴/留言/赠礼) 的占比; echoLatencyMedianMs 为首回响时延中位数',
      value: rate(echoedShares, shares.length), shares: shares.length, echoedShares,
      echoLatencyMedianMs: latencyMedian,
      target: METRIC_TARGETS.echoRate, latencyTargetMs: METRIC_TARGETS.echoLatencyMedianMs
    },
    d1Retention: {
      definition: '按首次活跃日分组的 cohort 次日再活跃比例 (与 summarize.retention 同口径), 已成熟队列按人数合并',
      value: rate(d1Num, d1Den), cohortUsers: d1Den, floor: METRIC_TARGETS.d1RetentionFloor
    },
    dressRate: {
      definition: '当日活跃用户中发生换装完成 (dress_change, 含试穿 try_on) 的人数占比, 逐日取日均',
      value: dressDays ? dressRateSum / dressDays : null, days: dressDays, target: null
    },
    visitRate: {
      definition: '当日活跃用户中发生串门动作 (visit_act: 摸摸头/送礼物/留一句话) 的人数占比, 逐日取日均',
      value: visitDays ? visitRateSum / visitDays : null, days: visitDays, target: null
    }
  }
}

// ── 方案指标十项 (GAP #35, 对齐 SPEC_V3 §16 / V2 §16) ──
// 与 metrics() 分工: metrics() 是大厂口径的回流五项, specMetrics() 是方案原文
// 十项漏斗, 口径逐项写死在 definition; 早期参考目标取 §16 原文 (创建 60%/
// 生成 30%/分享 10%~20%/付费 1%~3%), 只作验证参考、不是承诺 (方案原文)。
// 无数据源的项如实返回 null 并注明原因, 不拿近似值冒充。
const SPEC_TARGETS = Object.freeze({
  createCompleteRate: 0.60, dailyGenerateRate: 0.30,
  shareRateBand: [0.10, 0.20], payConversionBand: [0.01, 0.03]
})

function specMetrics(events) {
  const byUser = new Map() // user -> { names:Set, days:Set(生成日), firstInviteOpen, createdAfterInvite }
  const attemptDays = new Map() // day -> Set(user) 活跃
  let saveAttempt = 0, saveSuccess = 0, refundDone = 0, paySuccess = 0
  const bucket = id => {
    if (!byUser.has(id)) byUser.set(id, { names: new Set(), genDays: new Set(), inviteOpenAt: null, completeAt: null })
    return byUser.get(id)
  }
  for (const event of events) {
    const time = typeof event.event_time === 'number' ? event.event_time : Date.parse(event.event_time)
    if (!Number.isFinite(time)) continue
    const id = event.user_id
    if (id == null || id === '') continue
    const u = bucket(id)
    u.names.add(event.event_name)
    const day = dayOf(time)
    if (!attemptDays.has(day)) attemptDays.set(day, new Set())
    attemptDays.get(day).add(id)
    if (event.event_name === 'card_save_success') u.genDays.add(day)
    if (event.event_name === 'card_save_attempt') saveAttempt++
    if (event.event_name === 'card_save_success') saveSuccess++
    if (event.event_name === 'pay_success') paySuccess++
    if (event.event_name === 'refund_complete') refundDone++
    if (event.event_name === 'invite_opened' && u.inviteOpenAt === null) u.inviteOpenAt = time
    if (event.event_name === 'character_complete' && u.completeAt === null) u.completeAt = time
  }
  const users = [...byUser.values()]
  const rate = (num, den) => den ? num / den : null
  const started = users.filter(u => u.names.has('character_select') || u.names.has('onboarding_view')).length
  const completed = users.filter(u => u.names.has('character_complete')).length
  // 每日状态生成率: 逐日 (有生成记录的用户 / 当日活跃用户) 取日均。
  let genDays = 0, genSum = 0
  for (const [day, active] of attemptDays) {
    if (!active.size) continue
    let gen = 0
    for (const id of active) if (byUser.get(id).genDays.has(day)) gen++
    genDays++; genSum += gen / active.size
  }
  const generatedUsers = users.filter(u => u.genDays.size > 0).length
  const sharedUsers = users.filter(u => u.names.has('share_tap')).length
  const libraryViewers = users.filter(u => u.names.has('library_view')).length
  const reusedUsers = users.filter(u => u.names.has('library_reuse')).length
  const invited = users.filter(u => u.inviteOpenAt !== null)
  const flowedBack = invited.filter(u => u.completeAt !== null && u.completeAt >= u.inviteOpenAt).length
  const paidUsers = users.filter(u => u.names.has('pay_success')).length
  // 连续记录天数: 每用户生成日的最大连续段, 报均值与最大值。
  const streaks = users.map(u => {
    // genDays 存的是 dayOf 的整数日序号（北京时间自然日），直接按序号比相邻，
    // 不能当日期字符串再 Date.parse（整数拼 'T00:00:00Z' 解析为 NaN，连续段恒为 1）。
    const days = [...u.genDays].sort((a, b) => a - b)
    let longest = 0, run = 0, prev = null
    for (const d of days) {
      run = prev !== null && d - prev === 1 ? run + 1 : 1
      longest = Math.max(longest, run); prev = d
    }
    return longest
  }).filter(x => x > 0)
  return {
    createCompleteRate: { definition: '完成角色创建 (character_complete) 的用户 / 进入创建 (character_select 或 onboarding_view) 的用户', value: rate(completed, started), target: SPEC_TARGETS.createCompleteRate },
    dailyGenerateRate: { definition: '逐日: 当日生成状态卡 (card_save_success) 的用户 / 当日活跃用户, 取日均', value: genDays ? genSum / genDays : null, target: SPEC_TARGETS.dailyGenerateRate, days: genDays },
    photoUseRate: { definition: '拍照功能使用率', value: null, note: '拍照观察已停放定版 (GAP #7 销账), 无数据源, 不计值' },
    cardSaveRate: { definition: 'card_save_success / card_save_attempt', value: rate(saveSuccess, saveAttempt), attempts: saveAttempt },
    shareRate: { definition: '发生分享 (share_tap) 的用户 / 生成过状态卡的用户', value: rate(sharedUsers, generatedUsers), targetBand: SPEC_TARGETS.shareRateBand },
    expressionReuseRate: { definition: '发生表情复用 (library_reuse) 的用户 / 打开过表情库 (library_view) 的用户', value: rate(reusedUsers, libraryViewers) },
    friendReturnRate: { definition: '打开过邀请 (invite_opened) 后完成角色创建的用户 / 打开过邀请的用户', value: rate(flowedBack, invited.length), invitedUsers: invited.length },
    streakDays: { definition: '每用户生成日的最大连续天数, 报均值与最大值', avg: streaks.length ? streaks.reduce((a, b) => a + b, 0) / streaks.length : null, max: streaks.length ? Math.max(...streaks) : null },
    payConversionRate: { definition: '发生支付成功 (pay_success) 的用户 / 全部活跃用户', value: rate(paidUsers, users.length), targetBand: SPEC_TARGETS.payConversionBand },
    refundRate: { definition: '退款完成 (refund_complete) 订单数 / 支付成功 (pay_success) 订单数', value: rate(refundDone, paySuccess), orders: paySuccess },
    complaintRate: { definition: '投诉率', value: null, note: '投诉走 submitFeedback 业务记录而非埋点事件, 埋点侧无数据源; 运营口径在后台统计 (admin) 侧出' }
  }
}

const api = { EVENTS, EXTRA_EVENTS, createAnalytics, summarize, metrics, METRIC_TARGETS, specMetrics, SPEC_TARGETS }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).analytics = api
})()
