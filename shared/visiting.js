;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const { localDate } = commonJS ? require('./date') : globalThis.DailyAvatar.date
  const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
  const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
  const species = commonJS ? require('./species') : globalThis.DailyAvatar.species
  const { getState } = commonJS ? require('./states') : globalThis.DailyAvatar.states
  const { getMbtiType } = commonJS ? require('./tags') : globalThis.DailyAvatar.tags
  const identity = commonJS ? require('./identity') : globalThis.DailyAvatar.identity
  const renderedDress = commonJS ? require('./renderedDress') : globalThis.DailyAvatar.renderedDress
  const illustratedAvatar = commonJS ? require('./illustratedAvatar') : globalThis.DailyAvatar.illustratedAvatar
  // 生命阶段新口径（STAGES 裁定 T4，串门面）：广场投影的 stage 字符串
  // 只许出自 life_stage／life_stage_wire，惰性取（浏览器加载序中
  // visiting 早于 life_stage，故调用时才读）。段位经 advanceForPet 合段
  // 守地板（地板认 account.pet.lifeStageState，T1 起存），天数认
  // derivePet days，账本包与 store.computeLifeStage（T1）同形
  // （history＋collection＋chatFacts＋petlinkEntries，wire 按身份去重），
  // 保证同一宠物同日在广场与首屏一段名。wire 取不到时返回 null，
  // 呈现面不出阶段名，不许拿旧段名冒充。
  const lifeStageApis = () => {
    if (commonJS) {
      try { return { wire: require('./life_stage_wire'), ls: require('./life_stage') } }
      catch { return { wire: null, ls: null } }
    }
    const ns = globalThis.DailyAvatar || {}
    return { wire: ns.lifeStageWire || null, ls: ns.lifeStage || null }
  }
  function plazaStageName(db, account, derived) {
    const { wire, ls } = lifeStageApis()
    if (!wire || !ls || !account?.pet) return null
    try {
      let style = account.pet.personalityStyle || null
      if (!style) {
        try { style = petPersona.assignmentFor(account.illustrated?.libraryId || null,
          account.pet.personaType || null)?.feedback?.style || null } catch {}
      }
      let petlinkEntries = []
      try {
        const petlink = commonJS ? require('./petlink')
          : globalThis.DailyAvatar.petlink
        petlinkEntries = petlink.createPetLinks(db).journalEntries(account.user.id)
      } catch {}
      const petForWire = { daysTogether: derived.days, personalityStyle: style }
      const bundle = { history: account.pet.history || [],
        collection: account.pet.collection || [],
        chatFacts: account.pet.chatMemory?.facts || [], petlinkEntries }
      const advanced = wire.advanceForPet(account.pet.lifeStageState || undefined,
        petForWire, bundle)
      return advanced.phaseName
    } catch { return null }
  }

  // 宠物替主人社交：跟人直接互动有边界感与冒犯感，跟对方的宠物互动没有；
  // 人不好意思发自己、但很爱发宠物（Wang 2026-12-28 02:48 定调）。
  // 合同：串门默认关，开启须明示；广场只露宠物（形象/名字/物种/性格词/今日状态），
  // 绝不露主人任何身份信息（昵称、账号标识、openid 一律不进公开投影）；
  // 访客身份也只以宠物名义出现。关开关立刻不可见、不可互动。
  const DAILY_LIMIT = 3
  const KINDS = ['pat', 'gift', 'note']
  // 动态类型：主人只选类型与发不发，内容由宠物当日素材确定性拼成。
  const POST_KINDS = [
    { id: 'mood', name: '今天心情' },
    { id: 'task', name: '今日任务' },
    { id: 'fun', name: '有趣的事' } ]
  // 留一句话的护栏与好友留言同口径：本地词表过滤、拒绝链接、最长 60 字。
  const NOTE_BLOCKED = ['加微信', '加我微信', '扫码', '返现', '刷单', '博彩', '赌博', '色情', '裸聊',
    '代开发票', '办证', '贷款私聊', '点击链接', 'http://', 'https://', 'www.']
  const NOTE_MAX = 60
  function cleanNote(text) {
    if (typeof text !== 'string') throw new TypeError('留言须为文字')
    const value = text.trim()
    if (!value) throw new Error('先写一句话再留下')
    if (Array.from(value).length > NOTE_MAX) throw new Error('留言最多 ' + NOTE_MAX + ' 字')
    if (NOTE_BLOCKED.some(word => value.includes(word))) throw new Error('这句话里有不合适的内容，换个说法试试')
    return value
  }
  // 主人改过的动态正文走同一道护栏（敏感词/链接），长度上限比留言宽：
  // 动态是宠物的一段小记事，不是 60 字的一句话。
  const POST_TEXT_MAX = 140
  function cleanPostText(text) {
    if (typeof text !== 'string') throw new TypeError('动态内容须为文字')
    const value = text.trim()
    if (!value) throw new Error('动态内容不能为空')
    if (Array.from(value).length > POST_TEXT_MAX) throw new Error('动态最多 ' + POST_TEXT_MAX + ' 字')
    if (NOTE_BLOCKED.some(word => value.includes(word))) throw new Error('这段里有不合适的内容，换个说法试试')
    return value
  }

  function hash(text) {
    let value = 5381
    for (let i = 0; i < text.length; i++) value = ((value * 33) ^ text.charCodeAt(i)) >>> 0
    return value.toString(16).padStart(8, '0')
  }
  // 公开句柄只由账号标识单向派生，不含标识本身，广场与回访都只用句柄寻址。
  function handleFor(userId) {
    return 'v' + hash('visit:' + userId) + hash('pet:' + userId).slice(0, 4)
  }

  const now = () => new Date().toISOString()
  const valid = s => typeof s === 'string' && !!s.trim()

  // —— 广场差异化派生：差异只能来自这只宠物自己的历史（照料史＋收藏），
  // 不许随机、不许贴纸凑数；同史同结果，任何人复算都一样。——
  // 当前装扮的名字清单：rendered 成品装扮＋身份套装＋经典配饰，
  // 只取名字（宠物身上的东西），未知 id 跳过不抛错，广场永不因旧数据崩。
  function dressNamesOf(account) {
    const names = []
    const push = name => { if (name && !names.includes(name)) names.push(name) }
    try {
      for (const id of account.renderedDress?.itemIds || []) push(renderedDress.getItem(id)?.name)
    } catch {}
    try {
      for (const id of account.identityDress?.accIds || []) push(identity.getItem(id)?.name)
      push(identity.getGesture(account.identityDress?.gestureId)?.name)
    } catch {}
    try {
      const accId = account.illustrated?.accId
      if (accId) {
        const lib = illustratedAvatar.getLibrary(account.illustrated.libraryId)
        push(lib.accessories.find(a => a.id === accId)?.name)
      }
    } catch {}
    return names.slice(0, 5)
  }

  // 最近带回物：只算它自己带回的（排除别人送的与串门礼物、信件、里程碑）。
  function latestBringOf(account) {
    for (const e of account.pet?.collection || []) {
      if (!e?.name || e.source === 'gift' || e.source === 'visit') continue
      if (e.kind === 'letter' || e.kind === 'milestone') continue
      return { name: e.name, date: e.date || null }
    }
    return null
  }

  // 「它不一样的地方」：主句由照料构成（哪种照料占大头、占到什么程度）决定，
  // 副句依次取收藏里带回过 ≥2 次的宝贝、照料节奏、收藏偏好、成长阶段习惯——
  // 全部是确定性派生：同一份照料史＋收藏，永远生成同一句。
  function quirkFor(derived, collection = []) {
    const { counts } = derived.personality
    const total = derived.points
    if (!total) return '刚来不久，还在认人，先远远看着你。'
    const top = Math.max(counts.feed, counts.play, counts.pat, counts.talk || 0)
    const share = top / total
    let main
    if (share < 0.45) main = '三样照料都沾，什么都想试一下'
    else if (counts.feed === top) main = share >= 0.6 ? '被喂大的，见人先看手里有没有吃的' : '喂得最勤，鼻子比眼睛先认人'
    else if (counts.play === top) main = share >= 0.6 ? '被玩大的，见人先叼来玩具' : '陪玩陪得最勤，听见动静就竖起耳朵'
    else if ((counts.talk || 0) === top && counts.pat < top) main = share >= 0.6 ? '被说话说大的，见人先接话' : '说话说得最勤，耳朵总等着下半句'
    else main = share >= 0.6 ? '被摸头摸大的，见人先歪头' : '摸头摸得最勤，脑袋总往人手边凑'
    const own = (collection || []).filter(e => e?.name && e.source !== 'gift' && e.source !== 'visit' &&
      e.kind !== 'letter' && e.kind !== 'milestone')
    const byName = new Map()
    for (const e of own) byName.set(e.name, (byName.get(e.name) || 0) + 1)
    const favorite = [...byName.entries()].sort((a, b) => b[1] - a[1])[0]
    let sub = ''
    if (favorite && favorite[1] >= 2) sub = '「' + favorite[0] + '」带回过 ' + favorite[1] + ' 次，是它的宝贝'
    else if (total >= 3 && derived.days === 1) sub = '一天里被围着转，热闹得很'
    else if (derived.days >= 3 && total === derived.days) sub = '每天只被照顾一次，很有分寸'
    else if (derived.days >= 2 && total / derived.days >= 2.5) sub = '一来就是连着好几下，黏起人来没够'
    else {
      const objects = own.filter(e => e.kind === 'object').length
      const stories = own.length - objects
      if (objects > stories && objects >= 2) sub = '带回来的多半是小物件，兜里总有收获'
      else if (stories > objects && stories >= 2) sub = '带回来的多半是路上见闻，满脑子故事'
      else if (derived.stage.habit) sub = derived.stage.habit
    }
    return sub ? main + '；' + sub + '。' : main + '。'
  }

  function createVisiting(db = {}) {
    db.visitPrefs ||= {}
    db.visitEvents ||= []
    db.visitReadAt ||= {}
    db.visitPosts ||= []
    db.visitPetLikes ||= []
    const accounts = () => db.accounts || []
    const petOf = account => account?.illustrated
      ? { petName: account.illustrated.cubName, speciesId: account.illustrated.libraryId || 'spoon_rabbit' }
      : null
    const isOpen = userId => db.visitPrefs[userId]?.open === true

    function setOpen(userId, open) {
      if (!valid(userId)) throw new Error('请先创建或选择账号')
      db.visitPrefs[userId] = { open: open === true, updatedAt: now() }
      return db.visitPrefs[userId].open
    }

    function todayStateOf(account, date) {
      const r = (account.records || [])[0]
      if (!r || r.withdrawn || r.date !== date) return null
      return { stateId: r.stateId, word: r.word || getState(r.stateId).zh, text: r.text }
    }

    // 广场投影：只有宠物字段。条目里不出现主人昵称、账号 id、openid，
    // 寻址只用单向句柄；关闭串门后下一次读取立刻消失。
    function plaza(viewerId, date = localDate()) {
      const entries = []
      for (const account of accounts()) {
        const { user } = account
        if (!user || user.id === viewerId || account.sample || account.demo) continue
        if (!isOpen(user.id)) continue
        const mine = petOf(account)
        if (!mine) continue
        const derived = pet.derivePet(account.pet?.history || [])
        // 徽章是宠物身上佩戴的自选标签，随宠物出镜，不含主人身份信息。
        const mbtiTag = getMbtiType(account.pet?.mbti)
        entries.push({ handle: handleFor(user.id), petName: mine.petName,
          speciesId: mine.speciesId, speciesName: species.get(mine.speciesId).name,
          personality: derived.personality.word, stage: plazaStageName(db, account, derived),
          mbti: mbtiTag ? { label: mbtiTag.label, color: mbtiTag.color } : null,
          todayState: todayStateOf(account, date),
          // 差异化字段：全部由这只宠物自己的照料史与收藏派生，同史同结果。
          quirk: quirkFor(derived, account.pet?.collection || []),
          latestBring: latestBringOf(account),
          dress: dressNamesOf(account),
          likeCount: db.visitPetLikes.filter(l => l.targetUserId === user.id).length,
          liked: db.visitPetLikes.some(l => l.targetUserId === user.id && l.visitorId === viewerId) })
      }
      return entries
    }

    // 给广场上的宠物点赞：一人一赞、可取消，不占串门次数——点赞是公开的轻动作。
    function likePet(visitor, handle) {
      if (!visitor?.user) throw new Error('请先创建或选择账号')
      if (!petOf(visitor)) throw new Error('先领养一只宠物，它替你出门串门')
      const target = resolve(handle)
      if (!target || target.user.id === visitor.user.id) throw new Error('这只宠物不在串门广场上')
      if (!isOpen(target.user.id) || !petOf(target)) throw new Error('对方暂时没有开放串门')
      const i = db.visitPetLikes.findIndex(l => l.targetUserId === target.user.id && l.visitorId === visitor.user.id)
      if (i >= 0) db.visitPetLikes.splice(i, 1)
      else db.visitPetLikes.push({ visitorId: visitor.user.id, targetUserId: target.user.id, at: now() })
      return { liked: i < 0, likeCount: db.visitPetLikes.filter(l => l.targetUserId === target.user.id).length }
    }

    function resolve(handle) {
      if (!valid(handle)) return null
      return accounts().find(a => a.user && handleFor(a.user.id) === handle) || null
    }

    function todayCount(visitorId, targetUserId, date) {
      return db.visitEvents.filter(e => e.visitorId === visitorId &&
        e.targetUserId === targetUserId && e.date === date).length
    }
    function remaining(visitorId, handle, date = localDate()) {
      const target = resolve(handle)
      if (!target) return 0
      return Math.max(0, DAILY_LIMIT - todayCount(visitorId, target.user.id, date))
    }

    // 访客动作的共用执行体：串门小屋与广场投喂走同一条链——
    // 同一个每日次数池、同样的礼物落收藏、同样的宠物口吻回执。
    function applyAction(visitor, target, action, { date, at, nextId, postId = null }) {
      const mine = petOf(visitor)
      if (!KINDS.includes(action.kind)) throw new Error('未知串门动作')
      if (todayCount(visitor.user.id, target.user.id, date) >= DAILY_LIMIT) {
        throw new Error('今天已经来过 ' + DAILY_LIMIT + ' 次啦，明天再来串门')
      }
      const targetPet = petOf(target)
      const event = { id: nextId('ve'), visitorId: visitor.user.id,
        visitorPetName: mine.petName, visitorSpeciesId: mine.speciesId,
        targetUserId: target.user.id, kind: action.kind, date, at, postId }
      let reaction = null
      if (action.kind === 'pat') {
        reaction = pet.reactionFor('pat', targetPet.petName,
          target.user.id + '|' + date + '|' + todayCount(visitor.user.id, target.user.id, date))
        event.reaction = reaction
      } else if (action.kind === 'gift') {
        const item = pet.ALL_BRING_ITEMS.find(i => i.id === action.itemId)
        if (!item) throw new Error('请选择要送的小礼物')
        target.pet ||= { history: [], collection: [] }
        target.pet.collection ||= []
        target.pet.collection.unshift({ id: nextId('b'), kind: item.kind, name: item.name,
          text: item.text, source: 'visit', itemId: item.id, fromPet: mine.petName, date, gotAt: at })
        event.itemId = item.id
        event.itemName = item.name
        reaction = targetPet.petName + '把' + item.name + '闻了又闻，拖回窝里藏好了。'
        event.reaction = reaction
      } else {
        event.text = cleanNote(action.text)
      }
      db.visitEvents.unshift(event)
      const handle = handleFor(target.user.id)
      return { kind: action.kind, reaction, petName: targetPet.petName,
        handle, remaining: remaining(visitor.user.id, handle, date),
        ...(event.itemName && { itemName: event.itemName }), ...(event.text && { text: event.text }) }
    }

    // 访客动作：摸摸头（宠物自己的反应台词）、留小礼物（从带回物池选，
    // 落进对方收藏，来源只记访客宠物名）、留一句话（护栏同好友留言）。
    // 好友侧原有串门互动走这条；广场面对陌生人只开放点赞/公开评论/投喂（见动态流）。
    function act(visitor, handle, action = {}, { date = localDate(), at = now(), nextId } = {}) {
      if (!visitor?.user) throw new Error('请先创建或选择账号')
      if (!petOf(visitor)) throw new Error('先领养一只宠物，它替你出门串门')
      const target = resolve(handle)
      if (!target || target.user.id === visitor.user.id) throw new Error('这只宠物不在串门广场上')
      if (!isOpen(target.user.id) || !petOf(target)) throw new Error('对方暂时没有开放串门')
      return applyAction(visitor, target, action, { date, at, nextId })
    }

    // —— 宠物动态流（广场第一期最终口径）：主人通过宠物展示，动态全以宠物
    // 口吻与视角拼成，主人只选类型与发不发；广场上不出现任何关于人的东西。
    // 访客对动态与展示宠物只能做三件事：点赞、公开评论、投喂——
    // 没有私信、没有一对一通道，广场内也不设加好友/建关系入口。——
    function findPost(postId) {
      return db.visitPosts.find(p => p.id === postId) || null
    }
    function postAuthor(post) {
      return accounts().find(a => a.user?.id === post.authorId) || null
    }
    function pickLine(lines, seed) {
      return lines[parseInt(hash(String(seed)), 16) % lines.length]
    }
    const MOOD_TAILS = ['把耳朵竖起来听了听风，觉得这一天还不错。',
      '在窗台边趴了一会儿，把心情晒得暖暖的。',
      '走路时故意踩了踩自己的影子，踩中了三回。',
      '给自己留了一小块安静，谁来都不许抢。',
      '鼻子先开心起来，眼睛随后也笑弯了。']
    const MOOD_QUIET = ['今天还没挑好心情，就先把自己晒成暖暖的一团。',
      '今天的心情还在路上，先给大家看看我晒太阳的样子。',
      '今天不说话，趴着看云慢慢走。']
    const TASK_LINES = {
      feed: '今日任务：把碗里的饭吃得干干净净，一粒不剩。',
      play: '今日任务：把最喜欢的玩具找出来，陪它玩到尽兴。',
      pat: '今日任务：找一个舒服的掌心，认真蹭够三下。' }
    const FUN_FALLBACKS = ['今天在门口数路过的云，一共七朵，第八朵被风吹散了。',
      '今天发现影子跑得比自己快，追了它一路。',
      '今天把呼噜打出了节奏，自己听入了迷。']

    // 草稿由宠物当日状态/照料/带回物确定性拼成：同输入永远同一稿；
    // 只用宠物自己的素材（状态词、带回物原文），绝不引用主人写的状态文字。
    // sources 逐项标注这稿的每部分来自哪件经历（主人要能一眼看懂「它为什么
    // 这样写」）；没有任何主人素材时，宠物有它自己的一天（晒太阳、数云），
    // 照样成稿——来源如实标 petday，不冒充真经历（MECHANICS_DETAIL 第一节）。
    function draftPost(account, kind, date = localDate()) {
      const mine = account && petOf(account)
      if (!mine) throw new Error('先领养一只宠物，它替你发动态')
      const meta = POST_KINDS.find(k => k.id === kind)
      if (!meta) throw new Error('未知动态类型')
      const history = account.pet?.history || []
      const seed = mine.petName + '|' + date + '|' + kind
      let text, stateWord = null, itemName = null
      const sources = []
      if (kind === 'mood') {
        const state = todayStateOf(account, date)
        if (state) {
          stateWord = state.word
          text = '今天的心情是「' + state.word + '」。' + pickLine(MOOD_TAILS, seed + '|' + state.word)
          sources.push({ from: 'state', label: '今天记的状态词「' + state.word + '」（只用词，不用你写的原话）' })
          sources.push({ from: 'petday', label: '后半句是它自己今天的小动作' })
        } else {
          text = pickLine(MOOD_QUIET, seed)
          sources.push({ from: 'petday', label: '今天还没记状态——这条写的是它自己的一天' })
        }
      } else if (kind === 'task') {
        // 今日任务只排三件日常照料（MECHANICS_DETAIL §1.3 写死）：说说话是
        // 逗它的互动，不进任务面——不然「全部完成」永远等不到。
        const TASK_CARE = pet.CARE_ACTIONS.filter(a => a.id !== 'talk')
        const doneToday = new Set(history.filter(e => e.date === date).map(e => e.actionId))
        const missing = TASK_CARE.map(a => a.id).filter(id => !doneToday.has(id))
        text = missing.length ? TASK_LINES[missing[0]] : '今日任务全部完成，剩下的时间用来发呆和晒太阳。'
        const doneNames = TASK_CARE.filter(a => doneToday.has(a.id)).map(a => a.name)
        const missNames = TASK_CARE.filter(a => missing.includes(a.id)).map(a => a.name)
        sources.push({ from: 'care', label: '按今天的照料进度排的：已做 ' +
          (doneNames.join('、') || '无') + '，还差 ' + (missNames.join('、') || '无') })
      } else {
        const collection = account.pet?.collection || []
        const todays = collection.find(e => e?.name && e.date === date &&
          e.source !== 'gift' && e.source !== 'visit' && e.kind !== 'letter' && e.kind !== 'milestone')
        const bring = todays || latestBringOf(account)
        if (bring) {
          itemName = bring.name
          const full = collection.find(e => e.name === bring.name && e.text)
          text = '今天带回了「' + bring.name + '」。' + (full?.text || '')
          sources.push({ from: 'bring', label: (todays ? '今天' : '最近') + '带回的「' + bring.name + '」和它写下的那段话' })
        } else {
          text = pickLine(FUN_FALLBACKS, seed)
          sources.push({ from: 'petday', label: '还没有带回物——这条写的是它自己的一天' })
        }
      }
      // 心情稿的收尾口吻按先天人格型走（人格第一轴）：同一句状态词，
      // ENTP 型的它收尾是逗你笑，INFJ 型的它收尾是陪你叹气——口吻是它的
      // 脾气，不是模板。来源如实标注，主人一眼能看出这句哪来的。
      if (kind === 'mood') {
        const profile = petPersona.assignmentFor(mine.speciesId)
        const tail = profile && petPersona.feedbackLine(mine.speciesId, seed)
        if (tail) {
          text += tail
          sources.push({ from: 'persona', label: '收尾这句是它天生脾气（' + profile.label + '）的说法' })
        }
      }
      return { kind, kindName: meta.name, text, stateWord, itemName, sources, ready: true }
    }

    // 发布：主人在草稿上改过的正文优先（宠物写、主人发——主人有最终改字权），
    // 改稿走 cleanPostText 护栏；没传 text 就发原稿。edited 只存账本不进投影
    // （投影字段全集写死，见 plaza_feed 合同）。
    function publishPost(account, kind, { date = localDate(), at = now(), nextId, text } = {}) {
      if (!account?.user) throw new Error('请先创建或选择账号')
      if (!isOpen(account.user.id)) throw new Error('先开启串门，它才能在广场发动态')
      const draft = draftPost(account, kind, date)
      const finalText = text == null ? draft.text : cleanPostText(text)
      const post = { id: nextId('vp'), authorId: account.user.id, kind: draft.kind,
        kindName: draft.kindName, text: finalText, stateWord: draft.stateWord,
        itemName: draft.itemName, edited: finalText !== draft.text, date, at,
        likes: [], comments: [], commentsOpen: true }
      db.visitPosts.unshift(post)
      return projectPost(post, account, account.user.id)
    }

    // 动态投影：只有宠物字段与公开互动（赞数、公开评论、投喂礼物名），
    // 作者信息只到宠物为止；评论同样只露评论者的宠物名。
    function projectPost(post, author, viewerId) {
      const mine = petOf(author)
      const gifts = db.visitEvents.filter(e => e.postId === post.id && e.kind === 'gift').map(e => e.itemName)
      return { id: post.id, handle: handleFor(post.authorId), petName: mine.petName,
        speciesId: mine.speciesId, speciesName: species.get(mine.speciesId).name,
        kind: post.kind, kindName: post.kindName, text: post.text,
        stateWord: post.stateWord, itemName: post.itemName, date: post.date, at: post.at,
        likeCount: post.likes.length, liked: post.likes.includes(viewerId),
        commentsOpen: post.commentsOpen !== false,
        comments: post.comments.map(c => ({ id: c.id, fromPetName: c.fromPetName,
          fromSpeciesId: c.fromSpeciesId, text: c.text, at: c.at })),
        gifts }
    }

    function feed(viewerId, date = localDate()) {
      const out = []
      for (const post of db.visitPosts) {
        if (post.authorId === viewerId) continue
        const author = postAuthor(post)
        if (!author || !isOpen(post.authorId) || !petOf(author)) continue
        out.push(projectPost(post, author, viewerId))
      }
      return out
    }
    function myPosts(ownerId) {
      const author = accounts().find(a => a.user?.id === ownerId)
      if (!author) return []
      return db.visitPosts.filter(p => p.authorId === ownerId).map(p => projectPost(p, author, ownerId))
    }
    function petPosts(handle, viewerId) {
      const author = resolve(handle)
      if (!author || !isOpen(author.user.id)) return []
      return db.visitPosts.filter(p => p.authorId === author.user.id)
        .map(p => projectPost(p, author, viewerId))
    }

    function likePost(visitorId, postId) {
      const post = findPost(postId)
      const author = post && postAuthor(post)
      if (!post || !author || post.authorId === visitorId || !isOpen(post.authorId)) {
        throw new Error('这条动态不在广场上')
      }
      const i = post.likes.indexOf(visitorId)
      if (i >= 0) post.likes.splice(i, 1)
      else post.likes.push(visitorId)
      return { liked: i < 0, likeCount: post.likes.length }
    }

    // 公开评论：以宠物身份发言，全员可见；护栏与留言同口径（敏感词/链接/60 字）。
    function commentPost(visitor, postId, text, { at = now(), nextId } = {}) {
      if (!visitor?.user) throw new Error('请先创建或选择账号')
      const mine = petOf(visitor)
      if (!mine) throw new Error('先领养一只宠物，它替你出门串门')
      const post = findPost(postId)
      const author = post && postAuthor(post)
      if (!post || !author || post.authorId === visitor.user.id || !isOpen(post.authorId)) {
        throw new Error('这条动态不在广场上')
      }
      if (post.commentsOpen === false) throw new Error('这条动态关了评论')
      const comment = { id: nextId('vc'), fromUserId: visitor.user.id,
        fromPetName: mine.petName, fromSpeciesId: mine.speciesId, text: cleanNote(text), at }
      post.comments.push(comment)
      return { id: comment.id, fromPetName: comment.fromPetName,
        fromSpeciesId: comment.fromSpeciesId, text: comment.text, at: comment.at }
    }
    // 删评与关评只归动态作者的主人：别人删不了、关不了。
    function deleteComment(ownerId, postId, commentId) {
      const post = findPost(postId)
      if (!post || post.authorId !== ownerId) throw new Error('只能管理自家宠物的动态')
      const i = post.comments.findIndex(c => c.id === commentId)
      if (i < 0) return false
      post.comments.splice(i, 1)
      return true
    }
    function setCommentsOpen(ownerId, postId, open) {
      const post = findPost(postId)
      if (!post || post.authorId !== ownerId) throw new Error('只能管理自家宠物的动态')
      post.commentsOpen = open === true
      return post.commentsOpen
    }

    // 对动态投喂：沿用串门礼物池与每日次数护栏，落作者收藏、宠物口吻回执。
    function giftPost(visitor, postId, itemId, { date = localDate(), at = now(), nextId } = {}) {
      if (!visitor?.user) throw new Error('请先创建或选择账号')
      if (!petOf(visitor)) throw new Error('先领养一只宠物，它替你出门串门')
      const post = findPost(postId)
      const author = post && postAuthor(post)
      if (!post || !author || post.authorId === visitor.user.id || !isOpen(post.authorId) || !petOf(author)) {
        throw new Error('这条动态不在广场上')
      }
      return applyAction(visitor, author, { kind: 'gift', itemId }, { date, at, nextId, postId })
    }

    // 主人侧聚合回执：按访客宠物分组，只露对方宠物名与物种，
    // 不露访客主人身份；带句柄供一键回访。
    function inbox(ownerId) {
      const after = db.visitReadAt[ownerId] || ''
      const groups = new Map()
      for (const e of db.visitEvents) {
        if (e.targetUserId !== ownerId || e.at <= after) continue
        if (!groups.has(e.visitorId)) {
          groups.set(e.visitorId, { visitorHandle: handleFor(e.visitorId),
            visitorPetName: e.visitorPetName, visitorSpeciesId: e.visitorSpeciesId,
            count: 0, pat: 0, gifts: [], notes: [], lastAt: e.at })
        }
        const g = groups.get(e.visitorId)
        g.count++
        if (e.kind === 'pat') g.pat++
        else if (e.kind === 'gift') g.gifts.push(e.itemName)
        else if (e.kind === 'note') g.notes.push(e.text)
        if (e.at > g.lastAt) g.lastAt = e.at
      }
      return [...groups.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt))
    }
    // 打开回响页时一次性划定已读边界，之后到的来访进下一批。
    function markRead(ownerId) {
      const groups = inbox(ownerId)
      const latest = db.visitEvents.find(e => e.targetUserId === ownerId)
      db.visitReadAt[ownerId] = latest?.at || now()
      return groups
    }

    // 今日访客故事：宠物把来访带回给主人的一段话，按访客宠物逐个点名，
    // 只讲宠物之间的事，主人不入镜。
    function story(ownerId, date = localDate()) {
      const target = accounts().find(a => a.user?.id === ownerId)
      const mine = target && petOf(target)
      if (!mine) return null
      const events = db.visitEvents.filter(e => e.targetUserId === ownerId && e.date === date)
      if (!events.length) return null
      const byVisitor = new Map()
      for (const e of events.slice().reverse()) {
        if (!byVisitor.has(e.visitorId)) byVisitor.set(e.visitorId, { petName: e.visitorPetName, parts: [] })
        const v = byVisitor.get(e.visitorId)
        if (e.kind === 'pat') v.parts.push('摸了摸' + mine.petName + '的头')
        else if (e.kind === 'gift') v.parts.push('送来「' + e.itemName + '」')
        else if (e.kind === 'note') v.parts.push('留了一句话')
      }
      const visitors = [...byVisitor.values()]
      const text = '今天有 ' + visitors.length + ' 只小客人来串门。' +
        visitors.map(v => '「' + v.petName + '」' + v.parts.join('，') + '。').join('')
      return { name: '今日访客故事', text, date, visitors: visitors.map(v => v.petName) }
    }

    return { isOpen, setOpen, plaza, resolve, act, inbox, markRead, story, remaining, todayCount,
      likePet, draftPost, publishPost, feed, myPosts, petPosts,
      likePost, commentPost, deleteComment, setCommentsOpen, giftPost }
  }

  // 本机注销时清理串门私有数据：开关、已读边界、来访记录、点赞与动态一并去掉；
  // 别家动态下以该账号宠物名义留下的公开评论与点赞也随之清除。
  // 收藏里的串门礼物只记访客宠物名（无账号标识），随账号整体清除，不在此处理。
  function eraseAccount(db, id) {
    delete db.visitPrefs?.[id]
    delete db.visitReadAt?.[id]
    db.visitEvents = (db.visitEvents || []).filter(e => e.targetUserId !== id && e.visitorId !== id)
    db.visitPetLikes = (db.visitPetLikes || []).filter(l => l.targetUserId !== id && l.visitorId !== id)
    db.visitPosts = (db.visitPosts || []).filter(p => p.authorId !== id)
    for (const p of db.visitPosts) {
      p.likes = (p.likes || []).filter(u => u !== id)
      p.comments = (p.comments || []).filter(c => c.fromUserId !== id)
    }
  }

  const api = { createVisiting, handleFor, cleanNote, cleanPostText, eraseAccount, DAILY_LIMIT, NOTE_MAX, POST_TEXT_MAX, KINDS, POST_KINDS }
  if (commonJS) module.exports = api
  else (globalThis.DailyAvatar ||= {}).visiting = api
})()
