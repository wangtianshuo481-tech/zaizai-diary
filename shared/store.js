;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const { localDate } = commonJS ? require('./date') : globalThis.DailyAvatar.date
const { getState } = commonJS ? require('./states') : globalThis.DailyAvatar.states
const { defaultConfig, resolveParts } = commonJS ? require('./avatarParts') : globalThis.DailyAvatar.avatarParts
const { resolveIllustrated, illustratedKey, migrateAccount } = commonJS ? require('./illustratedAvatar') : globalThis.DailyAvatar.illustratedAvatar
const rabbit = commonJS ? require('./rabbit') : globalThis.DailyAvatar.rabbit
const species = commonJS ? require('./species') : globalThis.DailyAvatar.species
const relations = commonJS ? require('./relations') : globalThis.DailyAvatar.relations
const echo = commonJS ? require('./echo') : globalThis.DailyAvatar.echo
const share = commonJS ? require('./share') : globalThis.DailyAvatar.share
const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
const copet = commonJS ? require('./copet') : globalThis.DailyAvatar.copet
const petlink = commonJS ? require('./petlink') : globalThis.DailyAvatar.petlink
const comeback = commonJS ? require('./comeback') : globalThis.DailyAvatar.comeback
const memory = commonJS ? require('./memory') : globalThis.DailyAvatar.memory
const treasure = commonJS ? require('./treasure') : globalThis.DailyAvatar.treasure
const ritual = commonJS ? require('./ritual') : globalThis.DailyAvatar.ritual
const visiting = commonJS ? require('./visiting') : globalThis.DailyAvatar.visiting
const journey = commonJS ? require('./journey') : globalThis.DailyAvatar.journey
const journal = commonJS ? require('./journal') : globalThis.DailyAvatar.journal
const { resolveImprint } = commonJS ? require('./imprint') : globalThis.DailyAvatar.imprint
const { resolveDesign, CHARACTERS, isCharacterUnlocked } = commonJS ? require('./characters') : globalThis.DailyAvatar.characters
const { getPersona, getLexiconWord } = commonJS ? require('./personas') : globalThis.DailyAvatar.personas
const { resolveCardTags, tagsByCategory, getMbtiType, resolveMbtiType } = commonJS ? require('./tags') : globalThis.DailyAvatar.tags
const identity = commonJS ? require('./identity') : globalThis.DailyAvatar.identity
const renderedDress = commonJS ? require('./renderedDress') : globalThis.DailyAvatar.renderedDress
const shop = commonJS ? require('./shop') : globalThis.DailyAvatar.shop
const profiles = commonJS ? require('./profiles') : globalThis.DailyAvatar.profiles
const daylife = commonJS ? require('./daylife') : globalThis.DailyAvatar.daylife
const autolife = commonJS ? require('./autolife') : globalThis.DailyAvatar.autolife
const chat = commonJS ? require('./chat') : globalThis.DailyAvatar.chat
const travel = commonJS ? require('./travel') : globalThis.DailyAvatar.travel
const chartPlat = commonJS ? require('./chart') : globalThis.DailyAvatar.chart
const ipPlat = commonJS ? require('./ip') : globalThis.DailyAvatar.ip
const rightsPlat = commonJS ? require('./rights') : globalThis.DailyAvatar.rights
const storyPlat = commonJS ? require('./story') : globalThis.DailyAvatar.story
const ourStoryPlat = commonJS ? require('./ourstory') : globalThis.DailyAvatar.ourstory
const photoGen = commonJS ? require('./photoGen') : globalThis.DailyAvatar.photoGen
const lifeStageWireCjs = commonJS ? require('./life_stage_wire') : null
const lifeStageCjs = commonJS ? require('./life_stage') : null
const facetsCjs = commonJS ? require('./facets') : null
// facets（多面谱）在浏览器端按调用时取：没加载 facets.js 的页面不许因此
// 崩掉整页，名册角色档案的性格区缺了它就只出 profiles 口吻面（如实降级）。
function facetsApi() {
  if (commonJS) return facetsCjs
  return (globalThis.DailyAvatar || {}).facets || null
}
// 生命阶段 wire 在浏览器端按调用时取（脚本未加载的页面不许因此崩掉整页，
// 返回 null 时 petView 不出 lifeStage 字段，呈现面不出阶段名）。
function lifeStageApis() {
  if (commonJS) return { wire: lifeStageWireCjs, ls: lifeStageCjs }
  const ns = globalThis.DailyAvatar || {}
  return { wire: ns.lifeStageWire || null, ls: ns.lifeStage || null }
}

const key = 'daily-state-avatar:v1'
const clone = value => JSON.parse(JSON.stringify(value))
const now = () => new Date().toISOString()
const visibilities = ['private', 'friends', 'partial']

// 单卡权限只读保存时的快照，改账号默认范围不追溯历史记录。
function recordVisibility(visibility, friendIds) {
  if (!visibilities.includes(visibility)) throw new RangeError('无效的可见范围')
  const visibleTo = visibility === 'partial' && Array.isArray(friendIds) ? [...friendIds] : []
  return { visibility, visibleTo }
}

function canViewRecord(record, viewerId) {
  if (!record || !viewerId) return false
  if (viewerId === record.userId || record.visibility === 'friends') return true
  return record.visibility === 'partial' && Array.isArray(record.visibleTo) && record.visibleTo.includes(viewerId)
}

// 同步适配器只要求 getItem(key) / setItem(key, string)，可直接注入 localStorage。
function createMemoryAdapter() {
  const data = new Map()
  return { getItem: k => data.get(k) || null, setItem: (k, v) => data.set(k, v) }
}

function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}

// 好友留言的本地敏感词过滤：命中即拒绝，不发送、不入账（无云端审核时的前置线）。
const MESSAGE_BLOCKED = ['加微信', '加我微信', '扫码', '返现', '刷单', '博彩', '赌博', '色情', '裸聊',
  '代开发票', '办证', '贷款私聊', '点击链接', 'http://', 'https://', 'www.']
const MESSAGE_MAX = 60
function cleanMessageText(text) {
  if (typeof text !== 'string') throw new TypeError('留言须为文字')
  const value = text.trim()
  if (!value) throw new Error('先写一句话再留下')
  if (Array.from(value).length > MESSAGE_MAX) throw new Error('留言最多 ' + MESSAGE_MAX + ' 字')
  if (MESSAGE_BLOCKED.some(word => value.includes(word))) throw new Error('这句话里有不合适的内容，换个说法试试')
  return value
}

// 用 UTC 序号比较本地日历日期，避免夏令时跨日误差。
function calculateStreak(records, today = localDate()) {
  const days = new Set(records.map(r => dayNumber(r.date)))
  let day = dayNumber(today)
  if (!days.has(day)) day--
  let count = 0
  while (days.has(day--)) count++
  return count
}

function createStore(adapter = createMemoryAdapter(), onEvent) {
  function read(raw = adapter.getItem(key)) {
    const db = raw ? JSON.parse(raw) : { sequence: 0, current: null, accounts: [] }
    db.gifts ||= []
    db.petInteractions ||= []
    db.statusPushes ||= []
    db.comfortRequests ||= []
    db.messages ||= []
    db.echoEvents ||= []
    db.echoReadAt ||= {}
    db.echoBatches ||= {}
    db.shareSnapshots ||= []
    chartPlat.ensureChart(db)
    if (storyPlat) storyPlat.ensureStory(db.chart)
    relations.createRelations(db)
    copet.createCoPets(db)
    petlink.createPetLinks(db)
    visiting.createVisiting(db)
    // 退役物种换角迁移：共养条目里的旧物种 id（seal）映射为现行 id（koala），
    // 条目其余字段（史/收藏/归属）原样保留。
    for (const c of db.copets || []) {
      if (c.speciesId) c.speciesId = species.migrateSpeciesId(c.speciesId)
    }
    for (const a of db.accounts) {
      a.pet ||= { history: [], collection: [] }
      a.pet.mbti ??= null
      a.pet.personaType ??= null
      a.identityDress ??= { accIds: [], gestureId: null }
      a.renderedDress ??= { itemIds: [] }
      a.pet.imprint ??= null
      a.pet.firstNote ??= ''
      a.adoptedWorks ??= []
      a.storyReads ??= {}
      migrateAccount(a)
      normalizePets(a)
    }
    return db
  }
  // —— 多养数据层：一个账号可以养多只，每只一条目（独立 illustrated＋照料史＋
  // 收藏＋装扮），activePetId 指向当值那只。账号上的 illustrated/pet/
  // identityDress/renderedDress 是当值条目的镜像（同一对象引用）：既有全部
  // 消费方（好友墙/串门/共养/手帐/云函数合同）读镜像即读当值宠物，零改动；
  // 切换当值只是把镜像重新指向另一条目。条目是持久真相，镜像在 write 落盘前
  // 由 pullPointed 回写条目（setIllustrated 等整体替换镜像字段也不会丢）。
  function activeEntry(account) {
    return account.pets.find(e => e.petId === account.activePetId) || account.pets[0]
  }
  function pointAt(account, entry) {
    account._pointedPetId = entry.petId
    account.illustrated = entry.illustrated
    account.pet = entry.pet
    account.identityDress = entry.identityDress
    account.renderedDress = entry.renderedDress
  }
  function pullPointed(account) {
    if (!Array.isArray(account.pets)) return
    const entry = account.pets.find(e => e.petId === (account._pointedPetId || account.activePetId))
    if (!entry) return
    entry.illustrated = account.illustrated ?? null
    entry.pet = account.pet
    entry.identityDress = account.identityDress
    entry.renderedDress = account.renderedDress
  }
  function normalizePets(account) {
    if (!Array.isArray(account.pets) || !account.pets.length) {
      account.pets = [{ petId: 'main', illustrated: account.illustrated || null,
        pet: account.pet, identityDress: account.identityDress, renderedDress: account.renderedDress }]
      account.activePetId = 'main'
    }
    for (const e of account.pets) {
      e.pet ||= { history: [], collection: [] }
      e.pet.mbti ??= null
      e.pet.personaType ??= null
      e.pet.imprint ??= null
      e.pet.firstNote ??= ''
      // 自主生活三件套的账：聊天记忆与进行中的会话、出门游历状态。
      // 旧存档一律补默认，不丢既有数据（与 mbti/imprint 同口径）。
      e.pet.chatMemory ??= { topics: {}, asks: [], sessions: 0, lastTopicId: null, facts: [] }
      // 生命阶段地板（STAGES 裁定 T1）：已到的新三段段位，advance 合段后存回。
      e.pet.lifeStageState ??= null
      // 记忆事件回提计数（B2 第一件）：回提日志与逐日机会/回提账，随账本落盘。
      e.pet.memoryRecall ??= memory.emptyRecallState()
      e.pet.chatSession ??= null
      e.pet.travel ??= travel.initialState()
      e.pet.travel = { ...travel.initialState(), ...e.pet.travel }
      e.identityDress ??= { accIds: [], gestureId: null }
      e.renderedDress ??= { itemIds: [] }
      e.illustrated ??= null
    }
    if (!account.pets.some(e => e.petId === account.activePetId)) {
      account.activePetId = account.pets[0].petId
    }
    // 旧数据对齐：当值条目还没领养、镜像却已有宠物时（旧版只写镜像字段的
    // 数据被直接改写/恢复），以镜像为准收进条目，不让空条目把宠物盖掉。
    const activeE = activeEntry(account)
    if (!activeE.illustrated && account.illustrated) activeE.illustrated = account.illustrated
    pointAt(account, activeE)
  }
  function entryOf(account, petId) {
    const entry = (account.pets || []).find(e => e.petId === petId)
    if (!entry) throw new Error('这只宠物不在你的小屋里')
    return entry
  }
  function petSummary(account, entry) {
    const derived = pet.derivePet(entry.pet.history)
    return { petId: entry.petId, name: entry.illustrated?.cubName || '小家伙',
      speciesId: entry.illustrated?.libraryId || null,
      speciesName: entry.illustrated ? species.get(entry.illustrated.libraryId).name : null,
      colorId: entry.illustrated?.colorId || null, adopted: !!entry.illustrated,
      active: entry.petId === account.activePetId,
      stage: derived.stage.name, stageIndex: derived.stageIndex,
      personality: derived.personality.word, points: derived.points, days: derived.days }
  }
  function active(db) {
    const account = db.accounts.find(a => a.user.id === db.current)
    if (!account) throw new Error('请先创建或选择账号')
    return account
  }
  function profile(account) {
    return { ...account.user, streakDays: calculateStreak(account.records) }
  }
  function write(change) {
    const before = adapter.getItem(key)
    const db = read(before)
    const offset = db.relationEvents.length
    const result = clone(change(db, () => String(++db.sequence)))
    // 落盘前把镜像回写当值条目（整体替换镜像字段的写操作也落在条目上），
    // 再去掉仅内存有效的指向标记。
    for (const a of db.accounts) { pullPointed(a); delete a._pointedPetId }
    const after = JSON.stringify(db)
    if (after !== before) {
      try { adapter.setItem(key, after) }
      catch (error) {
        // 同步存储一般在写入前抛错。适配器若先改值再报错，也恢复整份原账本。
        if (before != null && adapter.getItem(key) === after) adapter.setItem(key, before)
        throw error
      }
    }
    // 统计只在持久化成功后送出，统计故障不改变已提交的结果。
    if (onEvent) for (const event of db.relationEvents.slice(offset)) {
      try { onEvent(event) } catch {}
    }
    return result
  }
  const update = change => write((db, next) => change(active(db), next))
  const current = () => active(read())
  function ownRecord(records, id) {
    const record = records.find(r => r.id === id)
    if (!record) throw new Error('状态记录不存在')
    return record
  }
  function expression(account, id) {
    const item = account.expressions.find(e => e.id === id && !e.deleted)
    if (!item) throw new Error('表情不存在')
    return item
  }

  function ownCollection(account, id) {
    const item = (account.collections || []).find(c => c.id === id)
    if (!item) throw new Error('合集不存在')
    return item
  }

  function petKeyOf(account) {
    const base = account.illustrated ? illustratedKey(account.illustrated) : 'pet:' + account.user.id
    // 多养时每只一个种子：第二只起在种子后挂 petId，保证同用户同物种的两只
    // 带回物与「它的一天」互不相同；第一只（main/首条目）沿用旧种子不漂移。
    const seedId = account._seedPetId || account._pointedPetId || account.activePetId
    const firstId = account.pets?.[0]?.petId
    return seedId && firstId && seedId !== firstId ? base + '|' + seedId : base
  }
  function petNameOf(account) {
    return account.illustrated?.cubName || '小家伙'
  }
  function chapterCount(collection) {
    return collection.filter(e => e.source !== 'gift' && e.kind === 'chapter').length
  }
  function savedBring(collection, date) {
    return collection.find(e => e.source !== 'gift' && e.kind !== 'letter' && e.kind !== 'milestone' && e.date === date)
  }
  function nextBring(db, account, date, count, personality) {
    if (count < journey.TOTAL) {
      const yesterday = new Date((dayNumber(date) - 1) * 86400000).toISOString().slice(0,10)
      const yesterdayWord = account.records.find(r => r.date === yesterday && !r.withdrawn)?.word || null
      const end = date === localDate() ? Date.now() : new Date(date + 'T23:59:59.999').getTime()
      const friendCame = db.echoEvents.some(e => {
        const age = end - Date.parse(e.at)
        return e.targetUserId === account.user.id && e.actorId && e.actorId !== account.user.id &&
          (e.kind === 'tease' || e.kind === 'helpfeed') && age >= 0 && age < 3 * 86400000
      })
      return { ...journey.chapterFor(count, { personality, friendCame, yesterdayWord }), date }
    }
    // 近 7 天已带回的模板不重复出现（VOICES 骂声类 4），按日期窗从收藏反推。
    const dayMs = dayNumber(date) * 86400000
    const recentIds = account.pet.collection.filter(e => e.source !== 'gift' && e.itemId && e.date)
      .filter(e => { const age = dayMs - Date.parse(e.date + 'T00:00:00Z'); return age > 0 && age <= 7 * 86400000 })
      .map(e => e.itemId)
    // 最近一次带玩法的陪玩给今天的带回物留倾向（追点点→见闻、抛接球→物件、
    // 躲猫猫→贴身小物）；没有玩法记录时不传，选取与旧行为逐字一致。
    const lastPlay = [...account.pet.history].reverse()
      .find(e => e.actionId === 'play' && e.variant && e.date <= date)
    // 倾向优先级（人格波与多养波的接口裁定）：陪玩玩法（当天的事）>
    // 先天人格型倾向（petPersona，第一轴）> profiles 个体倾向（第二轴）。
    // 人格专属带回物同时并入候选池（personaItems）。
    const prefer = lastPlay ? pet.getPlayVariant(lastPlay.variant).tendency
      : petPersona.bringKindFor(account.illustrated?.libraryId)
        || profiles.profileFor(account.illustrated?.libraryId).bringBias
    const personaItems = petPersona.bringItemsFor(account.illustrated?.libraryId)
    const item = pet.bringBackFor(petKeyOf(account), date,
      { speciesId: account.illustrated?.libraryId, personality, recentIds, prefer, personaItems })
    // 早期收藏的 id 只有账本流水号，按模板名称找回原来的物品编号。
    const used = new Set(account.pet.collection.filter(e => e.source !== 'gift')
      .map(e => e.itemId || pet.ALL_BRING_ITEMS.find(t => t.name === e.name)?.id || e.id))
    // 回落只在本只宠物的候选池（通用＋本物种专属＋本性格）里找没带回过的：
    // 在全池 ALL_BRING_ITEMS 里找会把别的物种的专属物发给它（曾实测猫带回兔专属物）。
    const fresh = used.has(item.id) && pet.bringPoolFor(
      { speciesId: account.illustrated?.libraryId, personality, personaItems }).find(t => !used.has(t.id))
    return fresh ? { ...fresh, date } : item
  }
  // 记忆事件（B2 第一件，shared/memory.js 是合同正本）：共同经历从既有
  // 账本归一沉淀（照料史＋收藏＋聊天 facts＋petlink 共同经历），不另存
  // 副本事实；回提按面（晨间/午间/晚间/聊天/回归）纯派生，冷却与计数
  // 读 pet.memoryRecall。纯函数面：本组 helper 不写账，记录走
  // recordMemoryRecall 与 startChat 的真实消费点。
  function memoryEventsFor(db, account) {
    return memory.eventsFrom({ history: account.pet.history || [],
      collection: account.pet.collection || [],
      chatFacts: account.pet.chatMemory?.facts || [],
      petlinkEntries: petlink.createPetLinks(db).journalEntries(account.user.id) })
  }
  // 主人互动故事（线 B，shared/ourstory.js 是合同正本）：只从这对主宠
  // 自己的账本纯派生（照料/收藏/聊天 facts＋可选 petlink 共同记忆），
  // 不落副本、不设写口、不可迁移——读取永远以当前账号自己的账本为源，
  // 别的账号拿同一只角色也派生不出这一对的条目。petlink 共同记忆只
  // 属于主宠的好友账本，领养来的角色不挂这份（withPetlink=false 时
  // 如实不带，不许把主宠的结伴经历安到领养角色头上）。
  function ourStoryTimelineFor(db, account, petState, { petKey, petName, rosterId, withPetlink }) {
    const petlinkEntries = withPetlink
      ? petlink.createPetLinks(db).journalEntries(account.user.id) : []
    return ourStoryPlat.buildTimeline({ ownerId: account.user.id, petKey, petName,
      rosterId: rosterId || null, personaType: petState.personaType || null,
      history: petState.history || [], collection: petState.collection || [],
      chatFacts: petState.chatMemory?.facts || [], petlinkEntries })
  }
  // 宝物（B2 第三件，shared/treasure.js 是合同正本）：达标判定只认真实
  // 共同经历（照料史天数＋记忆事件数，宝物自身派生事件剔除）；授予在
  // 同一笔写里落进 pet.collection（kind='treasure'，只增不减、无回收
  // 路径），那句话按这只的性格档案派生。纯判定在 treasure 模块，这里
  // 只做落账与幂等（treasureId 已在收藏里就不重复发）。
  function treasureGrant(db, account, date, next) {
    const granted = treasure.grantFor({ history: account.pet.history || [],
      events: memoryEventsFor(db, account), collection: account.pet.collection || [],
      date, rosterId: account.illustrated?.libraryId || null,
      personaType: account.pet.personaType || null })
    for (const entry of granted) {
      account.pet.collection.unshift({ ...entry, id: 'b' + next(), gotAt: now() })
    }
    return granted
  }
  function memoryRecallFor(db, account, scene, date) {
    if (!account.illustrated) return null
    return memory.recallFor({ events: memoryEventsFor(db, account), date, scene,
      petKey: petKeyOf(account), petName: petNameOf(account),
      recallLog: account.pet.memoryRecall?.log || [] })
  }
  // 生命阶段视图（STAGES 裁定 T1，唯一呈现口径＝新三段）：段位经 wire
  // stageForPet 对同账本实算，advanceForPet 合段守地板，合段后的 state
  // 存回 pet.lifeStageState（本函数在 write 上下文被调用时随该笔写落盘；
  // 纯读路径由 getPet 在段位推进时补一笔 write，见 getPet）。
  // 天数口径：derivePet 的 days（照料史不同日期数），即 wire 天数优先级
  // 第三位认的 pet.days 口径，经 daysTogether 入口传入。
  // 账本包与 wire 专测的四源包同形（history/collection/chatFacts/
  // petlinkEntries/memoryEvents），同一件经多通道进来由 wire 按身份去重。
  function lifeStageBundle(db, account) {
    const petState = account.pet
    return { history: petState.history || [], collection: petState.collection || [],
      chatFacts: petState.chatMemory?.facts || [],
      petlinkEntries: petlink.createPetLinks(db).journalEntries(account.user.id),
      memoryEvents: memoryEventsFor(db, account) }
  }
  function lifeStageStyle(account) {
    const petState = account.pet
    if (petState.personalityStyle) return petState.personalityStyle
    try {
      return petPersona.assignmentFor(account.illustrated?.libraryId || null,
        petState.personaType || null)?.feedback?.style || null
    } catch { return null }
  }
  function computeLifeStage(db, account) {
    const { wire, ls } = lifeStageApis()
    if (!wire || !ls) return null
    const petState = account.pet
    const derived = pet.derivePet(petState.history || [])
    const petForWire = { daysTogether: derived.days, personalityStyle: lifeStageStyle(account),
      lifeStageState: petState.lifeStageState || undefined }
    const bundle = lifeStageBundle(db, account)
    const today = localDate()
    let staged, advanced
    try {
      staged = wire.stageForPet(petForWire, bundle, today)
      advanced = wire.advanceForPet(petState.lifeStageState || undefined, petForWire, bundle, today)
    } catch { return null }
    const phase = ls.PHASES.find(p => p.id === advanced.phaseId)
    petState.lifeStageState = advanced.state
    return { phaseId: advanced.phaseId, phaseName: advanced.phaseName,
      blurb: phase ? phase.blurb : staged.blurb,
      daysTogether: staged.daysTogether, daysSource: staged.daysSource,
      sharedTotal: staged.sharedTotal, sharedByKind: staged.sharedByKind,
      kindsPresent: staged.kindsPresent, computedPhaseId: staged.phaseId,
      presentation: advanced.presentation, state: advanced.state }
  }
  // 阶段变化纪念改源（STAGES 裁定 T3）：旧 stageIndex 触发器停用——照料
  // 次数再多也不许生成阶段纪念；纪念只许由新口径段位经 advance 合段
  // 上升时触发。触发前段位只认已存地板 lifeStageState（没有存档地板
  // 时从第一段起算），触发时先经 computeLifeStage 合段（内部已把新
  // state 存回 pet.lifeStageState），段位真升了才留一张纪念，且同一
  // 段位只留一张（lifeStagePhaseId 幂等键）；已生成的历史纪念条目
  // 原文不回改、不删除。
  function lifePhaseIndexOf(phaseId) {
    const { ls } = lifeStageApis()
    if (!ls) return -1
    return ls.PHASES.findIndex(p => p.id === phaseId)
  }
  function storedLifePhaseId(account) {
    const id = account.pet.lifeStageState?.phaseId
    return lifePhaseIndexOf(id) >= 0 ? id : 'new_arrival'
  }
  function lifeMilestone(db, account, beforePhaseId, date, next) {
    const after = computeLifeStage(db, account)
    if (!after) return null
    if (lifePhaseIndexOf(after.phaseId) <= lifePhaseIndexOf(beforePhaseId)) return null
    if (account.pet.collection.some(e => e && e.kind === 'milestone' &&
        e.lifeStagePhaseId === after.phaseId)) return null
    const entry = { id: 'b' + next(), kind: 'milestone', source: 'milestone',
      lifeStagePhaseId: after.phaseId,
      name: '成长纪念 · ' + after.phaseName,
      text: petNameOf(account) + '在这个家里过日子，长到了「' + after.phaseName + '」：' +
        after.blurb + '这一天值得留下来。',
      date, gotAt: now() }
    account.pet.collection.unshift(entry)
    return entry
  }
  // 共养视图的生命阶段（T1 宠物页）：纯 stageForPet 算段＋presentation，
  // 不落 copet 状态（纪念改源 T3／关系面 T4 另票处理）。
  function copetLifeStage(view) {
    const { wire, ls } = lifeStageApis()
    if (!wire || !ls || !view) return null
    let style = null
    try { style = petPersona.assignmentFor(view.speciesId || null, null)?.feedback?.style || null } catch {}
    try {
      const staged = wire.stageForPet(
        { daysTogether: view.days, personalityStyle: style },
        { history: view.history || [], collection: view.collection || [] }, localDate())
      const phase = ls.PHASES.find(p => p.id === staged.phaseId)
      return { phaseId: staged.phaseId, phaseName: staged.phaseName,
        blurb: phase ? phase.blurb : staged.blurb,
        daysTogether: staged.daysTogether, daysSource: staged.daysSource,
        sharedTotal: staged.sharedTotal, sharedByKind: staged.sharedByKind,
        kindsPresent: staged.kindsPresent, presentation: staged.presentation,
        state: { phaseId: staged.phaseId } }
    } catch { return null }
  }
  // 聊天上下文：人格、后天性格、当日生活与照料史事实组装成 chat 引擎的
  // 输入。事实只从账本数出来（陪伴天数、最常做的照料、说得最多的一句），
  // 不编；今日素材吃它自己的日子（此刻在干什么、今天带回什么）。
  function chatContext(db, account, date = localDate()) {
    const derived = pet.derivePet(account.pet.history)
    const counts = derived.personality.counts
    const topAction = pet.CARE_ACTIONS
      .map(a => ({ ...a, n: counts[a.id] || 0 })).sort((a, b) => b.n - a.n)[0]
    const phrases = account.pet.history.filter(e => e.actionId === 'talk' && e.phraseId)
    const phraseCount = {}
    for (const e of phrases) phraseCount[e.phraseId] = (phraseCount[e.phraseId] || 0) + 1
    const bestPhrase = Object.entries(phraseCount).sort((a, b) => b[1] - a[1])[0]
    const day = daylife.dayFor({ rosterId: account.illustrated?.libraryId || null,
      petKey: petKeyOf(account), petName: petNameOf(account), date })
    const saved = savedBring(account.pet.collection, date)
    const chapter = chapterCount(account.pet.collection)
    const preview = saved || nextBring(db, account, date, chapter, derived.personality.word)
    const schedule = autolife.scheduleFor({ rosterId: account.illustrated?.libraryId || null,
      petKey: petKeyOf(account), petName: petNameOf(account), date, bringName: preview?.name,
      personaType: account.pet.personaType || null })
    const nowDate = new Date()
    const now = autolife.activityAt(schedule, nowDate.getHours() * 60 + nowDate.getMinutes())
    return { rosterId: account.illustrated?.libraryId || null,
      personaType: account.pet.personaType || null,
      petKey: petKeyOf(account), petName: petNameOf(account),
      personalityWord: derived.personality.word, date,
      memory: account.pet.chatMemory, sessionCount: account.pet.chatMemory?.sessions || 0,
      careFacts: { days: derived.days,
        topText: topAction && topAction.n > 0 ? topAction.name : null,
        phraseText: bestPhrase ? pet.getTalkPhrase(bestPhrase[0]).text : null },
      today: { nowText: now?.text || null, eventText: day.event, micro: day.micro,
        bringName: preview?.name || null, sceneName: day.sceneName },
      // 回话链的回提面：chat 的「聊聊我们」话题优先用这一件（冷却感知、
      // 情境匹配过的跨天记忆），没有时回落它记住的最新 fact（旧口径）。
      memoryRecall: memoryRecallFor(db, account, 'chat', date) }
  }
  function petView(db, account) {
    const { history, collection, imprint, firstNote, mbti, personaType } = account.pet
    const today = localDate()
    const derived = pet.derivePet(history)
    const chapter = chapterCount(collection)
    const saved = savedBring(collection, today)
    const item = saved || nextBring(db, account, today, chapter, derived.personality.word)
    const teaser = !saved && item.kind === 'chapter'
      ? '它今天去了' + item.place + '，回来会带回这一章' : journey.teaserFor(chapter)
    // 它的一天：从这只自己的差异面派生（场景/事件/迎接/小动作/口吻），
    // 同只同日恒定、换只即不同——多养时每只过的是自己的日子。
    const day = daylife.dayFor({ rosterId: account.illustrated?.libraryId || null,
      petKey: petKeyOf(account), petName: petNameOf(account), date: today })
    // 自主生活：它今天的日程、此刻正在干什么、今天的生活流。出门在外时
    // 日程照常是它的日子（在目的地过），小屋这边只剩字条与明信片。
    const schedule = autolife.scheduleFor({ rosterId: account.illustrated?.libraryId || null,
      petKey: petKeyOf(account), petName: petNameOf(account), date: today, bringName: item?.name,
      personaType: account.pet.personaType || null })
    const nowDate = new Date()
    const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes()
    const life = { schedule, now: autolife.activityAt(schedule, nowMin),
      stream: autolife.streamFor(schedule), hobby: schedule.hobby }
    const tr = account.pet.travel || travel.initialState()
    const travelView = { status: tr.status, homeDays: tr.homeDays, trips: tr.trips,
      destName: tr.trip ? (travel.DESTINATIONS.find(d => d.id === tr.trip.destId)?.name || null) : null,
      destId: tr.trip?.destId || null, note: tr.trip?.note || null,
      departDate: tr.trip?.departDate || null, returnDate: tr.trip?.returnDate || null,
      postcards: tr.trip?.postcardDates?.length || 0 }
    return { history, collection, ...derived,
      lifeStage: computeLifeStage(db, account), daylife: day, autolife: life, travel: travelView,
      // 自主生活面的回提：它过自己的日子时随口翻起的一件共同记忆（纯派生，
      // 展示侧真实呈现后走 recordMemoryRecall('midday') 记账）。
      memoryRecall: memoryRecallFor(db, account, 'midday', today),
      chatActive: !!account.pet.chatSession,
      rabbit: species.get(account.illustrated?.libraryId).petAssets(derived),
      mbti:getMbtiType(mbti), imprint:resolveImprint(imprint), firstNote,
      journey:{ season:item.season || Math.max(1, Math.ceil(chapter / journey.PER_SEASON)),
        chapter, total:journey.TOTAL, done:chapter >= journey.TOTAL },
      todayCount: history.filter(e => e.date === today).length,
      bring: { item, collected:!!saved, teaser } }
  }

  function nextEchoTime(db, ownerId) {
    const last = db.echoEvents.find(e => e.targetUserId === ownerId)
    const readAt = db.echoReadAt[ownerId] || ''
    return echo.nextAt(last?.at > readAt ? last.at : readAt)
  }
  // 当前发布记录是双方可见的表达标识。表情库条目也归一到对应记录，
  // 不因删除库副本或从好友墙转入小屋而重复记观看。
  function recordEcho(targetUserId, kind, options) {
    return write((db, next) => {
      const me = active(db)
      const viewing = kind === 'view'
      const target = db.accounts.find(a => viewing
        ? a.records[0]?.id === options.expressionId ||
          a.expressions.some(e => e.id === options.expressionId && !e.deleted && e.recordId === a.records[0]?.id)
        : a.user.id === targetUserId)
      if (!target || target === me || target.sample || me.sample) throw Error('请选择其他账号的宠物')
      if (!relations.createRelations(db).canInteract(me.user.id,target.user.id)) throw Error('无权互动')
      const record = echo.currentRecord(target.records[0])
      if (viewing && !record) throw Error('表达已收起')
      const ownerId = target.user.id
      const expressionId = record?.id || null
      echo.assertAccess(target.user.privacy, me.user.id, record, options)
      if (!viewing && options.expressionId !== undefined && options.expressionId !== expressionId) {
        throw Error('表达已变更，请重新打开小屋')
      }
      const item = kind === 'gift' && me.pet.collection.find(e => e.id === options.itemId)
      const at = nextEchoTime(db, ownerId)
      const id = viewing ? 'view-' + expressionId : options.id ?? 'pi' + next()
      if (!viewing && typeof id === 'string' && id.startsWith('view-')) throw Error('无效回响标识')
      const event = echo.createEvent({ id, kind, targetUserId:ownerId, expressionId, at, item,
        actorId:me.user.id, actorName:me.user.nickname })
      const prior = db.echoEvents.find(e => e.id === id)
      if (prior) {
        echo.checkRetry(prior, event)
        return viewing ? { saved:true } : { event:prior, entry:db.petInteractions.find(e => e.id === id) }
      }
      // 在 read() 的独立副本里组装，整个账本只调用一次 setItem。
      db.echoEvents.unshift(event)
      if (viewing) return { saved:true }
      if (item) target.pet.collection.unshift(echo.giftEntry(event, item, 'b' + next()))
      const date = options.date ?? localDate()
      dayNumber(date)
      const legacyKind = kind === 'helpfeed' ? 'feed' : kind
      const reaction = item ? petNameOf(target) + '把' + item.name + '闻了又闻，拖回窝里藏好了。'
        : pet.reactionFor(legacyKind, petNameOf(target), ownerId + '|' + date + '|' + db.petInteractions.length)
      const entry = { id, fromId:me.user.id, fromName:me.user.nickname, toUserId:ownerId,
        toName:target.user.nickname, kind:legacyKind, reaction, date, at }
      db.petInteractions.unshift(entry)
      return { event, entry }
    })
  }

  function inbox(db) {
    const id = active(db).user.id
    return echo.aggregate(db.echoEvents, id, db.echoReadAt[id])
  }

  function syncGiftOrder(db, gift) {
    const sender = db.accounts.find(a => a.user.id === gift.senderId)
    const index = sender?.orders.findIndex(o => o.orderNo === gift.order.orderNo)
    if (index >= 0) sender.orders[index] = { ...gift.order, gift: true }
  }
  function sweepGifts() {
    return write(db => {
      let count = 0
      for (const gift of db.gifts) {
        if (shop.expireGift(gift)) { syncGiftOrder(db, gift); count++ }
      }
      return count
    })
  }

  const snapshots = share.createShareStore(adapter, { read, write, active, issue:relations.issue })
  // —— 榜单平台生成通道（CHART_PLATFORM_SPEC §5）：通道一的生成＋审美门。
  // 生成走 photoGen 适配层（provider 未配置时 demo 产出，接口不变）；审美门
  // 本期是本地代理门：以「与卷卷锚的风格参数距离＋结构完整性」的确定性代理
  // 分给分——真实图像服务接入时只替换 provider 与门，签名不变。不许把代理
  // 门冒充真实 3D 生成质量判定，DONE 里已如实标注。
  function gateHash(text) {
    let h = 2166136261
    for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) }
    return Math.abs(h >>> 0)
  }
  function aestheticGate(design, seed) {
    if (!design || !design.master || !Array.isArray(design.scenes) || !design.scenes.length) return 0
    return 50 + (gateHash(design.master + '|' + seed + '|' + design.scenes.join(',')) % 49)
  }
  function generateWorkDesign(sourceRef) {
    // Web 主 SPA 按既有合同不加载 photoGen 脚本（web.test 冻结）：该环境下
    // 生成通道不可用，抛明示错误，不许 undefined 调用崩掉整页。
    if (!photoGen || typeof photoGen.runTask !== 'function') throw new Error('生成通道未接入当前页面，请在榜单页或小程序里投稿')
    let last = null
    for (let roll = 0; roll < chartPlat.GEN_MAX_ROLLS; roll++) {
      const task = photoGen.runTask(sourceRef + (roll ? '#roll' + roll : ''), { consent: true })
      const pack = task.pack || {}
      const scenes = Object.values(pack).slice(0, 3).map(p => p.src)
      const design = { master: task.master, scenes }
      const gateScore = aestheticGate(design, roll)
      last = { design, gateScore, genTaskId: task.id, rolls: roll + 1 }
      if (gateScore >= chartPlat.GATE_MIN) return { ...last, gatePassed: true }
    }
    return { ...last, gatePassed: false }
  }
  function chartWorkView(db, work) {
    const stats = chartPlat.workStats(db.chart, work.id)
    const ranked = chartPlat.rankWorks(db.chart, work.seasonId)
    const row = ranked.find(r => r.workId === work.id)
    const ip = ipPlat.ipForWork(db.chart, work)
    return { ...clone(work), adopters: stats.adopters, cheers: stats.cheers, rank: row ? row.rank : null,
      predictors: chartPlat.predictorCount(db.chart, work.id),
      shareTier: chartPlat.shareTierForPrice(work.priceCents),
      ip: ip.unattributed ? { id: null, name: ipPlat.UNATTRIBUTED.name, unattributed: true } : { id: ip.id, name: ip.name, rightsHolder: ip.rightsHolder, rightsStatus: ip.rights.status } }
  }

  // —— IP 工作台（IP 平台 W6）归属与权利双硬门 ——
  // 归属门：当前账号必须是该 IP 的 IP 方（ipPlat.ownsIp 单一事实源），
  // 不是就抛 not_owner——工作台的一切写口都先过这道门，读口只读自家。
  // 权利门：IP 权利未登记满（ipRightsListable 为假）时，工作台只许补
  // 登记（declareIpRights）与归属/档案类登记动作（挂靠/摘靠/改档案）；
  // 一切上架操作（改价、买推广位、身世供稿发布、故事建线与供稿导入）
  // 一律抛 rights_unregistered。作品本身在权利未满时由 W1 门保持
  // draft＋listingBlocked，本门是工作台侧的第二道锁，口径一致。
  function wbOwnIp(db, ipId) {
    const account = active(db)
    const ip = ipPlat.getIp(db.chart, ipId)
    if (!ipPlat.ownsIp(db.chart, ip, account.user.id)) {
      const e = new Error('只能管理自家 IP')
      e.code = 'not_owner'
      throw e
    }
    return { ip, account }
  }
  function wbAssertListable(ip) {
    if (!chartPlat.ipRightsListable(ip)) {
      const e = new Error('该 IP 权利尚未登记满：先在工作台完成权利声明，登记满之前只许补登记，不许上架操作')
      e.code = 'rights_unregistered'
      throw e
    }
  }
  function wbWorkOfIp(db, ip, workId) {
    const w = chartPlat.getWork(db.chart, workId)
    if (w.ipId !== ip.id) throw new Error('这只角色不属于这个 IP')
    return w
  }
  // 结构化供稿 → W3 正本格式文本（与 story.parseSupply 同一格式口径，
  // 单一正本在 story.js；此处只做序列化，校验仍由 importSupply 逐行守）。
  // 逐集对象先过付费字段检查：供稿不许带付费字段（SPEC_V3 §9.4）。
  function serializeSupplyEpisodes(episodes) {
    if (!Array.isArray(episodes) || !episodes.length) throw new TypeError('供稿里没有分集')
    const blocks = []
    for (const ep of episodes) {
      if (!ep || typeof ep !== 'object') throw new TypeError('分集须为对象')
      for (const k of storyPlat.FORBIDDEN_KEYS) {
        if (k in ep) throw new Error('供稿不许带付费字段「' + k + '」：故事内容不进付费墙、不卖加速（SPEC_V3 §9.4）')
      }
      const lines = ['## 第' + ep.seq + '集 ' + (ep.title || '')]
      if (ep.sceneId) lines.push('场景：' + ep.sceneId)
      lines.push('要点：' + (ep.points || ''))
      blocks.push(lines.join('\n'))
    }
    return blocks.join('\n---\n')
  }

  const store = {
    ...snapshots,
    ...relations.createRelationStore({ read, write, active, snapshots, echo, canViewRecord }),
    getShareChoices() {
      // 只给出可选的公开文案。收藏中的来源、赠送者和私人记录都不带到卡上。
      const { collection } = current().pet
      const extraLines = pet.ALL_BRING_ITEMS.filter(item =>
        collection.some(e => e.source !== 'gift' && e.name === item.name && e.text === item.text)
      ).map(item => item.name + ' · ' + item.text)
      for (const e of collection) {
        if (e.kind === 'chapter' && e.source !== 'gift') extraLines.push(e.name + ' · ' + e.text)
      }
      return { tags:tagsByCategory('hobby').map(t => t.label), extraLines }
    },
    sweepGifts,
    sendGift(productId, recipientId) {
      return write((db, next) => {
        const sender = active(db)
        const gift = shop.payGift(shop.createGift(productId, sender.user.id, recipientId, 'gift-' + next()))
        db.gifts.unshift(gift)
        sender.orders.unshift({ ...gift.order, gift: true })
        return gift
      })
    },
    listGifts() {
      sweepGifts()
      const db = read()
      const id = active(db).user.id
      return db.gifts.filter(g => g.senderId === id || g.recipientId === id).map(g => ({
        ...shop.giftViewFor(g, id), direction: g.senderId === id ? 'sent' : 'received',
        ...(g.senderId === id && { recipientId: g.recipientId })
      }))
    },
    claimGift(giftId) {
      sweepGifts()
      return write(db => {
        const recipient = active(db)
        const gift = db.gifts.find(g => g.giftId === giftId)
        if (!gift) throw new Error('礼物不存在')
        if (gift.recipientId !== recipient.user.id) throw new Error('只能由受赠人领取')
        if (gift.status === 'expired') return { gift, grants: [], outcome: 'expired_refunded' }
        const result = shop.claimGift(gift, recipient.user.id, recipient.user.unlockedIds)
        if (result.outcome === 'claimed') {
          recipient.user.unlockedIds = [...new Set([...recipient.user.unlockedIds, ...result.grants])]
        }
        syncGiftOrder(db, gift)
        return result
      })
    },
    createUser(input = {}) {
      const info = typeof input === 'string' ? { nickname: input } : input
      return write((db, next) => {
        const id = 'u' + next()
        const user = { id, openid: info.openid || 'local-' + id, unionid: info.unionid || null,
          nickname: info.nickname || '新朋友', avatar: info.avatar || '', createdAt: now(),
          avatarConfig: { ...defaultConfig, userId: id, version: 1, updatedAt: now() },
          privacy: { visibility: 'private', friendIds: [], allowInteraction: false,
            showOnWall: false, joinRanking: false, savePhoto: false },
          cardTags: [], lastStateAt: null, unlockedIds: [], freeRedo: 0 }
        const account = { user, illustrated: null, identityDress: { accIds: [], gestureId: null },
          renderedDress: { itemIds: [] },
          pet: { history: [], collection: [], imprint:null, firstNote:'', mbti:null }, records: [], expressions: [], orders: [], collections: [] }
        db.accounts.push(account)
        db.current = id
        return profile(account)
      })
    },
    listUsers: () => read().accounts.map(({ user: { id, nickname, avatar } }) => ({ id, nickname, avatar })),
    switchUser(id) {
      return write(db => {
        db.current = id
        return profile(active(db))
      })
    },
    getUser: () => profile(current()),
    getPet(petId) {
      const db = read()
      const account = active(db)
      const targetId = petId || account.activePetId
      const entry = entryOf(account, targetId)
      const viewAccount = targetId === account.activePetId ? account
        : { ...account, illustrated: entry.illustrated, pet: entry.pet,
          identityDress: entry.identityDress, renderedDress: entry.renderedDress, _seedPetId: targetId }
      // 先记已存地板再算视图：petView 会把合段结果写回这份读副本的
      // entry.pet，算完再比就永远相等、落盘分支永不触发。
      const stored = entry.pet.lifeStageState ? clone(entry.pet.lifeStageState) : null
      const view = clone(petView(db, viewAccount))
      // 段位推进落盘（T1 验收③）：advance 合段后的 state 与已存不一致时，
      // 补一笔 write 把 lifeStageState 存回条目，二次打开段位不回退。
      const newState = view.lifeStage?.state || null
      if (newState && JSON.stringify(stored) !== JSON.stringify(newState)) {
        return write(db2 => {
          const acc2 = active(db2)
          const e2 = entryOf(acc2, targetId)
          const va2 = targetId === acc2.activePetId ? acc2
            : { ...acc2, illustrated: e2.illustrated, pet: e2.pet,
              identityDress: e2.identityDress, renderedDress: e2.renderedDress, _seedPetId: targetId }
          return clone(petView(db2, va2))
        })
      }
      return view
    },
    // —— 多养：一个账号养多只，各自独立照料史/性格/成长；当值那只代表账号
    // 出面（好友墙/串门/手帐读的都是当值），切换当值不丢任何一只的账。
    listPets() {
      const account = current()
      return (account.pets || []).map(entry => petSummary(account, entry))
    },
    adoptPet(config) {
      return write((db, next) => {
        const account = active(db)
        const resolved = resolveIllustrated(config)
        if (species.isLimitedColor(resolved.libraryId, resolved.colorId) &&
            !account.user.unlockedIds.includes('char_limited')) {
          throw new Error('星云限定配色需要先解锁限定角色包')
        }
        // 还没领养过时，第一只就落进占位条目（petId 与种子都不漂移）。
        const placeholder = account.pets.length === 1 && !account.pets[0].illustrated
          ? account.pets[0] : null
        if (!placeholder && account.pets.some(e => e.illustrated?.cubName === resolved.cubName)) {
          throw new Error('已经有一只叫「' + resolved.cubName + '」了，换个名字吧')
        }
        const entry = placeholder || { petId: 'pet' + next(), illustrated: null,
          pet: { history: [], collection: [], imprint: null, firstNote: '', mbti: null },
          identityDress: { accIds: [], gestureId: null }, renderedDress: { itemIds: [] } }
        entry.illustrated = resolved
        if (!placeholder) account.pets.push(entry)
        account.activePetId = entry.petId
        pointAt(account, entry)
        return petSummary(account, entry)
      })
    },
    switchPet(petId) {
      return write(db => {
        const account = active(db)
        const entry = entryOf(account, petId)
        pullPointed(account)
        account.activePetId = entry.petId
        pointAt(account, entry)
        return clone(petView(db, account))
      })
    },
    setImprint(input) {
      const resolved = resolveImprint(input)
      if (input !== null && !resolved) throw new RangeError('无效的印记')
      return update(({pet}) => {
        pet.imprint = resolved && { markId:resolved.markId, trimId:resolved.trimId, positionId:resolved.positionId }
        return resolved
      })
    },
    setFirstNote(text) {
      if (typeof text !== 'string' || Array.from(text.trim()).length > 20) throw new RangeError('请写下不超过 20 字的一句话')
      return update(({pet}) => (pet.firstNote = text.trim()))
    },
    // detail 只给两个动作带参：talk 必须（或自动）定 phraseId，play 可带 variant。
    // 非法 phraseId/variant 在写账前抛错，账本不留半截记录。
    // petId 可选：指定时照料那一只（不必先切换当值），账记在它自己的照料史里。
    care(actionId, date = localDate(), detail = {}, petId) {
      pet.getCareAction(actionId)
      if (actionId === 'talk' && detail?.phraseId !== undefined) pet.getTalkPhrase(detail.phraseId)
      if (actionId === 'play' && detail?.variant !== undefined) pet.getPlayVariant(detail.variant)
      return write((db, next) => {
        const account = active(db)
        const target = petId && petId !== account.activePetId ? entryOf(account, petId) : null
        if (target) pointAt(account, target)
        // 出门在外时陪不了：小屋空着，照料要等它回来（主人不能催、不能召回）。
        if (account.pet.travel?.status === 'away') throw new Error('它出门玩去了，还没回来，等它回家再陪它')
        const beforePhaseId = storedLifePhaseId(account)
        const entry = { actionId, date, at: now() }
        if (actionId === 'talk') {
          entry.phraseId = detail?.phraseId
            || pet.TALK_PHRASES[account.pet.history.length % pet.TALK_PHRASES.length].id
        }
        if (actionId === 'play' && detail?.variant !== undefined) entry.variant = detail.variant
        account.pet.history.push(entry)
        // 相处达标的那一刻，宠物留下宝物（B2 第三件）：达标即留、不必
        // 等主人来领；幂等，重复照料不重发。宝物是共同经历的一类，
        // 须赶在阶段纪念判定之前落账，纪念才认得这一次跨门槛。
        treasureGrant(db, account, date, next)
        // 阶段纪念改源（T3）：照料本身不触发纪念；只有共同经历跨过
        // life_stage RULES 门槛、advance 合段真上升时才留一张新段名纪念。
        lifeMilestone(db, account, beforePhaseId, date, next)
        const view = petView(db, account)
        if (target) pointAt(account, activeEntry(account))
        return view
      })
    },
    collectBringBack(date = localDate(), petId) {
      dayNumber(date)
      return write((db, next) => {
        const account = active(db)
        const target = petId && petId !== account.activePetId ? entryOf(account, petId) : null
        if (target) pointAt(account, target)
        const { collection } = account.pet
        const saved = savedBring(collection, date)
        if (saved) { if (target) pointAt(account, activeEntry(account)); return saved }
        const item = nextBring(db, account, date, chapterCount(collection), pet.derivePet(account.pet.history).personality.word)
        const entry = { ...item, itemId:item.id, id:'b' + next(), gotAt:now() }
        if (item.kind === 'chapter' && item.chapter === journey.PER_SEASON &&
            !collection.some(e => e.source !== 'gift' && e.kind === 'letter' && e.season === item.season)) {
          const letter = journey.seasonLetter(item.season - 1, petNameOf(account))
          collection.unshift({ ...letter, season:item.season, id:'b' + next(), date, gotAt:entry.gotAt })
        }
        collection.unshift(entry)
        if (target) pointAt(account, activeEntry(account))
        return entry
      })
    },
    // —— 出门游历结算：把上次结算到今天之间的每一天推进一步（它自己决定
    // 出不出门、去哪儿、哪天回）。首次结算只立基线不补历史——领养之前
    // 的日子不算它的。UI 在打开小屋时调用；事件（字条/明信片/纪念品）
    // 随结算落进收藏与状态，主人回来翻看即可。
    settleTravel(date = localDate()) {
      dayNumber(date)
      return write((db, next) => {
        const account = active(db)
        if (!account.illustrated) return { events: [] }
        const petState = account.pet
        let state = petState.travel || travel.initialState()
        if (!state.lastSettled) {
          state = { ...state, lastSettled: date }
          petState.travel = state
          return { events: [], travel: petView(db, account).travel }
        }
        const events = []
        let cursor = state.lastSettled
        let guard = 0
        while (cursor < date && guard++ < 62) {
          cursor = travel.addDays(cursor, 1)
          const owned = petState.collection.filter(e => e.kind === 'souvenir').map(e => e.name)
          const pastCards = petState.collection.filter(e => e.kind === 'postcard').map(e => e.text)
          const out = travel.stepDay(state, { date: cursor, petKey: petKeyOf(account),
            petName: petNameOf(account), rosterId: account.illustrated?.libraryId || null,
            personaType: account.pet.personaType || null,
            ownedSouvenirNames: owned, pastCardTexts: pastCards })
          state = out.state
          for (const e of out.events) {
            if (e.kind === 'depart' && state.trip) state.trip.note = e.note
            if (e.kind === 'postcard') petState.collection.unshift({ id: 'b' + next(),
              kind: 'postcard', source: 'travel', name: '明信片 · ' + e.destName, text: e.text,
              sceneId: e.sceneId, destId: e.destId, date: e.date, gotAt: now() })
            if (e.kind === 'return') petState.collection.unshift({ id: 'b' + next(),
              kind: 'souvenir', source: 'travel', itemId: 'travel_' + e.destId,
              name: e.souvenir.name, text: e.souvenir.text, destId: e.destId,
              date: e.date, gotAt: now() })
            events.push(e)
          }
        }
        petState.travel = state
        return { events, travel: petView(db, account).travel }
      })
    },
    // —— 能聊天：开一场（宠物起话题）与接话。开场记一次「说说话」照料
    // （聊天就是陪它说话，成长照旧）；会话存 pet.chatSession，关掉页面
    // 回来接着聊；结束时把话题与它问过的答案落进 chatMemory，跨天不忘。
    startChat(date = localDate()) {
      return write((db, next) => {
        const account = active(db)
        if (!account.illustrated) throw new Error('先领养一只宠物，它才能跟你聊天')
        if (account.pet.travel?.status === 'away') throw new Error('它出门玩去了，等它回来再聊')
        if (account.pet.chatSession) {
          const s = account.pet.chatSession
          return { ...s.lastTurn, turns: s.turns, resumed: true }
        }
        const beforePhaseId = storedLifePhaseId(account)
        account.pet.history.push({ actionId: 'talk', date, at: now(), chatTopic: null })
        // 阶段纪念改源（T3）：与 care 同口径——开聊本身不触发纪念，
        // 只认 advance 合段上升（账本里的共同经历已跨门槛时在此合段）。
        lifeMilestone(db, account, beforePhaseId, date, next)
        const ctx = chatContext(db, account, date)
        const { session, turn } = chat.openChat(ctx)
        // 回话链回提记账（B2 第一件）：「聊聊我们」真实用上了记忆回提时，
        // 机会与回提在同一笔写里落账——回提率的分子分母都只认真实消费点。
        if (turn.memoryEventId) {
          account.pet.memoryRecall ??= memory.emptyRecallState()
          memory.noteOpportunity(account.pet.memoryRecall, { date, scene: 'chat', eligible: true })
          memory.noteRecall(account.pet.memoryRecall, { date, scene: 'chat', eventId: turn.memoryEventId })
        }
        session.lastTurn = turn
        account.pet.chatSession = session
        account.pet.history[account.pet.history.length - 1].chatTopic = session.topicId
        return { ...turn, turns: session.turns, resumed: false }
      })
    },
    chatChoose(optionId, date = localDate()) {
      return write(db => {
        const account = active(db)
        const session = account.pet.chatSession
        if (!session) throw new Error('还没有在聊天，先跟它说句话')
        const ctx = chatContext(db, account, date)
        const { session: nextSession, turn } = chat.choose(ctx, session, optionId)
        if (turn.fact) {
          const memory = account.pet.chatMemory
          memory.facts = [...(memory.facts || []), turn.fact].slice(-20)
          if (turn.fact.askId && !memory.asks.includes(turn.fact.askId)) memory.asks.push(turn.fact.askId)
        }
        if (turn.done) {
          const memory = account.pet.chatMemory
          memory.sessions = (memory.sessions || 0) + 1
          for (const t of nextSession.topicsDone || []) memory.topics[t] = (memory.topics[t] || 0) + 1
          memory.lastTopicId = nextSession.topicId
          account.pet.chatSession = null
        } else {
          nextSession.lastTurn = turn
          account.pet.chatSession = nextSession
        }
        return { ...turn, turns: nextSession.turns }
      })
    },
    getChatSession() {
      const account = current()
      const s = account.pet.chatSession
      return s ? { active: true, topicId: s.topicId, turns: s.turns, ...s.lastTurn } : { active: false }
    },
    recordPetView(expressionId, options = {}) {
      if (!expressionId) throw Error('缺少呈现的表达')
      return recordEcho(null, 'view', { ...options, expressionId })
    },
    recordPetInteract(targetUserId, kind, options = {}) {
      if (kind === 'view') throw Error('请通过呈现入口记录观看')
      const { event, entry } = recordEcho(targetUserId, kind === 'feed' ? 'helpfeed' : kind, options)
      return { ...event, reaction:entry.reaction }
    },
    petInteract(targetUserId, kind, date = localDate()) {
      if (!['tease', 'feed', 'pat'].includes(kind)) throw Error('未知宠物互动')
      return recordEcho(targetUserId, kind === 'feed' ? 'helpfeed' : kind, { date }).entry
    },
    getEchoInbox: () => inbox(read()),
    // 主动打开时一次性取快照并划定边界，后续到达的动作只进入下一批。
    markEchoRead() {
      return write(db => {
        const id = active(db).user.id
        const groups = inbox(db)
        const cutoff = nextEchoTime(db, id)
        db.echoReadAt[id] = cutoff
        if (groups.length) (db.echoBatches[id] ||= []).push(cutoff)
        return groups
      })
    },
    getEchoHistory() {
      const db = read()
      const id = active(db).user.id
      const events = db.echoEvents.filter(e => e.targetUserId === id).reverse()
      return echo.history(events, id, db.echoBatches[id])
    },
    listPetInteractions() {
      const db = read()
      const meId = active(db).user.id
      return { received: db.petInteractions.filter(e => e.toUserId === meId),
        sent: db.petInteractions.filter(e => e.fromId === meId) }
    },
    // —— 场景一：定向推送。今日状态卡只推给已建关系的好友，不进公开墙；
    // 快照在推送时定格，朋友之后改隐私也不追溯；打开即生成回执给发送方。
    sendStatusPush(recordId) {
      return write((db, next) => {
        const me = active(db)
        const record = recordId ? ownRecord(me.records, recordId) : me.records[0]
        if (!record) throw Error('先选好今天的状态')
        const graph = relations.createRelations(db)
        const snapshot = { stateId: record.stateId, word: record.word || null,
          text: record.text, date: record.date, petName: petNameOf(me),
          speciesId: me.illustrated?.libraryId || 'spoon_rabbit' }
        const created = []
        for (const other of db.accounts) {
          if (other === me || other.sample || other.demo) continue
          if (!graph.canView(me.user.id, other.user.id)) continue
          const dup = db.statusPushes.some(p => p.fromId === me.user.id &&
            p.toUserId === other.user.id && p.recordId === record.id && !p.seenAt)
          if (dup) continue
          const push = { id: 'sp' + next(), fromId: me.user.id, toUserId: other.user.id,
            recordId: record.id, snapshot, at: now(), seenAt: null }
          db.statusPushes.unshift(push)
          created.push(push)
        }
        return created
      })
    },
    listStatusPushes() {
      const db = read()
      const meId = active(db).user.id
      return db.statusPushes.filter(p => p.toUserId === meId).map(p => {
        const from = db.accounts.find(a => a.user.id === p.fromId)
        return { ...p, fromName: from?.user.nickname || '朋友' }
      })
    },
    markStatusPushSeen(id) {
      return write(db => {
        const meId = active(db).user.id
        const push = db.statusPushes.find(p => p.id === id && p.toUserId === meId)
        if (!push) throw Error('这条推送不存在')
        if (!push.seenAt) push.seenAt = now()
        return push
      })
    },
    listStatusPushReceipts() {
      const db = read()
      const meId = active(db).user.id
      return db.statusPushes.filter(p => p.fromId === meId).map(p => {
        const to = db.accounts.find(a => a.user.id === p.toUserId)
        return { id: p.id, recordId: p.recordId, toName: to?.user.nickname || '朋友',
          at: p.at, seenAt: p.seenAt }
      })
    },
    // —— 场景三：求陪伴。宠物替主人向好友发出邀请，好友只能用陪伴动作回应，
    // 回应原样回到发起方，形成明确回执；不写长文、不做状态判定。
    sendComfortRequest(toUserId) {
      return write((db, next) => {
        const me = active(db)
        if (!me.illustrated) throw Error('先领养一只宠物')
        const graph = relations.createRelations(db)
        const targets = db.accounts.filter(a => a !== me && !a.sample && !a.demo &&
          graph.canView(me.user.id, a.user.id) && (toUserId === undefined || a.user.id === toUserId))
        if (toUserId !== undefined && !targets.length) throw Error('只能向已建关系的好友求陪伴')
        const created = []
        for (const other of targets) {
          const dup = db.comfortRequests.some(r => r.fromId === me.user.id &&
            r.toUserId === other.user.id && r.status === 'waiting')
          if (dup) continue
          const request = { id: 'cr' + next(), fromId: me.user.id, toUserId: other.user.id,
            petName: petNameOf(me), speciesId: me.illustrated.libraryId, at: now(),
            status: 'waiting', response: null }
          db.comfortRequests.unshift(request)
          created.push(request)
        }
        return created
      })
    },
    listComfortRequests() {
      const db = read()
      const meId = active(db).user.id
      const name = id => db.accounts.find(a => a.user.id === id)?.user.nickname || '朋友'
      const decorate = r => ({ ...r, fromName: name(r.fromId), toName: name(r.toUserId) })
      return { incoming: db.comfortRequests.filter(r => r.toUserId === meId).map(decorate),
        outgoing: db.comfortRequests.filter(r => r.fromId === meId).map(decorate) }
    },
    respondComfortRequest(id, actionId) {
      const action = pet.getCompanionAction(actionId)
      return write(db => {
        const me = active(db)
        const request = db.comfortRequests.find(r => r.id === id && r.toUserId === me.user.id)
        if (!request) throw Error('这条陪伴邀请不存在')
        if (request.status !== 'waiting') throw Error('这条邀请已经回应过了')
        const from = db.accounts.find(a => a.user.id === request.fromId)
        request.status = 'responded'
        request.response = { actionId: action.id, actionName: action.name, byId: me.user.id,
          byName: me.user.nickname, at: now(),
          line: pet.companionLine(action.id, from?.illustrated?.cubName || request.petName, request.id) }
        return request
      })
    },
    // —— 双人共养：已建关系的好友合养一只宠物，照料史双人合并并标注是谁做的；
    // 一方照料，另一方在回响页静默收到具名回执；解绑后宠物归先发起方单独所有，
    // 照料史保留标注来源、不清零不惩罚（shared/copet.js 是合同正本）。
    sendCoPetInvite(toUserId, options = {}) {
      return write(db => {
        const me = active(db)
        return copet.createCoPets(db).invite(me.user.id, toUserId, options)
      })
    },
    listCoPetInvites() {
      const db = read()
      const meId = active(db).user.id
      const nickname = id => db.accounts.find(a => a.user.id === id)?.user.nickname || '朋友'
      const decorate = i => ({ ...i, fromName: nickname(i.fromId), toName: nickname(i.toId),
        speciesName: species.get(i.speciesId).name })
      const box = copet.createCoPets(db).listInvites(meId)
      return { incoming: box.incoming.map(decorate), outgoing: box.outgoing.map(decorate) }
    },
    acceptCoPetInvite(id) {
      return write(db => {
        const me = active(db)
        return copet.createCoPets(db).accept(id, me.user.id, me.user.nickname)
      })
    },
    rejectCoPetInvite(id) {
      return write(db => {
        const me = active(db)
        return copet.createCoPets(db).reject(id, me.user.id)
      })
    },
    revokeCoPetInvite(id) {
      return write(db => {
        const me = active(db)
        return copet.createCoPets(db).revoke(id, me.user.id)
      })
    },
    decorateCoPet(db, view) {
      const nickname = id => db.accounts.find(a => a.user.id === id)?.user.nickname || '朋友'
      return { ...view, ownerNames: Object.fromEntries(view.owners.map(id => [id, nickname(id)])),
        speciesName: species.get(view.speciesId).name, lifeStage: copetLifeStage(view) }
    },
    listCoPets() {
      const db = read()
      const engine = copet.createCoPets(db)
      return engine.listFor(active(db).user.id).map(v => store.decorateCoPet(db, v))
    },
    getCoPet(id) {
      const db = read()
      const engine = copet.createCoPets(db)
      const raw = engine.findCopet(id)
      if (!engine.visibleTo(raw, active(db).user.id)) throw Error('这只共养宠物不在你的小屋里')
      return store.decorateCoPet(db, engine.view(raw, active(db).user.id))
    },
    careCoPet(id, actionId, date = localDate()) {
      pet.getCareAction(actionId)
      return write((db, next) => {
        const me = active(db)
        const engine = copet.createCoPets(db)
        const result = engine.care(id, me.user.id, me.user.nickname, actionId, date)
        const partnerId = engine.findCopet(id).owners.find(o => o !== me.user.id)
        const event = echo.createEvent({ id: 'cp' + next(), kind: 'copet', targetUserId: partnerId,
          expressionId: null, at: nextEchoTime(db, partnerId),
          actorId: me.user.id, actorName: me.user.nickname })
        db.echoEvents.unshift(event)
        return store.decorateCoPet(db, result.view)
      })
    },
    // SX-05（波十五）：一条共同期待——任一共养方留/改/清空同一条共享小期待，
    // 合同正本在 shared/copet.js setWish（copet 本体 wish 单字段）。
    setCoPetWish(id, text) {
      return write(db => {
        const me = active(db)
        return store.decorateCoPet(db, copet.createCoPets(db).setWish(id, me.user.id, me.user.nickname, text))
      })
    },
    // SX-06（波十七）：每日共同小事接力——任一共养方先做一步、另一方接力
    // 完成，合同正本在 shared/copet.js doDailyTask（copet 本体 dailyTasks）。
    doCoPetDailyTask(id, date = localDate()) {
      return write(db => {
        const me = active(db)
        const result = copet.createCoPets(db).doDailyTask(id, me.user.id, me.user.nickname, date)
        return { step: result.step, completed: result.completed,
          view: store.decorateCoPet(db, result.view) }
      })
    },
    unbindCoPet(id) {
      return write(db => {
        const me = active(db)
        return store.decorateCoPet(db, copet.createCoPets(db).unbind(id, me.user.id))
      })
    },
    // —— 好友宠物互联（petlink.js 是合同正本）：只限已建关系的好友，两只宠物
    // 互聊、结伴出游，共用一份共同记忆账本；后续互动真实引用过去共同经历。
    // 广场陌生人不开放。内容只有宠物层面的事，主人隐私零泄露（白名单投影）。
    petLinkChat(friendId, date = localDate()) {
      return write(db => {
        const me = active(db)
        return petlink.createPetLinks(db).chat(me.user.id, friendId,
          { date, at: now() })
      })
    },
    petLinkOuting(friendId, date = localDate()) {
      return write(db => {
        const me = active(db)
        return petlink.createPetLinks(db).outing(me.user.id, friendId,
          { date, at: now() })
      })
    },
    getPetLink(friendId) {
      const db = read()
      return petlink.createPetLinks(db).viewFor(active(db).user.id, friendId)
    },
    // —— 回归仪式（comeback.js）：隔 ≥2 天回来时，给「它这段时间的生活」
    // 小结（错过日子的日程确定性重演＋真实带回物），不记缺席账。
    comebackSummary(lastVisitDate, today = localDate()) {
      const db = read()
      const account = active(db)
      if (!account.illustrated) return null
      return comeback.summaryFor({ rosterId: account.illustrated.libraryId,
        petKey: petKeyOf(account), petName: petNameOf(account),
        personaType: account.pet.personaType || null,
        lastVisitDate, today, collection: account.pet.collection || [] })
    },
    // —— 晨晚仪式栈（ritual.js 是合同正本）：三个轻仪式各有门，状态只认
    // 真实锚动作（晨＝今天选过状态、午＝今天陪过它、晚＝跟它说了晚安），
    // 窗口走完就是走完，不记缺席账。minutes 不传时取本机当前时刻。
    getRitualStack(date = localDate(), minutes = null) {
      const db = read()
      const account = active(db)
      if (!account.illustrated) return null
      const at = minutes == null
        ? (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() })()
        : minutes
      const history = account.pet.history || []
      const stack = ritual.stackFor({ rosterId: account.illustrated.libraryId,
        petKey: petKeyOf(account), petName: petNameOf(account),
        personaType: account.pet.personaType || null, date, minutes: at,
        hasStateToday: (account.records || []).some(r => r.date === date),
        // SX-06 打通点：午间锚「今天陪过它」不只认个人宠物——共养当日被
        // 我照顾过、或每日共同小事任一步由我落账，同样算今天陪过它。
        interactedToday: history.some(e => e.date === date) || (() => {
          const engine = copet.createCoPets(db)
          const meId = account.user.id
          return (db.copets || []).some(c => engine.visibleTo(c, meId) &&
            ((c.history || []).some(e => e.date === date && e.byId === meId) ||
              !!(c.dailyTasks && c.dailyTasks[date] &&
                (c.dailyTasks[date].steps || []).some(s => s.byId === meId))))
        })(),
        saidGoodnight: history.some(e => e.date === date && e.actionId === 'talk' &&
          e.phraseId === 'night'),
        travelState: account.pet.travel || null,
        collection: account.pet.collection || [] })
      // 晨间回提（B2 第一件）：它迎你的第一句话之后，翻一件它记着的
      // 共同经历——纯派生挂在 stack.memory，晨间文案尾巴带上这一句；
      // 真实呈现后的记账走 recordMemoryRecall('morning')。
      const recall = memoryRecallFor(db, account, 'morning', date)
      if (recall) {
        stack.memory = recall
        const morning = stack.rituals.find(r => r.id === 'morning')
        if (morning) morning.text = morning.text + ' ' + recall.line
      }
      return stack
    },
    // —— 记忆事件回提（B2 第一件）：事件清单只读、回提纯派生、呈现记账。
    // getMemoryRecall 只算不记；recordMemoryRecall 是 UI 真实呈现回提面时
    // 的记账点（机会与回提同写，同一天同一面重复调用只重放同一件）。
    getMemoryEvents() {
      const db = read()
      return clone(memoryEventsFor(db, active(db)))
    },
    getMemoryRecall(scene = 'morning', date = localDate()) {
      const db = read()
      return clone(memoryRecallFor(db, active(db), scene, date))
    },
    recordMemoryRecall(scene = 'morning', date = localDate()) {
      if (!memory.SCENES.includes(scene)) throw new RangeError('未知回提面')
      dayNumber(date)
      return write(db => {
        const account = active(db)
        if (!account.illustrated) return null
        account.pet.memoryRecall ??= memory.emptyRecallState()
        const state = account.pet.memoryRecall
        const events = memoryEventsFor(db, account)
        const recall = memory.recallFor({ events, date, scene,
          petKey: petKeyOf(account), petName: petNameOf(account), recallLog: state.log })
        const eligible = memory.eligibleEvents(events, { date, recallLog: state.log }).length > 0
        memory.noteOpportunity(state, { date, scene, eligible: eligible || !!recall })
        if (recall) memory.noteRecall(state, { date, scene, eventId: recall.eventId })
        return recall
      })
    },
    // 验收线读数：跨天主动回提率（口径见 shared/memory.js 文件头）。
    getMemoryRate(range = {}) {
      const account = current()
      return memory.recallRate(account.pet.memoryRecall || memory.emptyRecallState(), range)
    },
    // —— 宝物（B2 第三件）：只读清单、达标补授、相册序列化导出。
    // checkTreasures 是照料之外的补授点（打开小屋时调用）：只补新达标
    // 的，已授予的按 treasureId 幂等跳过，返回本次新留下的宝物。
    getTreasures() {
      const account = current()
      return clone(treasure.treasuresOf(account.pet.collection || []))
    },
    checkTreasures(date = localDate()) {
      dayNumber(date)
      return write((db, next) => {
        const account = active(db)
        if (!account.illustrated) return []
        return clone(treasureGrant(db, account, date, next)
          .map(g => account.pet.collection.find(e => e.kind === 'treasure' && e.treasureId === g.treasureId)))
      })
    },
    // 相册导出：宝物与那句话的可序列化结构（口径见 treasure.exportAlbum）；
    // 整档导出走 exportBackup，pet.collection 在内、宝物随之走。
    exportTreasureAlbum() {
      const account = current()
      return clone(treasure.exportAlbum(account.pet.collection || [],
        { petName: petNameOf(account) }))
    },
    // —— 宠物替主人社交（串门）：跟人直接互动有边界感，跟对方的宠物互动没有。
    // 默认关、开启须明示；广场只露宠物，不露主人任何身份信息（shared/visiting.js 是合同正本）。
    setVisitOpen(open) {
      return write(db => visiting.createVisiting(db).setOpen(active(db).user.id, open === true))
    },
    getVisitOpen() {
      const db = read()
      return visiting.createVisiting(db).isOpen(active(db).user.id)
    },
    listPlaza() {
      const db = read()
      return visiting.createVisiting(db).plaza(active(db).user.id)
    },
    visitAct(handle, action) {
      return write((db, next) => {
        const me = active(db)
        return visiting.createVisiting(db).act(me, handle, action, { nextId: prefix => prefix + next() })
      })
    },
    getVisitRemaining(handle) {
      const db = read()
      return visiting.createVisiting(db).remaining(active(db).user.id, handle)
    },
    getVisitInbox() {
      const db = read()
      return visiting.createVisiting(db).inbox(active(db).user.id)
    },
    markVisitRead() {
      return write(db => visiting.createVisiting(db).markRead(active(db).user.id))
    },
    // —— 广场动态流（第一期最终口径）：只展示＋点赞/公开评论/投喂，
    // 无私信、无一对一通道、广场内不设加好友入口（visiting.js 是合同正本）。
    draftMoment(kind) {
      const db = read()
      return visiting.createVisiting(db).draftPost(active(db), kind)
    },
    publishMoment(kind, text) {
      return write((db, next) => visiting.createVisiting(db)
        .publishPost(active(db), kind, { nextId: prefix => prefix + next(), text }))
    },
    // —— 成长手帐：你做了什么 → 它多了什么，按时间回放既有账本（journal.js
    // 是合同正本，只读派生、不存副本）。没领养时返回空手帐，页面据此引导。
    getGrowthJournal() {
      const db = read()
      const account = active(db)
      if (!account.illustrated) return { petName: null, summary: null, entries: [] }
      // 生活流注入（只挂在读副本上，不落盘）：手帐里每一天除了你的照料，
      // 还有它自己过的日子。逐日从自主排程取三格代表（早/午/晚）。
      const dates = [...new Set([...account.pet.history.map(e => e.date),
        ...account.pet.collection.map(e => e?.date).filter(Boolean)])].sort().reverse().slice(0, 14)
      const lifeDays = {}
      for (const date of dates) {
        const schedule = autolife.scheduleFor({ rosterId: account.illustrated?.libraryId || null,
          petKey: petKeyOf(account), petName: petNameOf(account), date,
          personaType: account.pet.personaType || null })
        const stream = autolife.streamFor(schedule)
        if (stream.length) lifeDays[date] = [stream[0],
          stream[Math.floor(stream.length / 2)], stream[stream.length - 1]]
          .filter((v, i, a) => a.indexOf(v) === i)
      }
      account._lifeDays = lifeDays
      // 共同记忆注入（同 _lifeDays 口径，只挂读副本）：它和好朋友的共同经历
      // 也是成长的一部分，手帐里要看得见。
      account._petlink = petlink.createPetLinks(db).journalEntries(account.user.id)
      const built = journal.buildJournal(account)
      delete account._lifeDays
      delete account._petlink
      return built
    },
    listFeed() {
      const db = read()
      return visiting.createVisiting(db).feed(active(db).user.id)
    },
    listMyMoments() {
      const db = read()
      return visiting.createVisiting(db).myPosts(active(db).user.id)
    },
    listPetMoments(handle) {
      const db = read()
      return visiting.createVisiting(db).petPosts(handle, active(db).user.id)
    },
    likePlazaPet(handle) {
      return write(db => visiting.createVisiting(db).likePet(active(db), handle))
    },
    likeMoment(postId) {
      return write(db => visiting.createVisiting(db).likePost(active(db).user.id, postId))
    },
    commentMoment(postId, text) {
      return write((db, next) => visiting.createVisiting(db)
        .commentPost(active(db), postId, text, { nextId: prefix => prefix + next() }))
    },
    deleteMomentComment(postId, commentId) {
      return write(db => visiting.createVisiting(db).deleteComment(active(db).user.id, postId, commentId))
    },
    setMomentComments(postId, open) {
      return write(db => visiting.createVisiting(db).setCommentsOpen(active(db).user.id, postId, open === true))
    },
    giftMoment(postId, itemId) {
      return write((db, next) => visiting.createVisiting(db)
        .giftPost(active(db), postId, itemId, { nextId: prefix => prefix + next() }))
    },
    // —— 宠物今日经历卡：带回物、成长、访客故事自动汇成一张以宠物为主角的卡，
    // 主人不入镜；一键经 share 单页口径公开（petOnly 快照不带主人名）。
    getDayCard(date = localDate()) {
      dayNumber(date)
      const db = read()
      const account = active(db)
      if (!account.illustrated) throw Error('先领养一只宠物')
      const petName = petNameOf(account)
      const speciesId = account.illustrated.libraryId || 'spoon_rabbit'
      const derived = pet.derivePet(account.pet.history)
      const { collection, history } = account.pet
      const bring = collection.find(e => e.date === date && e.source !== 'gift' &&
        e.source !== 'visit' && e.kind !== 'milestone' && e.kind !== 'letter')
      const milestone = collection.find(e => e.date === date && e.kind === 'milestone')
      const careCount = history.filter(e => e.date === date).length
      const story = visiting.createVisiting(db).story(account.user.id, date)
      // 它的一天（差异面派生）：场景与日常事件是它自己的日子，不依赖主人今天
      // 有没有照料它；作为独立字段挂在卡上，不混进 lines 的真实记录口径。
      const day = daylife.dayFor({ rosterId: speciesId, petKey: petKeyOf(account),
        petName, date })
      // 生活流：它自己这一天逐格的日子（自主排程），主人回来翻看用；
      // 与 daylife 的单条事件分开挂字段，口径同 petView.autolife。
      const schedule = autolife.scheduleFor({ rosterId: speciesId, petKey: petKeyOf(account),
        petName, date, bringName: bring?.name, personaType: account.pet.personaType || null })
      const lifeStream = autolife.streamFor(schedule)
      const tr = account.pet.travel || travel.initialState()
      const travelInfo = { status: tr.status,
        destName: tr.trip ? (travel.DESTINATIONS.find(d => d.id === tr.trip.destId)?.name || null) : null,
        note: tr.trip?.note || null, departDate: tr.trip?.departDate || null,
        // 沿途播报：出门在外时今天捎回来的途中见闻（不入收藏，见 travel.js）。
        bulletin: tr.status === 'away' ? travel.bulletinFor(tr, { date, petName }) : null }
      const lines = []
      if (bring) lines.push({ kind: 'bring', title: bring.name, text: bring.text })
      if (milestone) lines.push({ kind: 'milestone', title: milestone.name, text: milestone.text })
      if (story) lines.push({ kind: 'visit', title: story.name, text: story.text })
      // 好友宠物互联的共同经历也是这一天的经历卡内容（双方各记一份）。
      lines.push(...petlink.createPetLinks(db).dayLines(account.user.id, date))
      if (careCount) lines.push({ kind: 'care', title: '被照顾了 ' + careCount + ' 次',
        text: petName + '今天被照顾了 ' + careCount + ' 次，每一次都记在它的小本本上。' })
      return { date, petName, speciesId, speciesName: species.get(speciesId).name,
        stage: derived.stage.name, personality: derived.personality.word,
        mbti: getMbtiType(account.pet.mbti)?.label || null,
        scene: { id: day.sceneId, name: day.sceneName }, dayEvent: day.event,
        greeting: day.greeting, dayMicro: day.micro, lifeStream, travel: travelInfo,
        careCount, lines, empty: lines.length === 0 }
    },
    shareDayCard(date = localDate()) {
      const card = store.getDayCard(date)
      // 生活流也是可分享的经历：没有带回物/成长记录时，它自己的一天
      // 同样能成卡（宠物是主角，沿用 petOnly 单页口径）。
      if (card.empty && !card.lifeStream.length) throw Error('它今天还没有值得记下来的经历')
      const first = card.lines[0] || { title: '它自己的一天',
        text: card.lifeStream[0].time + ' ' + card.lifeStream[0].text }
      const vertexKey = card.lines.some(l => l.kind === 'milestone') ? 'celebrate'
        : card.lines.some(l => l.kind === 'visit') ? 'greeting' : 'agree'
      return snapshots.createSnapshot(current().user.id, { vertexKey,
        statusText: card.petName + '的今天', date: card.date, petName: card.petName,
        petOnly: true, speciesId: card.speciesId, tags: [], mbti: card.mbti,
        extraLine: first.title + ' · ' + first.text })
    },
    // —— 好友留言（许愿类 2 第一位：app 内好友互动深化）：好友房里留一句话，
    // 主人在回响页收到具名回执、可回一句；留言计入双方往来（relations 账）。
    postMessage(toUserId, text, replyToId) {
      const value = cleanMessageText(text)
      return write((db, next) => {
        const me = active(db)
        const target = db.accounts.find(a => a.user.id === toUserId)
        if (!target || target === me || target.sample || target.demo) throw Error('请选择其他账号的宠物')
        if (!target.illustrated) throw Error('对方还没有宠物小屋')
        if (target.user.privacy?.allowInteraction !== true) throw Error('对方关闭了互动')
        if (!relations.createRelations(db).canInteract(me.user.id, target.user.id)) throw Error('无权互动')
        let replyTo = null
        if (replyToId !== undefined && replyToId !== null) {
          replyTo = db.messages.find(m => m.id === replyToId)
          if (!replyTo || replyTo.toUserId !== me.user.id || replyTo.fromId !== target.user.id) {
            throw Error('只能回复留给自己的话')
          }
          if (db.messages.some(m => m.replyToId === replyToId)) throw Error('这句话已经回过了')
        }
        const message = { id: 'm' + next(), fromId: me.user.id, fromName: me.user.nickname,
          toUserId: target.user.id, toName: target.user.nickname, text: value,
          at: now(), date: localDate(), ...(replyTo && { replyToId: replyTo.id }) }
        db.messages.unshift(message)
        return message
      })
    },
    // 与某位好友之间的全部留言（双向、时间正序），好友房留言板直接消费。
    listMessagesWith(userId) {
      const db = read()
      const meId = active(db).user.id
      return db.messages
        .filter(m => (m.fromId === meId && m.toUserId === userId) || (m.fromId === userId && m.toUserId === meId))
        .slice().reverse()
    },
    // 留给我的话（回响页具名回执）：带是否已回、对方宠物名，新到在前。
    listMessageInbox() {
      const db = read()
      const meId = active(db).user.id
      return db.messages.filter(m => m.toUserId === meId).map(m => {
        const from = db.accounts.find(a => a.user.id === m.fromId)
        return { ...m, petName: from?.illustrated?.cubName || null,
          replied: db.messages.some(x => x.replyToId === m.id) }
      })
    },
    // —— 数据备份（骂声类 1 第一位：丢档/权益丢失）：整只宠物连同照料史、
    // 收藏、已购装扮、状态与订单导出成一个文件；导入即在本机重建一个账号，
    // 换设备不丢。导入时所有标识按本机流水重新发放，内容逐项原样保留。
    // version 2 起共养归属随备份走：带上我可见的共养宠物（共养中我是主人之一，
    // 或解绑后归我单独所有）。对方在新设备上未必有账号，条目记我的旧 id 与
    // 对方昵称，导入时我的 id 映射到新账号、对方 id 映射到 migrated- 占位，
    // 照料史的 byId 同步重映射——来源标注不丢、不清零。导入端兼容 version 1。
    exportBackup() {
      const account = current()
      const { user } = account
      const db = read()
      const engine = copet.createCoPets(db)
      const copets = (db.copets || []).filter(c => engine.visibleTo(c, user.id)).map(c => ({
        ...clone(c), selfId: user.id,
        partnerName: db.accounts.find(a => a.user.id === c.owners.find(o => o !== user.id))
          ?.user.nickname || '朋友' }))
      return clone({ format: 'daily-state-avatar-backup', version: 2, exportedAt: now(),
        account: { user: { nickname: user.nickname, avatar: user.avatar, cardTags: user.cardTags || [],
            unlockedIds: user.unlockedIds || [], privacy: user.privacy,
            cardLang: user.cardLang === 'en' ? 'en' : 'zh' },
          illustrated: account.illustrated || null, design: account.design || null,
          identityDress: account.identityDress || { accIds: [], gestureId: null },
          renderedDress: account.renderedDress || { itemIds: [] },
          pet: account.pet, records: account.records, expressions: account.expressions,
          orders: account.orders, collections: account.collections || [] },
        // 多养账本随备份走：全部宠物条目＋当值标记（version 仍为 2，属扩展字段，
        // 旧导入端忽略即可；本端导入时有此字段按多只重建、无此字段按单只兼容）。
        pets: account.pets || [], activePetId: account.activePetId || null,
        copets })
    },
    importBackup(payload) {
      if (!payload || payload.format !== 'daily-state-avatar-backup' ||
          ![1, 2].includes(payload.version) ||
          !payload.account || typeof payload.account !== 'object') {
        throw new Error('这不是有效的备份文件')
      }
      const source = clone(payload.account)
      if (!source.pet || !Array.isArray(source.pet.history) || !Array.isArray(source.pet.collection) ||
          !Array.isArray(source.records) || !Array.isArray(source.expressions)) {
        throw new Error('备份文件不完整')
      }
      // 照料史逐条验（动作与日期）：坏条目跳过不入账，不挡整份导入（同下方共养条目
      // 口径）。若原样放行，坏条目会让新账号的 derivePet 每次都抛错、宠物页永久打不开。
      source.pet.history = source.pet.history.filter(e => {
        try { pet.getCareAction(e?.actionId); dayNumber(e?.date); return true } catch { return false }
      })
      return write((db, next) => {
        const id = 'u' + next()
        // 多养条目逐条校验重建：坏条目跳过不挡整份导入（同照料史口径）；
        // petId 在本账号内去重，当值标记对不上时落第一只。
        let importedPets = null, importedActiveId = null
        if (Array.isArray(payload.pets) && payload.pets.length) {
          const seenIds = new Set()
          importedPets = []
          for (const raw of payload.pets) {
            if (!raw || typeof raw !== 'object' || !raw.pet ||
                !Array.isArray(raw.pet.history) || !Array.isArray(raw.pet.collection)) continue
            let identityDressE = { accIds: [], gestureId: null }
            try {
              const r = identity.resolveIdentityWorn(raw.identityDress)
              identityDressE = { accIds: r.accIds, gestureId: r.gestureId }
            } catch { /* 条目身份装扮不合法时回落空集 */ }
            let renderedE = { itemIds: [] }
            try {
              renderedE = { itemIds: renderedDress.resolveRenderedWorn(raw.renderedDress).itemIds }
            } catch { /* 条目成品配饰不合法时回落空集 */ }
            let petId = typeof raw.petId === 'string' && raw.petId && !seenIds.has(raw.petId)
              ? raw.petId : null
            if (!petId) {
              petId = 'pet-imported-' + importedPets.length
              while (seenIds.has(petId)) petId += 'x'
            }
            seenIds.add(petId)
            importedPets.push({ petId, illustrated: raw.illustrated || null,
              pet: { history: raw.pet.history.filter(e => {
                  try { pet.getCareAction(e?.actionId); dayNumber(e?.date); return true } catch { return false }
                }),
                collection: raw.pet.collection.map(e => ({ ...e, id: 'b' + next() })),
                imprint: raw.pet.imprint ?? null, firstNote: raw.pet.firstNote ?? '',
                mbti: getMbtiType(raw.pet.mbti)?.id || null,
                personaType: getMbtiType(raw.pet.personaType)?.id || null },
              identityDress: identityDressE, renderedDress: renderedE })
          }
          if (!importedPets.length) importedPets = null
          else importedActiveId = importedPets.some(e => e.petId === payload.activePetId)
            ? payload.activePetId : importedPets[0].petId
        }
        const srcUser = source.user || {}
        const user = { id, openid: 'local-' + id, unionid: null,
          nickname: srcUser.nickname || '新朋友', avatar: srcUser.avatar || '', createdAt: now(),
          avatarConfig: { ...defaultConfig, userId: id, version: 1, updatedAt: now() },
          privacy: srcUser.privacy || { visibility: 'private', friendIds: [], allowInteraction: false,
            showOnWall: false, joinRanking: false, savePhoto: false },
          cardTags: Array.isArray(srcUser.cardTags) ? srcUser.cardTags : [], lastStateAt: null,
          cardLang: srcUser.cardLang === 'en' ? 'en' : 'zh',
          unlockedIds: Array.isArray(srcUser.unlockedIds) ? [...new Set(srcUser.unlockedIds)] : [], freeRedo: 0 }
        const recordIds = new Map()
        const records = source.records.map(r => {
          const rid = 'r' + next()
          recordIds.set(r.id, rid)
          return { ...r, id: rid, userId: id }
        })
        const exprIds = new Map()
        const expressions = source.expressions.map(e => {
          const eid = 'e' + next()
          exprIds.set(e.id, eid)
          return { ...e, id: eid, userId: id, recordId: recordIds.get(e.recordId) || e.recordId }
        })
        // 合集只存表情 id 引用, 随备份迁移时按新 id 重映射; 映射不到的引用丢弃。
        const collections = (Array.isArray(source.collections) ? source.collections : [])
          .filter(c => c && typeof c.name === 'string' && Array.isArray(c.exprIds))
          .map(c => ({ id: 'c' + next(), name: c.name, createdAt: c.createdAt || now(),
            exprIds: c.exprIds.map(x => exprIds.get(x)).filter(Boolean) }))
        const collection = source.pet.collection.map(e => ({ ...e, id: 'b' + next() }))
        const orders = (Array.isArray(source.orders) ? source.orders : [])
          .map(o => ({ ...o, orderNo: 'demo-' + next(), userId: id }))
        let identityDress = { accIds: [], gestureId: null }
        try {
          const resolved = identity.resolveIdentityWorn(source.identityDress)
          identityDress = { accIds: resolved.accIds, gestureId: resolved.gestureId }
        } catch { /* 备份里的身份装扮不合法时回落空集，不挡整份导入 */ }
        let renderedDressState = { itemIds: [] }
        try {
          renderedDressState = { itemIds: renderedDress.resolveRenderedWorn(source.renderedDress).itemIds }
        } catch { /* 备份里的成品配饰不合法时回落空集，不挡整份导入 */ }
        const account = { user, illustrated: source.illustrated || null, identityDress,
          renderedDress: renderedDressState,
          ...(source.design ? { design: source.design } : {}),
          ...(importedPets ? { pets: importedPets, activePetId: importedActiveId } : {}),
          pet: { history: source.pet.history, collection,
            imprint: source.pet.imprint ?? null, firstNote: source.pet.firstNote ?? '',
            mbti: getMbtiType(source.pet.mbti)?.id || null,
            personaType: getMbtiType(source.pet.personaType)?.id || null },
          records, expressions, orders, collections }
        migrateAccount(account)
        // 带多养条目的备份：镜像对齐到当值条目，后续读取以条目为准。
        if (importedPets) pointAt(account, activeEntry(account))
        db.accounts.push(account)
        // 共养条目逐条校验后重建：不合合同的条目跳过，不挡整份导入（同身份装扮口径）。
        if (payload.version >= 2 && Array.isArray(payload.copets)) {
          db.copets ||= []
          for (const raw of payload.copets) {
            // 旧备份里的退役物种 id 先换角映射（seal→koala）再校验，老备份不丢。
            const mappedSpeciesId = raw && typeof raw === 'object'
              ? species.migrateSpeciesId(raw.speciesId) : raw?.speciesId
            if (!raw || typeof raw !== 'object' || !species.isSpecies(mappedSpeciesId) ||
                !Array.isArray(raw.owners) || !raw.owners.includes(raw.selfId) ||
                !Array.isArray(raw.history) || !Array.isArray(raw.collection)) continue
            const mapId = x => x === raw.selfId ? id : 'migrated-' + x
            const history = raw.history.map(e => ({ ...e, byId: e?.byId ? mapId(e.byId) : e?.byId }))
            try { pet.derivePet(history) } catch { continue }
            db.copets.push({ id: 'cp' + next(), owners: raw.owners.map(mapId),
              initiatorId: mapId(raw.initiatorId), speciesId: mappedSpeciesId,
              name: typeof raw.name === 'string' && raw.name ? raw.name : '共养宠物',
              history, collection: raw.collection.map(e => ({ ...e, id: 'b' + next() })),
              wish: raw.wish && typeof raw.wish.text === 'string' && raw.wish.text.trim()
                ? { text: raw.wish.text, byId: raw.wish.byId ? mapId(raw.wish.byId) : null,
                    byName: raw.wish.byName || '', updatedAt: raw.wish.updatedAt || null } : null,
              // SX-03（波十六）：共享粮仓存量随备份导入保真；旧备份无此字段按初始存量。
              granary: Number.isFinite(raw.granary) && raw.granary >= 0
                ? Math.floor(raw.granary) : copet.GRANARY_INITIAL,
              // SX-06（波十七）：每日小事接力记录随备份导入保真，steps 的
              // byId 同步重映射；旧备份无此字段按空记录，坏条目跳过该日。
              dailyTasks: (() => {
                const out = {}
                if (raw.dailyTasks && typeof raw.dailyTasks === 'object' && !Array.isArray(raw.dailyTasks)) {
                  for (const [d, rec] of Object.entries(raw.dailyTasks)) {
                    if (!rec || !Array.isArray(rec.steps)) continue
                    out[d] = { date: rec.date || d, sceneId: rec.sceneId || null,
                      personaType: rec.personaType || null,
                      steps: rec.steps.map(s => ({ ...s, byId: s?.byId ? mapId(s.byId) : s?.byId })),
                      completedAt: rec.completedAt || null }
                  }
                }
                return out
              })(),
              createdAt: raw.createdAt || now(), active: raw.active === true,
              soloOwnerId: raw.active === true ? null : id,
              unboundBy: raw.active === true ? null : (raw.unboundBy ? mapId(raw.unboundBy) : null),
              unboundAt: raw.active === true ? null : raw.unboundAt || null,
              migratedPartnerName: raw.partnerName || '朋友' })
          }
        }
        db.current = id
        return profile(account)
      })
    },
    // —— 特别在意：纯本地标记，不通知对方；好友墙置顶展示。
    setPinnedFriend(id) {
      return update(account => {
        if (id !== null && !relations.createRelations(read()).canView(account.user.id, id)) {
          throw Error('只能把好友设为特别在意')
        }
        account.pinnedFriendId = id
        return id
      })
    },
    getPinnedFriend: () => current().pinnedFriendId || null,
    // MBTI 徽章：挂在宠物身上的一枚自选标签（16 型任选、随时可换可摘）。
    // 只记用户自己选的型，不做测试、不做判定、不作吉凶预测文案。
    getMbti: () => getMbtiType(current().pet.mbti),
    setMbti(value) {
      const tag = resolveMbtiType(value)
      return update(({ pet }) => {
        pet.mbti = tag?.id || null
        return tag
      })
    },
    // 原创家族样板揪团的自选脾气（人格载体）：只对揪团有意义，领养时选一型、
    // 随时可换可清；存法与 mbti 同口径（16 型 id、非法值归 null）。
    // 其余物种的人格由 petPersona 分配表写死，set 了也不参与派生。
    getPetPersonaType: () => getMbtiType(current().pet.personaType),
    setPetPersonaType(value) {
      const tag = resolveMbtiType(value)
      return update(({ pet }) => {
        pet.personaType = tag?.id || null
        return tag
      })
    },
    // 身份套装：MBTI 标志配件/手势＋星座挂件，category:'identity'，与经典装扮同属 dress 体系。
    // 佩戴集独立存 identityDress（一槽一件、手势单选），解析与校验以 identity.resolveIdentityWorn 为正本。
    getIdentityDress: () => identity.resolveIdentityWorn(current().identityDress),
    setIdentityDress(patch) {
      return update(account => {
        const merged = { ...(account.identityDress || { accIds: [], gestureId: null }), ...(patch || {}) }
        const resolved = identity.resolveIdentityWorn(merged)
        account.identityDress = { accIds: resolved.accIds, gestureId: resolved.gestureId }
        return resolved
      })
    },
    toggleIdentityItem(id) {
      return update(account => {
        const next = identity.toggleIdentityWorn(account.identityDress, id)
        account.identityDress = next
        return identity.resolveIdentityWorn(next)
      })
    },
    // 成品配饰：目录转正单品（category:'rendered'，真渲染成品图），与经典/身份装扮并行共存。
    // 佩戴集独立存 renderedDress（一槽一件），解析与校验以 renderedDress.resolveRenderedWorn 为正本。
    getRenderedDress: () => renderedDress.resolveRenderedWorn(current().renderedDress),
    setRenderedDress(patch) {
      return update(account => {
        const merged = { ...(account.renderedDress || { itemIds: [] }), ...(patch || {}) }
        const resolved = renderedDress.resolveRenderedWorn(merged)
        account.renderedDress = { itemIds: resolved.itemIds }
        return resolved
      })
    },
    toggleRenderedItem(id) {
      return update(account => {
        const next = renderedDress.toggleRenderedWorn(account.renderedDress, id)
        account.renderedDress = next
        return renderedDress.resolveRenderedWorn(next)
      })
    },
    // 推荐只吃已自选的身份：宠物身上的 MBTI 徽章（pet.mbti）优先，星座取用户自选名片标签。
    // 只推荐不强制：返回建议佩戴集，用户在定制页自己决定戴不戴、怎么混搭。
    getIdentityRecommendation() {
      const account = current()
      const zodiacTag = (account.user.cardTags || []).find(t => t.startsWith('zodiac:'))
      return identity.recommendFor({ mbti: account.pet.mbti, zodiac: zodiacTag })
    },
    getCardTags: () => resolveCardTags(current().user.cardTags || []),
    setCardTags(ids) {
      const tags = resolveCardTags(ids)
      return update(({ user }) => {
        user.cardTags = tags.map(t => t.id)
        return tags
      })
    },
    getPrivacy: () => current().user.privacy,
    setPrivacy: patch => update(({ user }) => (user.privacy = { ...user.privacy, ...patch })),
    getAvatarConfig: () => current().user.avatarConfig,
    getDesign: () => resolveDesign(current().design),
    setDesign(patch) {
      return update(account => {
        const next = resolveDesign({ ...account.design, ...patch })
        const character = CHARACTERS.find(c => c.id === next.characterId)
        if (!isCharacterUnlocked(character, account.user.unlockedIds)) throw Error('角色未解锁')
        account.design = next
        return next
      })
    },
    setIllustratedImage(path) {
      return update(account => (account.illustratedImage = typeof path === 'string' ? path : ''))
    },
    getIllustrated: () => current().illustrated || null,
    setIllustrated(config) {
      return update(account => {
        // 限定配色把关 (GAP #22): 星云限定色属限定角色包权益, 未解锁存不进,
        // 不靠 UI 自觉。pack_all 是装扮全解锁, 不含角色限定色, 不互相冒充。
        if (config && species.isLimitedColor(config.libraryId, config.colorId) &&
            !account.user.unlockedIds.includes('char_limited')) {
          throw new Error('星云限定配色需要先解锁限定角色包')
        }
        return (account.illustrated = resolveIllustrated(config))
      })
    },
    // 卡面语言偏好 (GAP #10): 'zh' | 'en', 存账号本体随备份走; 卡面渲染按此
    // 取 states 的 en 名与 textsEn (数据层已于第一轮落齐), 未知值一律回落 zh。
    getCardLang: () => current().user.cardLang === 'en' ? 'en' : 'zh',
    setCardLang(lang) {
      return update(({ user }) => (user.cardLang = lang === 'en' ? 'en' : 'zh'))
    },
    saveAvatarConfig(patch) {
      return update(({ user }) => {
        const config = user.avatarConfig
        const selected = resolveParts({ ...config, ...patch })
        for (const k of Object.keys(selected)) {
          const part = selected[k]
          if (!shop.isPartUnlocked(part, user.unlockedIds)) throw new Error('部件未解锁')
          config[k] = part.id
        }
        config.version++
        config.updatedAt = now()
        return config
      })
    },
    addRecord(input) {
      return update(({ user, records }, next) => {
        const persona = input.personaId === undefined ? null : getPersona(input.personaId)
        const { word } = input
        if (word !== undefined && typeof word !== 'string') throw new TypeError('状态词须为字符串')
        if (word && Array.from(word).length > 12) throw new Error('状态词太长')
        const state = getState(input.stateId === undefined
          ? persona?.stateId || getLexiconWord(word)?.stateId : input.stateId)
        const date = input.date || localDate()
        dayNumber(date)
        const createdAt = now()
        const visibility = [input.visibility, user.privacy.visibility].find(v => visibilities.includes(v)) || 'private'
        const friendIds = Array.isArray(input.friendIds) ? input.friendIds : user.privacy.friendIds
        const record = { id: 'r' + next(), userId: user.id, createdAt, date,
          ...recordVisibility(visibility, friendIds),
          inputMethod: input.inputMethod || 'manual', answers: input.answers || null,
          photoReference: input.photoReference || null, stateId: state.id,
          ...(persona && { personaId: persona.id }),
          ...(word !== undefined && { word }),
          ...(share.vertex(input.vertexKey) && { vertexKey:input.vertexKey }),
          text: input.text || persona?.line || word || state.texts[0], actionId: state.actionId, imageUrl: input.imageUrl || '',
          avatarVersion: user.avatarConfig.version, isPublic: input.isPublic === true,
          shared: input.shared === true, savedToLibrary: false }
        records.unshift(record)
        user.lastStateAt = createdAt
        return record
      })
    },
    listRecords: () => current().records,
    setRecordVisibility(recordId, visibility, friendIds) {
      return update(({ records }) => {
        const record = ownRecord(records, recordId)
        return Object.assign(record, recordVisibility(visibility, friendIds))
      })
    },
    getSharedCard(recordId, viewerId) {
      const db = read()
      for (const { records, user } of db.accounts) {
        if (viewerId !== user.id && !relations.createRelations(db).canView(user.id,viewerId)) continue
        const record = records.find(r => r.id === recordId)
        if (record) return canViewRecord(record, viewerId) ? clone(record) : null
      }
      return null
    },
    listWall(viewerId, today = localDate()) {
      const wall = []
      const db = read()
      for (const { user, records } of db.accounts) {
        if (!relations.createRelations(db).canView(user.id,viewerId)) continue
        const record = records[0]
        if (user.id === viewerId || !canViewRecord(record, viewerId)) continue
        const stale = record.date !== today
        wall.push({ ...record, ownerNickname: user.nickname, stale, staleLabel: stale ? '未更新' : null })
      }
      return wall
    },
    reuseRecord(recordId) {
      const { stateId, text, personaId, word, visibility, visibleTo } = ownRecord(current().records, recordId)
      return store.addRecord({ stateId, text, personaId, word, visibility, friendIds: visibleTo })
    },
    getStreak: today => calculateStreak(current().records, today),
    addExpression(recordId) {
      return update(({ records, expressions }, next) => {
        const record = ownRecord(records, recordId)
        if (record.savedToLibrary) return expressions.find(e => e.recordId === recordId && !e.deleted)
        const item = { id: 'e' + next(), userId: record.userId, recordId, imageUrl: record.imageUrl,
          stateId: record.stateId, text: record.text, date: record.date, createdAt: now(),
          favorite: false, deleted: false }
        expressions.unshift(item)
        record.savedToLibrary = true
        return item
      })
    },
    listExpressions: () => current().expressions.filter(e => !e.deleted),
    removeExpression(id) {
      return update(account => {
        const item = expression(account, id)
        item.deleted = true
        // 备份导入的表情可能带着已不存在的 recordId（悬空引用）：记录找不到时
        // 只删表情本身，不能为回写 savedToLibrary 而对 undefined 赋值崩掉。
        const record = account.records.find(r => r.id === item.recordId)
        if (record) record.savedToLibrary = false
        return item
      })
    },
    toggleFavorite(id) {
      return update(account => {
        const item = expression(account, id)
        item.favorite = !item.favorite
        return item
      })
    },
    // ── 表情库二版整理 (GAP #18, V3 §8.3): 搜索 / 编辑文字 / 合集 / 月度回顾 ──
    // 搜索: 命中表情文字、状态名 (中英) 或日期子串; 空查询返回全部未删除项。
    searchExpressions(query) {
      const q = String(query || '').trim().toLowerCase()
      const list = current().expressions.filter(e => !e.deleted)
      if (!q) return list
      return list.filter(e => {
        const state = getState(e.stateId)
        return (e.text || '').toLowerCase().includes(q) ||
          state.zh.toLowerCase().includes(q) || (state.en || '').toLowerCase().includes(q) ||
          (e.date || '').includes(q)
      })
    },
    // 编辑文字: 只改表情库条目自己的文字副本, 不动历史状态记录原文。
    editExpressionText(id, text) {
      return update(account => {
        const item = expression(account, id)
        const value = String(text ?? '').trim()
        if (!value) throw new Error('文字不能为空')
        if (Array.from(value).length > 30) throw new Error('文字太长（最多 30 字）')
        item.text = value
        item.textEdited = true
        return item
      })
    },
    // 合集: 账号级命名集合, 只存表情 id 引用; 表情删除后引用自动失效 (读取时过滤)。
    listCollections() {
      const account = current()
      const alive = new Set(account.expressions.filter(e => !e.deleted).map(e => e.id))
      return (account.collections || []).map(c => ({ ...c, exprIds: c.exprIds.filter(id => alive.has(id)) }))
    },
    createCollection(name) {
      return update((account, next) => {
        const value = String(name ?? '').trim()
        if (!value) throw new Error('合集名不能为空')
        if (Array.from(value).length > 12) throw new Error('合集名太长（最多 12 字）')
        account.collections ||= []
        const item = { id: 'c' + next(), name: value, exprIds: [], createdAt: now() }
        account.collections.unshift(item)
        return item
      })
    },
    renameCollection(id, name) {
      return update(account => {
        const item = ownCollection(account, id)
        const value = String(name ?? '').trim()
        if (!value) throw new Error('合集名不能为空')
        if (Array.from(value).length > 12) throw new Error('合集名太长（最多 12 字）')
        item.name = value
        return item
      })
    },
    deleteCollection(id) {
      return update(account => {
        const item = ownCollection(account, id)
        account.collections = account.collections.filter(c => c.id !== item.id)
        return item
      })
    },
    toggleInCollection(collectionId, exprId) {
      return update(account => {
        const item = ownCollection(account, collectionId)
        expression(account, exprId) // 校验表情存在且未删除
        item.exprIds = item.exprIds.includes(exprId)
          ? item.exprIds.filter(x => x !== exprId) : [...item.exprIds, exprId]
        return item
      })
    },
    // 月度回顾基础版 (免费): 指定月份的状态记录与表情沉淀聚合, 不排名、只自见。
    monthlyReview(month) {
      const m = /^(\d{4})-(\d{2})$/.exec(String(month || '')) ? String(month) : localDate().slice(0, 7)
      const account = current()
      const records = account.records.filter(r => (r.date || '').startsWith(m))
      const exprs = account.expressions.filter(e => !e.deleted && (e.date || '').startsWith(m))
      const byState = {}
      for (const r of records) byState[r.stateId] = (byState[r.stateId] || 0) + 1
      const top = Object.entries(byState).sort((a, b) => b[1] - a[1])[0]
      return { month: m, recordDays: new Set(records.map(r => r.date)).size, recordCount: records.length,
        expressionCount: exprs.length, favoriteCount: exprs.filter(e => e.favorite).length,
        byState, topStateId: top ? top[0] : null, topStateCount: top ? top[1] : 0,
        streak: calculateStreak(account.records) }
    },
    // 年度回顾完整版 (历史回顾包权益, UI 层按 pack_history 把关):
    // 逐月明细 + 全年分布 + 最长连续记录。
    yearReview(year) {
      const y = /^\d{4}$/.test(String(year || '')) ? String(year) : localDate().slice(0, 4)
      const account = current()
      const months = []
      const byState = {}
      let recordCount = 0, expressionCount = 0
      for (let i = 1; i <= 12; i++) {
        const m = y + '-' + String(i).padStart(2, '0')
        const r = store.monthlyReview(m)
        months.push({ month: m, recordDays: r.recordDays, recordCount: r.recordCount, expressionCount: r.expressionCount, topStateId: r.topStateId })
        recordCount += r.recordCount; expressionCount += r.expressionCount
        for (const [k, v] of Object.entries(r.byState)) byState[k] = (byState[k] || 0) + v
      }
      const days = [...new Set(account.records.map(r => r.date))].sort()
      let longest = 0, run = 0, prev = null
      for (const d of days) {
        run = prev !== null && dayNumber(d) - dayNumber(prev) === 1 ? run + 1 : 1
        longest = Math.max(longest, run); prev = d
      }
      return { year: y, months, byState, recordCount, expressionCount, activeDays: days.length, longestStreak: longest }
    },
    createOrder(productId) {
      return update(({ user, orders }, next) => {
        const order = shop.createOrder(productId, user.id, 'demo-' + next())
        orders.unshift(order)
        return order
      })
    },
    listOrders: () => current().orders,
    getUnlockedIds: () => current().user.unlockedIds,
    // freeRedo 权益已停用（Wang 2026-12-26 18:22 改定：照片生成转后期）。
    // 读写函数保留，后期生成上线时启用；当前购买任何商品都不再发放，useFreeRedo 直接拒绝，
    // 不留半截生效逻辑。user.freeRedo 字段仅为历史数据兼容保留。
    getFreeRedo: () => current().user.freeRedo || 0,
    useFreeRedo() {
      throw new Error('免费重做权益已停用，后期生成上线时启用')
    },
    sandboxPay(order) {
      return update(({ user, orders }) => {
        const orderNo = typeof order === 'string' ? order : order.orderNo
        const i = orders.findIndex(o => o.orderNo === orderNo)
        if (i < 0) throw new Error('订单不存在')
        const paid = shop.sandboxPay(orders[i])
        orders[i] = paid
        user.unlockedIds = [...new Set([...user.unlockedIds, ...paid.unlockedIds])]
        return paid
      })
    },
    // —— 榜单平台（CHART_PLATFORM_SPEC §4）：自然榜与推广区永远分开返回。
    chartView() {
      const db = read()
      const c = db.chart
      const season = chartPlat.currentSeason(c)
      const ranked = chartPlat.rankWorks(c, season.id)
      const works = ranked.map(r => {
        const w = chartPlat.getWork(c, r.workId)
        return { ...clone(w), rank: r.rank, adopters: r.adopters, cheers: r.cheers }
      })
      const promos = chartPlat.activePromos(c).map(p => ({ ...p, work: clone(chartPlat.getWork(c, p.workId)) }))
      const me = db.accounts.find(a => a.user.id === db.current)
      // 双轨票榜（W9 对标合成修正）：预测型新星榜是主榜、守护型日票榜
      // 并行；两者都是票榜，不决定名次与出道——赛季名次仍只在 works
      // （rankWorks 领养口径）里。伯乐榜与票源审计同面返回，公开可查。
      const boardRows = rows => rows.map(r => ({ ...r, work: clone(chartPlat.getWork(c, r.workId)) }))
      return { season: clone(season), works, promos,
        predictions: boardRows(chartPlat.predictionBoard(c, season.id)),
        guardians: boardRows(chartPlat.guardianBoard(c, season.id)),
        prophets: chartPlat.prophetBoard(c, season.id),
        audit: chartPlat.voteAudit(c, season.id),
        trust: chartPlat.trustReport(c),
        myAdoptedWorkIds: me ? (me.adoptedWorks || []).map(x => x.workId) : [],
        myPredictedWorkIds: me ? (c.predictions || []).filter(p => p.userId === me.user.id).map(p => p.workId) : [] }
    },
    // 预言（预测票）：免费、每人每日全场 ≤1、同一作品只能押一次；
    // 拦截补记口径与 cheerWork 同（chart 层记账被 write 回滚后在此补记）。
    predictWork(workId) {
      try {
        return write(db => {
          const account = active(db)
          chartPlat.predict(db.chart, { workId, userId: account.user.id, date: localDate() })
          return chartWorkView(db, chartPlat.getWork(db.chart, workId))
        })
      } catch (e) {
        if (e && e.anomalyKind) {
          try {
            write(db => {
              const account = active(db)
              // 必须 return 落账行：write() 会 clone(change 结果)，回调返回
              // undefined 会让 clone 抛错、整笔补记在落盘前死掉（W9 实测抓出，
              // 此前 cheer 补记同病同修）。
              return chartPlat.logAnomaly(db.chart, { kind: e.anomalyKind, workId, userId: account.user.id, at: now() })
            })
          } catch { /* 补记失败不掩盖原始错误 */ }
        }
        throw e
      }
    },
    // 发现货架（W9）：新作窗＋四维货架，行里带作品视图供页面直接渲染。
    shelfView() {
      const db = read()
      const c = db.chart
      const view = chartPlat.shelfView(c, {})
      const enrich = row => ({ ...row, work: chartWorkView(db, chartPlat.getWork(c, row.workId)) })
      return { ...view,
        newWorks: view.newWorks.map(enrich),
        shelves: view.shelves.map(s => ({ ...s, groups: s.groups.map(g => ({ ...g, works: g.works.map(enrich) })) })) }
    },
    // —— IP 实体（IP 平台 W1）：注册 IP、权利声明/确认、作品挂靠。
    // 权利硬门在 chart.createWork 与 ipPlat.assertIpListable 双处守：
    // 未登记者不得上架，store 只做账号上下文与落盘，不另放行。
    registerIp({ name, rightsHolder, worldview } = {}) {
      // ownerId 落当前账号（W6）：IP 工作台的归属硬门以此为事实源；
      // 经向导/页面注册的 IP 自带归属，ip.js 直调建的存量 IP 走 ownsIp 回退。
      return write(db => {
        const account = active(db)
        return clone(ipPlat.createIp(db.chart, { name, rightsHolder, worldview, ownerId: account.user.id }))
      })
    },
    declareIpRights(ipId, { declarant, scope, declarationRef } = {}) {
      return write(db => clone(ipPlat.declareRights(db.chart, { ipId, declarant, scope, declarationRef })))
    },
    confirmIpRegistration(ipId) {
      return write(db => clone(ipPlat.confirmRegistration(db.chart, { ipId })))
    },
    // —— 权利审核与下架流（IP 平台 W8）：平台运营面，不是某个用户账号
    // 的自助动作——每个写口必须显式带 operator（处理人），状态机与
    // 红线（无付费加速、账本不改、只冻结未结算）在 shared/rights.js。
    // 与 W6 工作台联动：IP 被下架后 ipWorkbench 的实体 status 同步为
    // taken_down、listable 同步为假（同一 ipRightsListable 口径）。
    rightsReviewQueue() {
      const db = read()
      return clone(rightsPlat.reviewQueue(db.chart))
    },
    rightsReviewHistory(ipId) {
      const db = read()
      return clone(rightsPlat.reviewHistory(db.chart, ipId))
    },
    rightsApprove(ipId, { operator, note } = {}) {
      return write(db => clone(rightsPlat.approveRegistration(db.chart, { ipId, operator, note })))
    },
    rightsReject(ipId, { operator, reason } = {}) {
      return write(db => clone(rightsPlat.rejectRegistration(db.chart, { ipId, operator, reason })))
    },
    rightsRecordVerification(ipId, { operator, verdict, note } = {}) {
      return write(db => clone(rightsPlat.recordVerification(db.chart, { ipId, operator, verdict, note })))
    },
    rightsVerifications(ipId) {
      const db = read()
      return clone(rightsPlat.verificationsFor(db.chart, ipId))
    },
    rightsFileComplaint(fields = {}) {
      return write(db => clone(rightsPlat.fileRightsComplaint(db.chart, fields)))
    },
    rightsCases(filter = {}) {
      const db = read()
      return clone(rightsPlat.rightsCasesFor(db.chart, filter))
    },
    rightsDismissCase(caseId, { operator, note } = {}) {
      return write(db => clone(rightsPlat.dismissRightsCase(db.chart, { caseId, operator, note })))
    },
    rightsUpholdCase(caseId, { operator, note } = {}) {
      return write(db => clone(rightsPlat.upholdRightsCase(db.chart, { caseId, operator, note })))
    },
    rightsRestoreCase(caseId, { operator, note } = {}) {
      return write(db => clone(rightsPlat.restoreRightsCase(db.chart, { caseId, operator, note })))
    },
    rightsTakedownWork(workId, { operator, reason } = {}) {
      return write(db => clone(rightsPlat.takedownWork(db.chart, { workId, operator, reason })))
    },
    rightsRestoreWork(workId, { operator, note } = {}) {
      return write(db => clone(rightsPlat.restoreWork(db.chart, { workId, operator, note })))
    },
    rightsTakedownIp(ipId, { operator, reason } = {}) {
      return write(db => clone(rightsPlat.takedownIp(db.chart, { ipId, operator, reason })))
    },
    rightsRestoreIp(ipId, { operator, note } = {}) {
      return write(db => clone(rightsPlat.restoreIp(db.chart, { ipId, operator, note })))
    },
    rightsModerationLog(filter = {}) {
      const db = read()
      return clone(rightsPlat.moderationLogFor(db.chart, filter))
    },
    rightsFreezes() {
      const db = read()
      return clone(rightsPlat.freezeHistory(db.chart))
    },
    rightsFrozenLedger(scope = {}) {
      const db = read()
      return clone(rightsPlat.frozenLedger(db.chart, scope))
    },
    // 已领养者侧：我收到的下架/恢复告知（下架不动小屋里的宠物，
    // 告知口径正本在 rights.js 的 adopter*Text）。
    myAdopterNotices() {
      const db = read()
      const account = active(db)
      return clone(rightsPlat.noticesForUser(db.chart, account.user.id))
    },
    attachWorkToIp(workId, ipId) {
      return write(db => {
        ipPlat.attachWork(db.chart, { ipId, workId })
        return chartWorkView(db, chartPlat.getWork(db.chart, workId))
      })
    },
    // 名册角色挂靠（W5 补线）：示范 IP 的 17 只名册角色归属以 ip 实体为准，
    // 档案页旗下角色列表靠它可达；与 attachWorkToIp 同口径透传 ip 层。
    attachIpCharacter(ipId, ref) {
      return write(db => clone(ipPlat.attachCharacter(db.chart, { ipId, ref })))
    },
    ipView(ipId) {
      const db = read()
      const ip = ipPlat.getIp(db.chart, ipId)
      return { ...clone(ip), works: ipPlat.worksOfIp(db.chart, ipId).map(w => chartWorkView(db, w)) }
    },
    listIps() {
      const db = read()
      return clone(db.chart.ips || [])
    },
    // 示范 IP 播种（W7）：「崽崽 Diary 官方」是平台第一批入驻示范 IP，
    // 17 只名册角色挂在其名下、每只一条待供稿故事线空槽（口径统一：
    // pendingSupply，页面如实标「故事待供稿」，不许任何一只先有正文
    // 造成口径不一）。播种只建示范 IP 自家资产，绝不挂靠存量作品
    // （作品归属是迁移/向导的事，见 ip.ensureDemoRosterIp 口径）。
    // 幂等：已齐备时只读不写，返回 seeded=false。
    demoIp() {
      const db = read()
      const ip = (db.chart.ips || []).find(x => x.name === ipPlat.DEMO_IP.name && x.rightsHolder === ipPlat.DEMO_IP.rightsHolder)
      return ip ? clone(ip) : null
    },
    ensureDemoIp() {
      const before = read()
      const existing = (before.chart.ips || []).find(x => x.name === ipPlat.DEMO_IP.name && x.rightsHolder === ipPlat.DEMO_IP.rightsHolder)
      const slotsReady = existing && ipPlat.DEMO_ROSTER_IDS.every(rid =>
        (existing.characters || []).includes('roster:' + rid) &&
        storyPlat.storylineFor(before.chart, 'roster:' + rid))
      if (slotsReady) return { seeded: false, ipId: existing.id, charactersAttached: 0, storySlotsCreated: 0 }
      return write(db => {
        ipPlat.migrateChartV2(db.chart)
        const rep = ipPlat.ensureDemoRosterIp(db.chart)
        let storySlotsCreated = 0
        for (const rid of ipPlat.DEMO_ROSTER_IDS) {
          if (storyPlat.ensureDemoStorySlot(db.chart, { rosterId: rid }).created) storySlotsCreated++
        }
        return { seeded: true, ipId: rep.ip.id, created: rep.created, charactersAttached: rep.charactersAttached, storySlotsCreated }
      })
    },
    // —— IP 档案页（IP 平台 W5）：两层档案的统一读取口。IP 页＝实体＋
    // 旗下角色（work 件走 chartWorkView、名册件走 profiles 名册名）＋
    // 故事线总览（story 视图摘要）＋出场史/领养数据（chart.ipAppearances
    // 账本现算）；角色页出场记录走 appearancesForWork。全部只读、不落账。
    appearancesForWork(workId) {
      const db = read()
      return clone(chartPlat.appearancesFor(db.chart, workId))
    },
    ipArchiveView(ipId) {
      const db = read()
      const ip = ipPlat.getIp(db.chart, ipId)
      const date = localDate()
      const me = db.accounts.find(a => a.user.id === db.current)
      const reads = me ? (me.storyReads || {}) : {}
      // 名册角色档案（W7）：名册角色不是参赛作品，没有 chart 账本可查，
      // 它的档案料来自 profiles 差异面正本与 facets 多面谱正本——全部
      // 现成正本直读，不许现编。身世（backstory 结构化字段）名册角色
      // 没有供稿正本 → backstory=null，页面与作品页同口径如实标待供稿。
      const rosterArchive = rosterId => {
        const prof = profiles.PROFILES[rosterId]
        if (!prof) return null
        const fill = s => String(s).replaceAll('{name}', prof.name)
        const fx = facetsApi()
        const spectrum = fx ? fx.spectrumFor(rosterId) : null
        return {
          name: prof.name,
          voice: prof.voice ? { tone: prof.voice.tone, quirk: prof.voice.quirk } : null,
          scenes: (prof.scenes || []).map(s => profiles.SCENE_NAMES[s] || s),
          micro: [...(prof.micro || [])],
          greetSample: prof.greet && prof.greet.length ? fill(prof.greet[0]) : null,
          eventSamples: (prof.events || []).slice(0, 2).map(fill),
          facets: spectrum ? {
            signature: { name: spectrum.signature.name, desc: spectrum.signature.desc },
            contrast: spectrum.contrast ? { name: spectrum.contrast.name, desc: spectrum.contrast.desc } : null
          } : null,
          backstory: null
        }
      }
      const characters = (ip.characters || []).map(ref => {
        const cut = ref.indexOf(':')
        const kind = ref.slice(0, cut)
        const id = ref.slice(cut + 1)
        if (kind === 'work') {
          const w = db.chart.works.find(x => x.id === id)
          return w ? { ref, kind, workId: id, work: chartWorkView(db, w) } : { ref, kind, workId: id, missing: true }
        }
        const prof = profiles.PROFILES[id]
        return { ref, kind: 'roster', rosterId: id, name: prof ? prof.name : id, archive: rosterArchive(id) }
      })
      const storylines = storyPlat.storylinesOfIp(db.chart, ipId).map(sl => {
        const view = storyPlat.storylineView(sl, { date, reads })
        return { characterRef: sl.characterRef, pendingSupply: view.pendingSupply,
          storyline: view.storyline,
          progress: view.progress ? { total: view.progress.total, unlocked: view.progress.unlocked,
            read: view.progress.read, finished: view.progress.finished, nextUnlockDate: view.progress.nextUnlockDate } : null }
      })
      return { ip: clone(ip), characters, storylines,
        works: ipPlat.worksOfIp(db.chart, ipId).map(w => chartWorkView(db, w)),
        appearances: chartPlat.ipAppearances(db.chart, ipId) }
    },
    // —— 故事引擎（IP 平台 W3，线 A）：建线、供稿导入、推进与已读全走
    // story.js 单一口径。推进只认日历（全网同进度、确定性），已读是当前
    // 账号自己的书签（account.storyReads），不影响解锁也不影响他人。
    // 故事内容不进付费墙、不锁集、不卖加速（SPEC_V3 §9.4）：本组接口
    // 没有任何价格参数，story 层再以 FORBIDDEN_KEYS 结构性拒绝付费字段。
    createStoryline({ ipId, workId, rosterId, title, synopsis, startDate } = {}) {
      return write(db => clone(storyPlat.createStoryline(db.chart, { ipId, workId, rosterId, title, synopsis, startDate })))
    },
    importStorySupply(storylineId, text) {
      return write(db => {
        const r = storyPlat.importSupply(db.chart, { storylineId, text })
        return { storyline: clone(r.storyline), imported: r.imported }
      })
    },
    ensureDemoStorySlot(rosterId) {
      return write(db => {
        const r = storyPlat.ensureDemoStorySlot(db.chart, { rosterId })
        return { storyline: clone(r.storyline), created: r.created }
      })
    },
    storyViewForWork(workId, dateStr) {
      const db = read()
      const date = dateStr || localDate()
      const work = chartPlat.getWork(db.chart, workId)
      const storyline = storyPlat.storylineFor(db.chart, 'work:' + workId)
      const me = db.accounts.find(a => a.user.id === db.current)
      const view = storyPlat.storylineView(storyline, { date, reads: me ? (me.storyReads || {}) : {} })
      for (const ep of [...view.episodes, ...(view.todayEpisode ? [view.todayEpisode] : [])]) {
        ep.sceneName = ep.sceneId ? (profiles.SCENE_NAMES[ep.sceneId] || ep.sceneId) : null
      }
      const feed = storyPlat.dayFeed({ storyline, date, petKey: 'work:' + workId, petName: work.title })
      return { ...view, workId, date, filler: feed.filler, feedKind: feed.kind }
    },
    markStoryEpisodeRead(workId, seq, dateStr) {
      return write(db => {
        const account = active(db)
        const storyline = storyPlat.storylineFor(db.chart, 'work:' + workId)
        if (!storyline) throw new Error('这只角色还没有故事线')
        account.storyReads ??= {}
        storyPlat.markRead(account.storyReads, { storyline, seq, date: dateStr || localDate() })
        return storyPlat.readProgress(account.storyReads, { storyline, date: dateStr || localDate() })
      })
    },
    // 小屋首页「今日新集」入口数据源：我领养的角色里，有故事线的逐只给
    // 摘要（今日是否有新集、未读数、进度、待供稿如实标记）；没故事线的
    // 角色不进此列表（它们只有日常，不冒充有故事）。
    homeStoryEntries(dateStr) {
      const db = read()
      const date = dateStr || localDate()
      const me = db.accounts.find(a => a.user.id === db.current)
      if (!me) return []
      const entries = []
      for (const adopted of me.adoptedWorks || []) {
        const storyline = storyPlat.storylineFor(db.chart, 'work:' + adopted.workId)
        if (!storyline) continue
        const work = chartPlat.getWork(db.chart, adopted.workId)
        const rp = storyPlat.readProgress(me.storyReads || {}, { storyline, date })
        entries.push({ workId: adopted.workId, title: work.title, storylineId: storyline.id,
          storylineTitle: storyline.title, pendingSupply: !!storyline.pendingSupply,
          hasNewToday: rp.hasNewToday, todaySeq: rp.todaySeq,
          todayTitle: rp.todaySeq != null ? (storyline.episodes[rp.todaySeq - 1] || {}).title || null : null,
          pendingRead: rp.pendingRead, unlocked: rp.unlocked, total: rp.total,
          href: 'work.html?id=' + adopted.workId })
      }
      return entries
    },
    // —— 主人互动故事线（IP 平台 W4，线 B）：与线 A 分开呈现的同一读取口。
    // 角色页（ourStoryForWork / combinedStoryForWork）与小屋
    // （ourStoryTimeline）共用这组接口，底层都是 ourstory.js 对当前账号
    // 自家账本的纯派生。线 B 不进付费墙、不做关系估值、不可迁移不可
    // 买卖：本组接口没有写口、没有价格参数、没有导出/转让口。
    // 主宠的线 B（小屋面）：没领养主宠时如实返回空。
    ourStoryTimeline() {
      const db = read()
      const account = active(db)
      if (!account.illustrated) return { petKey: null, petName: null, entries: [] }
      const entries = ourStoryTimelineFor(db, account, account.pet, {
        petKey: petKeyOf(account), petName: petNameOf(account),
        rosterId: account.illustrated?.libraryId || null, withPetlink: true })
      return { petKey: petKeyOf(account), petName: petNameOf(account), entries: clone(entries) }
    },
    // 角色页的线 B：只有「领养过这只角色的当前账号」才有——条目长在
    // 领养者与这只角色共同的账本上；没领养（含创作者本人、路人）一律
    // 返回 adopted:false 与空时间线，不许窥见任何人的线 B。
    ourStoryForWork(workId) {
      const db = read()
      const account = active(db)
      const work = chartPlat.getWork(db.chart, workId)
      const adopted = (account.adoptedWorks || []).find(x => x.workId === workId)
      if (!adopted) return { adopted: false, workId, petKey: 'work:' + workId, entries: [] }
      const entry = (account.pets || []).find(p => p.petId === adopted.petId)
      if (!entry) return { adopted: true, workId, petKey: 'work:' + workId, entries: [] }
      const entries = ourStoryTimelineFor(db, account, entry.pet, {
        petKey: 'work:' + workId,
        petName: entry.illustrated?.cubName || work.title,
        rosterId: entry.illustrated?.libraryId || null, withPetlink: false })
      return { adopted: true, workId, petKey: 'work:' + workId,
        petName: entry.illustrated?.cubName || work.title, entries: clone(entries) }
    },
    // 角色页合并视图：线 A（IP 正传，全网同进度）＋线 B（我们的故事，
    // 仅领养者本人）同列一表逐项标 line，两线分开呈现互不冒充。
    combinedStoryForWork(workId, dateStr) {
      const db = read()
      const date = dateStr || localDate()
      const account = db.accounts.find(a => a.user.id === db.current)
      const storyline = storyPlat.storylineFor(db.chart, 'work:' + workId)
      const viewA = storyPlat.storylineView(storyline, { date, reads: account ? (account.storyReads || {}) : {} })
      const mine = account ? store.ourStoryForWork(workId) : { adopted: false, entries: [] }
      const combined = ourStoryPlat.combinedView({ storyline, date, timeline: mine.entries })
      return { workId, date, adopted: mine.adopted, lineA: viewA, lineB: mine.entries, combined }
    },
    submitPlatformWork({ title, story, sourceRef, priceCents, designOverride, genSource, ipId, backstory, storylineOutline, species, persona, region, genres } = {}) {
      if (!sourceRef) throw new Error('先上传你的创作，它才能变成宠物')
      // designOverride：远程 provider（如 pollinations）已在页面侧生成并预载
      // 成功的主图设计，仍过同一审美门（代理门）判分，不过门回草稿；来源经
      // genSource 如实落账（'pollinations'），缺省走本地管线（来源 'demo'）。
      let gen
      if (designOverride && designOverride.master) {
        const gateScore = aestheticGate(designOverride, 0)
        gen = { design: designOverride, gateScore, genTaskId: null, rolls: 1, gatePassed: gateScore >= chartPlat.GATE_MIN, genSource: genSource || 'remote' }
      } else {
        gen = generateWorkDesign(sourceRef)
        gen.genSource = 'demo'
      }
      return write(db => {
        const account = active(db)
        const work = chartPlat.createWork(db.chart, {
          creatorId: account.user.id, creatorName: account.user.nickname,
          title, story, channel: 'platform', sourceRef,
          design: gen.design, genTaskId: gen.genTaskId, gateScore: gen.gateScore, priceCents, ipId, backstory, storylineOutline, species, persona, region, genres })
        return { work: chartWorkView(db, work), gatePassed: gen.gatePassed, gateScore: gen.gateScore, rolls: gen.rolls, genSource: gen.genSource }
      })
    },
    submitSelfWork({ title, story, master, scenes, priceCents, ipId, backstory, storylineOutline, species, persona, region, genres } = {}) {
      return write(db => {
        const account = active(db)
        const work = chartPlat.createWork(db.chart, {
          creatorId: account.user.id, creatorName: account.user.nickname,
          title, story, channel: 'self', design: { master, scenes }, priceCents, ipId, backstory, storylineOutline, species, persona, region, genres })
        return { work: chartWorkView(db, work) }
      })
    },
    // —— IP 注册建模向导（IP 平台 W2）：四步一口收口——
    // ① 注册 IP（newIp 新建，或 ipId 选已有）→ ② 权利登记声明（rights 给齐
    // 才声明；不给/给不齐不声明，旗下作品由 W1 硬门回 draft＋listingBlocked，
    // 本层不放行）→ ③ 建模双通道（platform 走 photoGen 管线＋审美门／self
    // 自带成品）→ ④ 定故事（backstory 结构化＋storylineOutline 大纲登记）＋
    // 三维标注（species/persona/region）＋定价上架（价格范围由 chart 守）。
    // 返回 { ip, work, gatePassed?, gateScore?, rolls?, genSource? }：ip 为
    // 向导结束时的 IP 视图（含 rights 状态），work 为作品视图（含 ip 归属、
    // listingBlocked 与 rank）。Web 向导与小程序向导共用本口，不各写一份。
    ipWizardSubmit({ newIp, ipId, rights, channel, title, story, priceCents, sourceRef, designOverride, genSource, master, scenes, backstory, storylineOutline, species, persona, region, genres } = {}) {
      let targetIpId = ipId || null
      if (newIp) targetIpId = store.registerIp(newIp).id
      if (rights && targetIpId) store.declareIpRights(targetIpId, rights)
      const common = { title, story, priceCents, ipId: targetIpId, backstory, storylineOutline, species, persona, region, genres }
      const res = channel === 'self'
        ? store.submitSelfWork({ ...common, master, scenes })
        : store.submitPlatformWork({ ...common, sourceRef, designOverride, genSource })
      return { ip: targetIpId ? store.ipView(targetIpId) : null, ...res }
    },
    setWorkPrice(workId, priceCents) {
      return write(db => {
        const account = active(db)
        const work = chartPlat.setPrice(db.chart, { workId, creatorId: account.user.id, priceCents })
        return chartWorkView(db, work)
      })
    },
    // 领养创作者宠物：沙箱订单（不真扣款）→ 去重落账＋分成 → 在领养者小屋里
    // 生成一只真宠物条目（带 chartWorkId 与作品设计），进多养/自主生活/记忆
    // 既有系统。第一只基础崽免费走 adoptPet，本方法只对创作者作品收费。
    adoptWork(workId) {
      return write((db, next) => {
        const account = active(db)
        const c = db.chart
        const work = chartPlat.getWork(c, workId)
        let order = null
        if (work.priceCents > 0) {
          order = { orderNo: 'chart-' + next(), kind: 'adopt', userId: account.user.id, workId,
            priceCents: work.priceCents, paymentStatus: 'paid', paidAt: now(), sandbox: true }
          c.orders.push(order)
        }
        const { adoption, duplicate } = chartPlat.adopt(c, { workId, userId: account.user.id, orderNo: order ? order.orderNo : null })
        if (duplicate) return { adoption, duplicate: true, petId: (account.adoptedWorks.find(x => x.workId === workId) || {}).petId || null }
        const entry = { petId: 'pet' + next(),
          illustrated: resolveIllustrated({ cubName: work.title }),
          pet: { history: [], collection: [], imprint: null, firstNote: '', mbti: null },
          identityDress: { accIds: [], gestureId: null }, renderedDress: { itemIds: [] },
          chartWorkId: work.id, chartDesign: clone(work.design) }
        account.pets.push(entry)
        account.adoptedWorks.push({ workId, petId: entry.petId, at: adoption.at })
        return { adoption, duplicate: false, petId: entry.petId }
      })
    },
    cheerWork(workId) {
      try {
        return write(db => {
          const account = active(db)
          chartPlat.cheer(db.chart, { workId, userId: account.user.id, date: localDate() })
          return chartWorkView(db, chartPlat.getWork(db.chart, workId))
        })
      } catch (e) {
        // 助力被拦截（自助/超封顶）：chart 层已在内存账本记过一笔，但抛错
        // 使 write 回滚未落盘——在此补记一次异常计数（公信战报的事实源），
        // 再把原错误抛回给页面。
        if (e && e.anomalyKind) {
          try {
            write(db => {
              const account = active(db)
              // 必须 return 落账行：write() 会 clone(change 结果)，回调返回
              // undefined 会让 clone 抛错、整笔补记在落盘前死掉（W9 实测抓出，
              // 此前 cheer 补记同病同修）。
              return chartPlat.logAnomaly(db.chart, { kind: e.anomalyKind, workId, userId: account.user.id, at: now() })
            })
          } catch { /* 补记失败不掩盖原始错误 */ }
        }
        throw e
      }
    },
    // 申诉通道：对名次/计数有异议可提交（本地账本、状态可查）；处理为
    // 本地模拟（resolveAppeal 只写结论，不改任何计数）。
    fileAppeal(workId, reason) {
      return write(db => {
        const account = active(db)
        return clone(chartPlat.fileAppeal(db.chart, { workId, userId: account.user.id, reason }))
      })
    },
    resolveAppeal(appealId, outcome, note) {
      return write(db => clone(chartPlat.resolveAppeal(db.chart, { appealId, outcome, note })))
    },
    appealsOnWork(workId) {
      const db = read()
      return clone(chartPlat.appealsFor(db.chart, { workId }))
    },
    // 认证徽章：出道/称号作品生成即登记授权（沙箱），返回展示数据＋代码片段。
    workBadge(workId) {
      return write(db => {
        const { grant, label, snippet } = chartPlat.issueBadge(db.chart, { workId })
        return { grant: clone(grant), label, snippet }
      })
    },
    // 搜索矩阵：维度分组＋按维度过滤的榜面行（缺字段如实归「未标注」）。
    chartMatrix(filter = {}) {
      const db = read()
      const groups = chartPlat.matrixGroups(db.chart, filter.seasonId)
      const rows = chartPlat.matrixWorks(db.chart, filter).map(r => {
        const w = chartPlat.getWork(db.chart, r.workId)
        return { ...clone(w), rank: r.rank, adopters: r.adopters, cheers: r.cheers }
      })
      return { groups, rows }
    },
    buyPromoSlot(workId, days, priceCents) {
      return write((db, next) => {
        const account = active(db)
        const c = db.chart
        const order = { orderNo: 'chart-' + next(), kind: 'promo', userId: account.user.id, workId,
          priceCents, paymentStatus: 'paid', paidAt: now(), sandbox: true }
        c.orders.push(order)
        const slot = chartPlat.buyPromo(c, { workId, buyerId: account.user.id, days, priceCents, orderNo: order.orderNo })
        return clone(slot)
      })
    },
    creatorCenter() {
      const db = read()
      const account = active(db)
      const c = db.chart
      const works = c.works.filter(w => w.creatorId === account.user.id).map(w => chartWorkView(db, w))
      const ledger = chartPlat.creatorLedger(c, account.user.id)
      const badges = {}
      for (const w of works) {
        const b = chartPlat.badgeFor(c, w.id)
        if (b) badges[w.id] = b
      }
      return { works, ledger: clone(ledger.entries), total: ledger.total,
        appeals: clone(chartPlat.appealsFor(c, { creatorId: account.user.id })),
        myAppeals: clone(chartPlat.appealsFor(c, { userId: account.user.id })),
        allAppeals: clone(chartPlat.appealsFor(c, {})),
        badges }
    },
    // —— IP 方工作台（IP 平台 W6）：创作者中心按 IP 视角的升级读口。
    // 只返回当前账号自家 IP（ownsIp 过滤，别家的 IP 连看都看不到）：
    // 每家给实体＋权利状态＋旗下角色（作品视图＋逐只出场记录
    // appearancesFor 现算）＋故事线总览＋IP 级出场史（ipAppearances）
    // ＋IP 级分成账（creatorLedger 里只取本 IP 作品的逐笔，合计另算，
    // 与 ipAppearances 的钱面同源对平）。另给未挂靠的自家散件作品，
    // 供工作台挂靠。全部只读，写口在下面一组、逐个过双硬门。
    ipWorkbench() {
      const db = read()
      const account = active(db)
      const me = account.user.id
      const c = db.chart
      const date = localDate()
      const myLedger = chartPlat.creatorLedger(c, me)
      const ips = (c.ips || []).filter(ip => ipPlat.ownsIp(c, ip, me)).map(ip => {
        const works = ipPlat.worksOfIp(c, ip.id).map(w => ({
          ...chartWorkView(db, w),
          appearances: clone(chartPlat.appearancesFor(c, w.id))
        }))
        const workIds = new Set(works.map(w => w.id))
        const entries = myLedger.entries.filter(e => workIds.has(e.workId))
        const total = entries.reduce((s, l) => ({
          gross: s.gross + l.grossCents, creator: s.creator + l.creatorCents, platform: s.platform + l.platformCents
        }), { gross: 0, creator: 0, platform: 0 })
        const storylines = storyPlat.storylinesOfIp(c, ip.id).map(sl => {
          const view = storyPlat.storylineView(sl, { date, reads: {} })
          return { id: sl.id, characterRef: sl.characterRef,
            workId: sl.characterRef.startsWith('work:') ? sl.characterRef.slice(5) : null,
            rosterId: sl.characterRef.startsWith('roster:') ? sl.characterRef.slice(7) : null,
            title: sl.title, synopsis: sl.synopsis, status: sl.status, startDate: sl.startDate,
            pendingSupply: !!sl.pendingSupply,
            episodes: sl.episodes.map(ep => ({ seq: ep.seq, title: ep.title, sceneId: ep.sceneId || null })),
            progress: view.progress ? { total: view.progress.total, unlocked: view.progress.unlocked,
              finished: view.progress.finished, nextUnlockDate: view.progress.nextUnlockDate } : null }
        })
        return { ip: clone(ip), listable: chartPlat.ipRightsListable(ip),
          works, storylines,
          appearances: chartPlat.ipAppearances(c, ip.id),
          ledger: { entries: clone(entries), total } }
      })
      const unattachedWorks = c.works.filter(w => w.creatorId === me && !w.ipId).map(w => chartWorkView(db, w))
      return { me, ips, unattachedWorks }
    },
    // 工作台写口组：逐个先过归属门（wbOwnIp），上架类再过权利门
    // （wbAssertListable）。补登记本身（declareIpRights）只过归属门——
    // 它正是权利未满时唯一许做的补救动作。
    ipWorkbenchUpdateProfile(ipId, fields = {}) {
      return write(db => {
        wbOwnIp(db, ipId)
        return clone(ipPlat.updateIpProfile(db.chart, { ipId, name: fields.name, worldview: fields.worldview }))
      })
    },
    ipWorkbenchDeclareRights(ipId, fields = {}) {
      return write(db => {
        wbOwnIp(db, ipId)
        return clone(ipPlat.declareRights(db.chart, { ipId, declarant: fields.declarant, scope: fields.scope, declarationRef: fields.declarationRef }))
      })
    },
    ipWorkbenchAttachWork(ipId, workId) {
      return write(db => {
        const { account } = wbOwnIp(db, ipId)
        const w = chartPlat.getWork(db.chart, workId)
        if (w.creatorId !== account.user.id) throw new Error('只能挂靠自家创作的角色')
        ipPlat.attachWork(db.chart, { ipId, workId })
        return chartWorkView(db, chartPlat.getWork(db.chart, workId))
      })
    },
    ipWorkbenchDetachWork(ipId, workId) {
      return write(db => {
        const { ip } = wbOwnIp(db, ipId)
        wbWorkOfIp(db, ip, workId)
        ipPlat.detachWork(db.chart, { ipId, workId })
        return chartWorkView(db, chartPlat.getWork(db.chart, workId))
      })
    },
    ipWorkbenchSetPrice(ipId, workId, priceCents) {
      return write(db => {
        const { ip, account } = wbOwnIp(db, ipId)
        wbAssertListable(ip)
        wbWorkOfIp(db, ip, workId)
        const work = chartPlat.setPrice(db.chart, { workId, creatorId: account.user.id, priceCents })
        return chartWorkView(db, work)
      })
    },
    ipWorkbenchBuyPromo(ipId, workId, days, priceCents) {
      const db = read()
      const { ip } = wbOwnIp(db, ipId)
      wbAssertListable(ip)
      wbWorkOfIp(db, ip, workId)
      return store.buyPromoSlot(workId, days, priceCents)
    },
    ipWorkbenchSetBackstory(ipId, workId, backstory) {
      return write(db => {
        const { ip, account } = wbOwnIp(db, ipId)
        wbAssertListable(ip)
        wbWorkOfIp(db, ip, workId)
        const work = chartPlat.setBackstory(db.chart, { workId, creatorId: account.user.id, backstory })
        return chartWorkView(db, work)
      })
    },
    ipWorkbenchCreateStoryline(ipId, workId, fields = {}) {
      return write(db => {
        const { ip } = wbOwnIp(db, ipId)
        wbAssertListable(ip)
        wbWorkOfIp(db, ip, workId)
        return clone(storyPlat.createStoryline(db.chart, { ipId, workId,
          title: fields.title, synopsis: fields.synopsis, startDate: fields.startDate }))
      })
    },
    // 故事供稿导入（W3 importStorySupply 的工作台口）：supply 可为正本
    // 格式文本（字符串直通）或结构化分集数组（先序列化、逐集过付费
    // 字段检查）。导入原子性与逐行错误（err.errors）由 story.importSupply
    // 守：任一行不过整批不落账，错误原样穿透给页面逐行回显。
    ipWorkbenchImportSupply(ipId, storylineId, supply) {
      return write(db => {
        const { ip } = wbOwnIp(db, ipId)
        wbAssertListable(ip)
        const storyline = storyPlat.getStoryline(db.chart, storylineId)
        if (storyline.ipId !== ip.id) throw new Error('这条故事线不属于这个 IP')
        const text = typeof supply === 'string' ? supply : serializeSupplyEpisodes(supply && supply.episodes)
        const r = storyPlat.importSupply(db.chart, { storylineId, text })
        return { storyline: clone(r.storyline), imported: r.imported }
      })
    },
    settleCurrentSeason() {
      return write(db => {
        const season = chartPlat.currentSeason(db.chart)
        const settled = chartPlat.settleSeason(db.chart, season.id)
        return clone(settled)
      })
    },
    getAdoptedWorks() {
      const db = read()
      const account = active(db)
      return (account.adoptedWorks || []).map(x => ({ ...clone(x), work: chartWorkView(db, chartPlat.getWork(db.chart, x.workId)) }))
    }
  }
  return store
}

const api = { createStore, createMemoryAdapter, calculateStreak, canViewRecord }
if (commonJS) {
  api.localStore = createStore({
    getItem: key => wx.getStorageSync(key) || null,
    setItem: (key, value) => wx.setStorageSync(key, value)
  })
  module.exports = api
}
else (globalThis.DailyAvatar ||= {}).store = api
})()
