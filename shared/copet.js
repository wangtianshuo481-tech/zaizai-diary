;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const { localDate } = commonJS ? require('./date') : globalThis.DailyAvatar.date
  const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
  const species = commonJS ? require('./species') : globalThis.DailyAvatar.species
  const relations = commonJS ? require('./relations') : globalThis.DailyAvatar.relations
  // SX-06 依赖的人格×场景矩阵与仪式栈定义：浏览器侧 copet.js 的加载序早于
  // ritual.js，故一律惰性取（调用时才读），CommonJS 侧直接 require（无环：
  // sceneMatrix/petPersona/ritual 都不反向依赖 copet）。
  const sceneMatrixApi = () => commonJS ? require('./sceneMatrix') : globalThis.DailyAvatar.sceneMatrix
  const ritualApi = () => commonJS ? require('./ritual') : globalThis.DailyAvatar.ritual
  // 生命阶段新口径（STAGES 裁定 T3）：纪念触发与段位判定只认
  // life_stage／life_stage_wire，惰性取（浏览器加载序同 sceneMatrix 口径）。
  const lifeStageApis = () => {
    if (commonJS) {
      try { return { wire: require('./life_stage_wire'), ls: require('./life_stage') } }
      catch { return { wire: null, ls: null } }
    }
    const ns = globalThis.DailyAvatar || {}
    return { wire: ns.lifeStageWire || null, ls: ns.lifeStage || null }
  }
  // 共养段位：纯 stageForPet 报实数、advanceForPet 合段守地板（地板存
  // copet.lifeStageState，旧档缺失时从第一段起算）；天数认合并照料史的
  // derivePet days（wire 天数优先级第三位口径），共同经历认合并账本
  // （history＋collection）里的宝物／游历归来／好友结伴三类。
  function lifePhaseFor(copet, derived) {
    const { wire, ls } = lifeStageApis()
    if (!wire || !ls) return null
    try {
      const petForWire = { daysTogether: derived.days }
      const bundle = { history: copet.history || [], collection: copet.collection || [] }
      const staged = wire.stageForPet(petForWire, bundle)
      const advanced = wire.advanceForPet(copet.lifeStageState || undefined, petForWire, bundle)
      copet.lifeStageState = advanced.state
      const phase = ls.PHASES.find(p => p.id === advanced.phaseId)
      return { phaseId: advanced.phaseId, phaseName: advanced.phaseName,
        blurb: phase ? phase.blurb : staged.blurb,
        daysTogether: staged.daysTogether, sharedTotal: staged.sharedTotal,
        sharedByKind: staged.sharedByKind, kindsPresent: staged.kindsPresent,
        presentation: ls.presentationFor(null, advanced.phaseId),
        state: advanced.state }
    } catch { return null }
  }
  function lifePhaseIndexOf(ls, phaseId) {
    return ls ? ls.PHASES.findIndex(p => p.id === phaseId) : -1
  }
  const valid = s => typeof s === 'string' && !!s.trim()
  const now = () => new Date().toISOString()
  const pairOf = (c, a, b) => c.owners.includes(a) && c.owners.includes(b)
  // SX-01/SX-02（波十三）：日级共同完成态与异步分工视图只读既有逐条照料史
  // （history 每条带 byId/byName/actionId/date/at），不新造记录、不设配额、
  // 不做奖励；未完成时呈现层只列事实，不出完成卡、不催不罚。
  const CARE_PHRASE = { feed: '喂了食', play: '陪它玩了', pat: '摸了摸头', talk: '和它说了话' }
  // SX-03（波十六）：共享粮仓——单一共享存量挂 copet 本体 granary 字段。
  // 数值按我方既有单位定（数据核查：我方无食物克重概念，照料以「笔」计、
  // derivePet 每笔计 1 点）：喂食消耗 1 份；回补 2 份，只挂 SX-01 日级共同
  // 完成闭合（两位主人各至少照顾一次＝2 笔照料闭合，与消耗同尺度、同日幂等）；
  // 初始 4 份＝两个「双方都喂食」之日的消耗量。只显存量总数：不做明细账本、
  // 不做第二货币/积分（SX-K3 判死不复活）、不设每日喂食上限/经验奖励
  // （SX-K4 判死不复活）；存量不足时喂食明确报错，不入账、不负数、不装成功。
  const GRANARY_INITIAL = 4
  const GRANARY_FEED_COST = 1
  const GRANARY_DAILY_REFILL = 2
  const granaryOf = c => Number.isFinite(c.granary) && c.granary >= 0
    ? Math.floor(c.granary) : GRANARY_INITIAL
  const periodOf = at => {
    const h = new Date(at).getHours()
    return h < 6 ? '清晨' : h < 12 ? '早上' : h < 18 ? '下午' : '晚上'
  }
  // 某一天的日级分工事实：每位主人当天逐条做了什么、双方是否都到场过。
  function dayCareOf(copet, dateStr) {
    const perOwner = {}
    for (const ownerId of copet.owners) {
      const entries = copet.history.filter(e => e.byId === ownerId && e.date === dateStr)
        .map(e => ({ actionId: e.actionId, actionName: pet.getCareAction(e.actionId).name,
          phrase: CARE_PHRASE[e.actionId] || '', period: periodOf(e.at), at: e.at, byName: e.byName || '' }))
      perOwner[ownerId] = { done: entries.length > 0, entries }
    }
    const complete = copet.owners.length === 2 && copet.owners.every(id => perOwner[id].done)
    return { date: dateStr, perOwner, complete }
  }
  const factLine = (name, e) => name + e.period + e.phrase
  // SX-06（波十七）：每日共同小事（接力制）——每日一条由日期确定性派生，
  // 一人先做、另一人接力完成。数据核查（docs/shots_fix17/PROGRESS）：
  // 人格/场景生成走既有 sceneMatrix.behaviorFor（人格×场景行为格，autolife
  // 与午间仪式内容同源），不新造题库；与午间仪式打通的接点有二——
  // ① 本任务挂 ritual.RITUALS 的 midday 定义（窗口/入口同源，不另写一份）；
  // ② store.getRitualStack 的午间锚（interactedToday）把共养当日照料与
  // 本任务任一步落账一并认作「今天陪过它」（store 层接通）。
  // 存储只在 copet 本体加一个 dailyTasks 字段（按日期键的接力记录），
  // 随整库持久化与备份导入保真。不用情侣题：正文全部来自行为格（宠物
  // 在场景里做什么/说什么），无恋爱向命题；零惩罚零催促：未接力只记
  // 事实；完成不给任何数值（不回补粮仓、不加计数，SX-K3/K4 不复活）。
  // 行为格原文里个别格子带「打卡」一类词，派生到本面时按净化表替换，
  // 保证本波呈现面零催促词（原文矩阵是他面资产，不在本波改动面）。
  const TASK_SANITIZE = [['打卡点', '停留点'], ['打卡', '到场'], ['赶紧', '慢慢'],
    ['经验', '心得'], ['缺席', '不在场']]
  const sanitizeTaskText = s => TASK_SANITIZE.reduce((t, [a, b]) => t.split(a).join(b), String(s || ''))
  function taskHash(text) {
    let v = 5381
    for (let i = 0; i < text.length; i++) v = (v * 33 + text.charCodeAt(i)) >>> 0
    return v
  }
  // 某一天的小事本体（纯派生、不落账）：同共养同日恒同条，次日换新。
  function dailyTaskFor(copet, dateStr, sceneOverride) {
    const sm = sceneMatrixApi()
    const scenes = sm.scenes()
    const sceneId = sceneOverride && scenes.includes(sceneOverride)
      ? sceneOverride : scenes[taskHash(copet.id + '|' + dateStr) % scenes.length]
    const b = sm.behaviorFor({ rosterId: copet.speciesId, sceneId,
      petName: copet.name, seed: copet.id + '|' + dateStr })
    const midday = ritualApi().RITUALS.find(r => r.id === 'midday')
    const base = { date: dateStr, sceneId, ritualId: 'midday',
      ritualName: midday.name, ritualWindow: midday.windowLabel }
    if (!b) {
      // 无人格档案的宠物（行为格取不到）：回落到照料本身的一件小事，
      // 场景仍按同一确定性口径选，personaType 如实记 null，不编造人格。
      return { ...base, sceneName: sceneId, personaType: null, personaLabel: null,
        title: '陪' + copet.name + '待一会儿',
        firstStep: '先陪' + copet.name + '待一会儿，看看它这会儿在干嘛',
        relayStep: '再陪' + copet.name + '待一会儿，把这一会儿陪完' }
    }
    const doText = sanitizeTaskText(b.do)
    const sayText = sanitizeTaskText(b.say)
    return { ...base, sceneName: b.sceneName, personaType: b.type,
      personaLabel: b.label,
      title: '在' + b.sceneName + '陪' + copet.name + '做一件事',
      firstStep: '先陪' + copet.name + '在' + b.sceneName + '待一会儿：它' + doText,
      relayStep: '再来陪' + copet.name + '把这件事收个尾，听它说：' + sayText }
  }
  // 视图口径：派生本体＋当日接力记录（steps 只记事实：谁、何时、哪一步）。
  function dailyTaskView(copet, dateStr) {
    const rec = (copet.dailyTasks && copet.dailyTasks[dateStr]) || null
    // 已落账的当日小事按记录里的场景派生：备份导入会重发共养 id，
    // 若按新 id 重选场景，同一天的同一条小事会在导入后变样。
    const task = dailyTaskFor(copet, dateStr, rec ? rec.sceneId : undefined)
    const steps = rec ? rec.steps.map(s => ({ ...s })) : []
    const state = steps.length >= 2 ? 'done' : steps.length === 1 ? 'waiting_relay' : 'waiting_first'
    return { ...task, steps, state,
      firstBy: steps[0] ? { byId: steps[0].byId, byName: steps[0].byName, at: steps[0].at } : null,
      relayBy: steps[1] ? { byId: steps[1].byId, byName: steps[1].byName, at: steps[1].at } : null,
      completedAt: rec ? rec.completedAt : null }
  }
  function localCode(prefix) {
    const bytes = new Uint8Array(6)
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes)
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
    return prefix + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  }

  // 双人共养：合养在抖音小火人/快手火崽崽/海外 Pengu 都被验证为平台级形态，
  // 微信内是空位（research_archive/deep_needs/COMPETITORS.md）。
  // 合同：只有已建关系的好友能互邀；照料史双人合并、逐条标注是谁做的；
  // 解绑不清零、不惩罚——宠物归先发起方单独所有，历史原样保留并标注来源。
  function createCoPets(db = {}) {
    db.copetInvites ||= []
    db.copets ||= []
    db.relationEvents ||= []
    // 旧档共养条目没有 granary 字段：按初始存量补齐（只补缺失/坏值，已有值不动）。
    for (const c of db.copets) if (!Number.isFinite(c.granary) || c.granary < 0) c.granary = GRANARY_INITIAL
    else c.granary = Math.floor(c.granary)
    // 旧档共养条目没有 dailyTasks 字段（SX-06）：按空记录补齐，已有记录不动。
    for (const c of db.copets) if (!c.dailyTasks || typeof c.dailyTasks !== 'object' || Array.isArray(c.dailyTasks)) c.dailyTasks = {}
    // 旧档共养条目没有 lifeStageState 字段（T3）：生命阶段地板缺失时
    // 按 null 补齐（从第一段起算），已有地板不动。
    for (const c of db.copets) if (c.lifeStageState === undefined) c.lifeStageState = null
    const record = (event_name, user_id) => db.relationEvents.push({
      event_name, event_time: now(), is_sandbox: true, ...(user_id && { user_id })
    })
    const graph = () => relations.createRelations(db)
    const activeBetween = (a, b) => db.copets.find(c => c.active && pairOf(c, a, b))
    const findCopet = id => db.copets.find(c => c.id === id)

    function invite(fromId, toId, { speciesId, petName } = {}) {
      if (!valid(fromId) || !valid(toId) || fromId === toId) throw Error('请选择一位好友共养')
      if (!graph().canView(fromId, toId)) throw Error('只能邀请已建关系的好友共养')
      if (!species.isSpecies(speciesId)) throw Error('请选择要共养的宠物')
      if (!valid(petName) || Array.from(petName.trim()).length > 12) throw Error('请给共养宠物起一个 1–12 字的名字')
      if (activeBetween(fromId, toId)) throw Error('你们已经有一只共养宠物了')
      const pending = db.copetInvites.find(i => i.state === 'pending' &&
        ((i.fromId === fromId && i.toId === toId) || (i.fromId === toId && i.toId === fromId)))
      if (pending) return { ...pending }
      const row = { id: localCode('ci'), fromId, toId, speciesId, petName: petName.trim(),
        createdAt: now(), state: 'pending', copetId: null }
      db.copetInvites.push(row)
      record('copet_invite_sent', fromId)
      return { ...row }
    }

    function lookupInvite(id, userId) {
      const row = db.copetInvites.find(i => i.id === id)
      if (!row || (userId !== undefined && row.fromId !== userId && row.toId !== userId)) {
        throw Error('共养邀请已失效')
      }
      return row
    }

    function accept(id, userId, userName) {
      const row = lookupInvite(id, userId)
      if (row.toId !== userId) throw Error('请用接收方账号接受共养邀请')
      if (row.state === 'accepted' && row.copetId) return view(findCopet(row.copetId), userId)
      if (row.state !== 'pending') throw Error('共养邀请已失效')
      if (!graph().canView(row.fromId, row.toId)) throw Error('共养邀请已失效')
      if (activeBetween(row.fromId, row.toId)) throw Error('你们已经有一只共养宠物了')
      const copet = { id: localCode('cp'), owners: [row.fromId, row.toId], initiatorId: row.fromId,
        speciesId: row.speciesId, name: row.petName, history: [], collection: [], wish: null,
        granary: GRANARY_INITIAL, dailyTasks: {}, lifeStageState: null,
        createdAt: now(), active: true, soloOwnerId: null, unboundBy: null, unboundAt: null }
      db.copets.push(copet)
      row.state = 'accepted'
      row.copetId = copet.id
      record('copet_established', userId)
      return view(copet, userId)
    }

    function reject(id, userId) {
      const row = lookupInvite(id, userId)
      if (row.toId !== userId) throw Error('请用接收方账号处理共养邀请')
      if (row.state !== 'pending') throw Error('共养邀请已失效')
      row.state = 'rejected'
      record('copet_invite_rejected', userId)
      return { ...row }
    }

    function revoke(id, userId) {
      const row = lookupInvite(id, userId)
      if (row.fromId !== userId) throw Error('只有发起者能撤回共养邀请')
      if (row.state !== 'pending') throw Error('共养邀请已失效')
      row.state = 'revoked'
      return { ...row }
    }

    // 可见性：共养中双方都可见；解绑后只归单独所有者可见。
    function visibleTo(copet, userId) {
      if (!copet || !valid(userId)) return false
      return copet.active ? copet.owners.includes(userId) : copet.soloOwnerId === userId
    }

    function care(id, userId, userName, actionId, date = localDate()) {
      pet.getCareAction(actionId)
      const copet = findCopet(id)
      if (!copet || !copet.active || !copet.owners.includes(userId)) throw Error('这只共养宠物不在你的小屋里')
      // SX-03：喂食先验粮仓存量——不足时明确报错，这一笔不入账、存量不负数，
      // 不许静默失败装成功；非喂食动作不动粮仓。
      if (actionId === 'feed' && granaryOf(copet) < GRANARY_FEED_COST) {
        throw Error('粮仓里的食物不够这一次喂食了')
      }
      const { ls } = lifeStageApis()
      const beforePhaseId = copet.lifeStageState?.phaseId &&
        lifePhaseIndexOf(ls, copet.lifeStageState.phaseId) >= 0
        ? copet.lifeStageState.phaseId : 'new_arrival'
      const entry = { actionId, date, at: now(), byId: userId, byName: userName || '' }
      // 先在副本上验整条史（含新条目）再入账：坏日期若先 push 再抛错，
      // 坏条目会留在账本里，之后每次 view/care 都被 derivePet 抛错堵死。
      const after = pet.derivePet([...copet.history, entry])
      if (actionId === 'feed') copet.granary = granaryOf(copet) - GRANARY_FEED_COST
      copet.history.push(entry)
      // 阶段纪念改源（T3）：照料次数再多也不触发纪念；只有合并账本的
      // 共同经历跨过 life_stage RULES 门槛、advance 合段真上升时才留
      // 一张新段名纪念（同一段位只留一张，历史条目原文不回改）。
      let milestone = null
      const life = lifePhaseFor(copet, after)
      if (life && lifePhaseIndexOf(ls, life.phaseId) > lifePhaseIndexOf(ls, beforePhaseId) &&
          !copet.collection.some(e => e && e.kind === 'milestone' &&
            e.lifeStagePhaseId === life.phaseId)) {
        milestone = { id: localCode('b'), kind: 'milestone', source: 'milestone',
          lifeStagePhaseId: life.phaseId,
          name: '成长纪念 · ' + life.phaseName,
          text: copet.name + '在这个家里过日子，长到了「' + life.phaseName + '」：' +
            life.blurb + '这是你们两个人一起照顾出来的日子。',
          date, gotAt: entry.at }
        copet.collection.unshift(milestone)
      }
      // SX-01：这一笔让双方今日各至少照顾一次时，日级共同完成态闭合，
      // 当天往共同收藏记一条（同日幂等，只记一次）；collection 是双人共享
      // 收藏、双方 view 都能看到，即「入双方收藏」。未闭合时什么都不写、
      // 不留任何提示。手帐侧：成长手帐回放的是个人宠物账，共养收藏即共养手帐面。
      let daily = null
      const day = dayCareOf(copet, date)
      if (day.complete && !copet.collection.some(e => e.kind === 'daily_together' && e.date === date)) {
        const facts = copet.owners.flatMap(o => day.perOwner[o].entries
          .map(e => factLine(e.byName || 'TA', e))).join('；')
        daily = { id: localCode('b'), kind: 'daily_together', source: 'daily_together',
          name: '今日双人照顾 · 已共同完成',
          text: copet.name + '今天被你们两个人一起照顾了：' + facts + '。这一天收进你们的共同收藏里。',
          date, gotAt: entry.at }
        copet.collection.unshift(daily)
        // SX-03 回补与共同完成条目同条件同日幂等：闭合当天回补一次，不新造
        // 打卡/奖励事件，回补只体现在存量总数上（collection 不记粮仓明细）。
        copet.granary = granaryOf(copet) + GRANARY_DAILY_REFILL
      }
      record('copet_care', userId)
      return { entry: { ...entry }, milestone, daily, view: view(copet, userId) }
    }

    // SX-05（波十五）：一条共同期待——双方任一方可留/改同一条共享小期待，
    // 就挂在 copet 本体单个 wish 字段上（随整库持久化），不新造备忘系统；
    // 清空即回到 null 空态。非共养成员不可见也不可改（view 走 visibleTo、
    // 这里再验 active＋owners）。文案只是一句话文本本身，不带任何计数/配额。
    function setWish(id, userId, userName, text) {
      const copet = findCopet(id)
      if (!copet || !copet.active || !copet.owners.includes(userId)) throw Error('这只共养宠物不在你的小屋里')
      const clean = typeof text === 'string' ? text.trim() : ''
      if (!clean) {
        copet.wish = null
        record('copet_wish_cleared', userId)
        return view(copet, userId)
      }
      if (Array.from(clean).length > 60) throw Error('小期待写成一句话就好（60 字以内）')
      copet.wish = { text: clean, byId: userId, byName: userName || '', updatedAt: now() }
      record('copet_wish_set', userId)
      return view(copet, userId)
    }

    // SX-06（波十七）：每日共同小事接力——当日小事由日期确定性派生
    // （dailyTaskFor），任一共养方先落第一步（first），另一方落第二步
    // （relay）即完成；同一个人不能连落两步冒充接力。完成时往双人共享
    // collection 记一条事实条目（同日幂等，与 SX-01 同面）；不给粮仓
    // 回补、不加任何计数。未接力时什么都不写、不留提示（呈现层只列
    // 事实）。非成员/解绑后不可参与（与 care/setWish 同一口径报错）。
    function doDailyTask(id, userId, userName, date = localDate()) {
      const copet = findCopet(id)
      if (!copet || !copet.active || !copet.owners.includes(userId)) throw Error('这只共养宠物不在你的小屋里')
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) throw Error('日期应为 YYYY-MM-DD')
      copet.dailyTasks ||= {}
      const existing = copet.dailyTasks[date]
      if (existing && existing.steps.length >= 2) throw Error('今天这件小事已经完成了')
      if (existing && existing.steps.length === 1 && existing.steps[0].byId === userId) {
        throw Error('今天这件小事你已经先做了一步，另一位接上后就完成了')
      }
      const task = dailyTaskFor(copet, date)
      const role = existing ? 'relay' : 'first'
      const step = { role, byId: userId, byName: userName || '', at: now() }
      const rec = existing || { date, sceneId: task.sceneId, personaType: task.personaType, steps: [], completedAt: null }
      rec.steps.push(step)
      copet.dailyTasks[date] = rec
      let completed = null
      if (rec.steps.length === 2) {
        rec.completedAt = step.at
        if (!copet.collection.some(e => e.kind === 'daily_task_together' && e.date === date)) {
          completed = { id: localCode('b'), kind: 'daily_task_together', source: 'daily_task_together',
            name: '今日共同小事 · 已接力完成',
            text: copet.name + '今天的共同小事完成了：' + task.title + '。先做的是' +
              (rec.steps[0].byName || 'TA') + '，接上的是' + (step.byName || 'TA') +
              '。这一天收进你们的共同收藏里。',
            date, gotAt: step.at }
          copet.collection.unshift(completed)
        }
      }
      record('copet_daily_task', userId)
      return { step: { ...step }, completed, view: view(copet, userId) }
    }

    function unbind(id, userId) {
      const copet = findCopet(id)
      if (!copet || !copet.active || !copet.owners.includes(userId)) throw Error('这只共养宠物不在你的小屋里')
      copet.active = false
      copet.soloOwnerId = copet.initiatorId
      copet.unboundBy = userId
      copet.unboundAt = now()
      record('copet_unbound', userId)
      return view(copet, userId)
    }

    // 视图：成长与性格只吃合并后的双人照料史（derivePet 同一逻辑），
    // 另附每人各自的照料次数与最近一条，页面据此标注「是谁做的」。
    function view(copet, userId) {
      if (!copet) return null
      const derived = pet.derivePet(copet.history)
      // 关系锚呈现（SX-04）：一起养的第 N 天只读 copet.createdAt 既有字段，
      // 按本地日期含首尾计数（建立当天＝第 1 天）。nextMilestone 字段
      // 整件删除（STAGES 裁定 T3）：它原本直取旧 STAGES 下一段并带
      // pointsToNext／daysToNext 差额预告，与新口径「不报差额、不预告
      // 下一段」冲突，不改造成新口径预告、直接退场。
      // 阶段呈现切换（STAGES 裁定 T4）：view 的 stage／stageIndex 改出
      // 新三段——段位经 lifePhaseFor（T3，wire advance 合段守
      // copet.lifeStageState 地板）算，stage 只带新段 id／name／blurb，
      // stageIndex 为新段序号；lifeStage 字段同源同值一并给出。旧
      // growthProgress 呈现字段（growth）整件退场（裁定 T2 口径：
      // 差额／预告不许进呈现面）；derivePet 的 points／days／性格等
      // 内部数值保留不动。wire 取不到时 stage=null，不许拿旧段名冒充。
      const life = lifePhaseFor(copet, derived)
      const { ls } = lifeStageApis()
      const stage = life ? { id: life.phaseId, name: life.phaseName, blurb: life.blurb } : null
      const stageIndex = life ? lifePhaseIndexOf(ls, life.phaseId) : -1
      const startDay = String(copet.createdAt || '').slice(0, 10)
      const startMs = Date.parse(startDay + 'T00:00:00Z')
      const todayMs = Date.parse(localDate() + 'T00:00:00Z')
      const togetherDays = Number.isFinite(startMs) && Number.isFinite(todayMs)
        ? Math.max(1, Math.round((todayMs - startMs) / 86400000) + 1) : null
      const byPerson = {}
      for (const ownerId of copet.owners) {
        const mine = copet.history.filter(e => e.byId === ownerId)
        byPerson[ownerId] = { count: mine.length, lastAt: mine.length ? mine[mine.length - 1].at : null }
      }
      return { id: copet.id, owners: [...copet.owners], initiatorId: copet.initiatorId,
        speciesId: copet.speciesId, name: copet.name, createdAt: copet.createdAt,
        active: copet.active, soloOwnerId: copet.soloOwnerId,
        unboundBy: copet.unboundBy, unboundAt: copet.unboundAt,
        history: copet.history.map(e => ({ ...e })), collection: copet.collection.map(e => ({ ...e })),
        wish: copet.wish ? { ...copet.wish } : null,
        granary: granaryOf(copet),
        dailyTask: dailyTaskView(copet, localDate()),
        ...derived, stage, stageIndex, lifeStage: life, togetherDays, byPerson,
        todayCare: dayCareOf(copet, localDate()), mine: userId ? visibleTo(copet, userId) : false,
        partnerId: userId ? copet.owners.find(o => o !== userId) || null : null }
    }

    function listFor(userId) {
      return db.copets.filter(c => visibleTo(c, userId)).map(c => view(c, userId))
    }
    function listInvites(userId) {
      const pick = i => ({ ...i })
      return { incoming: db.copetInvites.filter(i => i.toId === userId && i.state === 'pending').map(pick),
        outgoing: db.copetInvites.filter(i => i.fromId === userId && i.state === 'pending').map(pick) }
    }
    return { invite, accept, reject, revoke, care, setWish, doDailyTask, unbind, view, listFor, listInvites,
      visibleTo, findCopet, activeBetween }
  }

  const api = { createCoPets, GRANARY_INITIAL, GRANARY_FEED_COST, GRANARY_DAILY_REFILL, dailyTaskFor }
  if (commonJS) module.exports = api
  else (globalThis.DailyAvatar ||= {}).copet = api
})()
