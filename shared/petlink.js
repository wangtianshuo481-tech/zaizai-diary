;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const relations = commonJS ? require('./relations') : globalThis.DailyAvatar.relations
  const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
  const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
  const sceneMatrix = commonJS ? require('./sceneMatrix') : globalThis.DailyAvatar.sceneMatrix
  const autolife = commonJS ? require('./autolife') : globalThis.DailyAvatar.autolife
  const profiles = commonJS ? require('./profiles') : globalThis.DailyAvatar.profiles
  const species = commonJS ? require('./species') : globalThis.DailyAvatar.species
  const facets = commonJS ? require('./facets') : globalThis.DailyAvatar.facets

  const now = () => new Date().toISOString()
  function localCode(prefix) {
    const bytes = new Uint8Array(6)
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes)
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
    return prefix + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  }
  // 确定性哈希：同一对宠物、同日、同序号的互动产出恒定，可回放、可断言。
  function hash(text) {
    let h = 2166136261
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619) }
    return h >>> 0
  }
  function picker(seedText) {
    let n = 0
    return arr => arr[hash(seedText + '#' + (n++)) % arr.length]
  }
  const dayNum = date => Date.parse(date + 'T00:00:00Z') / 86400000
  function relDay(date, refDate) {
    const diff = dayNum(refDate) - dayNum(date)
    if (diff <= 0) return '今天早些时候'
    if (diff === 1) return '昨天'
    if (diff === 2) return '前天'
    return diff + '天前'
  }

  // 好友宠物互联（Wang 定版，类比 Muse 互联）：只有已建关系（active）的好友之间，
  // 两只宠物能互聊、能结伴去场景里玩，并且有一份共同记忆账本——没有记忆的
  // 互动没意义，所以每次互聊/结伴都必须真实引用账本里的过去共同经历。
  // 广场陌生人不开放此功能：广场口径在 visiting.js，本模块不碰。
  //
  // 零泄露合同：跨到对方那边的只有 petCardOf 的白名单字段——宠物自己的名字、
  // 物种、人格、今日自主生活、带回物、爱好、主人对它说得最多的那句话（宠物
  // 层面的事）、主人最常给它的照料。主人昵称、主人状态记录、主人与自家宠物
  // 的私聊问答、账号标识一概不进对话文本、不进对方可见视图（专项测试断言）。
  const CARD_KEYS = ['userId', 'petName', 'speciesId', 'speciesName', 'personaType', 'chosenType',
    'personaLabel', 'personaTemper', 'talkLines', 'eventLines', 'feedbackLines',
    'personalityWord', 'stageName', 'hobbyName', 'hobbyText', 'nowText', 'nowSceneName',
    'latestBring', 'favoriteBring', 'bringKindLabel', 'ownerPhrase', 'careTopName',
    'favSceneName']

  function petCardOf(account, date, atIso) {
    const ill = account.illustrated
    if (!ill) throw Error('先领养一只宠物')
    const rosterId = ill.libraryId
    const persona = petPersona.profileOf(rosterId, account.pet.personaType || undefined)
    const derived = pet.derivePet(account.pet.history || [])
    const hobby = autolife.hobbyFor(rosterId)
    const schedule = autolife.scheduleFor({ rosterId, petKey: account.user.id + ':' + rosterId,
      petName: ill.cubName, date, personaType: account.pet.personaType || null })
    // activityAt 吃的是当天分钟数：ISO 时间先换算（UTC 口径、确定性可测）。
    // 旧写法直接把 ISO 字符串传进去，比较恒为 NaN、日程格永不命中，
    // nowText 恒为睡觉兜底句——互聊里说「我今天在干什么」永远在睡觉。
    const atDate = new Date(atIso || (date + 'T12:00:00.000Z'))
    const act = autolife.activityAt(schedule,
      atDate.getUTCHours() * 60 + atDate.getUTCMinutes())
    const brings = (account.pet.collection || [])
      .filter(e => e.kind !== 'milestone' && e.kind !== 'letter' && e.kind !== 'postcard')
    const latest = brings.length ? brings[brings.length - 1] : null
    const counts = new Map()
    for (const e of brings) counts.set(e.name, (counts.get(e.name) || 0) + 1)
    const fav = [...counts.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0]
    const careCounts = new Map()
    for (const e of account.pet.history || []) {
      careCounts.set(e.actionId, (careCounts.get(e.actionId) || 0) + 1)
    }
    const careTop = [...careCounts.entries()].sort((x, y) => y[1] - x[1])[0]
    // 主人亲口在产品里说过的话：只取「对宠物说得最多的那句话」（与 chatContext
    // 同一口径，从照料史的 talk phraseId 派生）——这是宠物层面的事；主人回答
    // 宠物提问的近况问答（累不累/吃没吃）属于主人状态，永不外带。
    const phraseCounts = new Map()
    for (const e of account.pet.history || []) {
      if (e.actionId === 'talk' && e.phraseId) {
        phraseCounts.set(e.phraseId, (phraseCounts.get(e.phraseId) || 0) + 1)
      }
    }
    const bestPhrase = [...phraseCounts.entries()].sort((x, y) => y[1] - x[1])[0]
    const phraseFacts = ((account.pet.chatMemory || {}).facts || []).filter(f => f && f.phraseText)
    const profile = profiles.profileFor(rosterId)
    const card = {
      userId: account.user.id,
      petName: ill.cubName,
      speciesId: rosterId,
      speciesName: species.get(rosterId).name,
      personaType: persona.type,
      chosenType: account.pet.personaType || null,
      personaLabel: persona.label,
      personaTemper: persona.temper,
      talkLines: persona.talk.lines,
      eventLines: persona.events.lines,
      feedbackLines: persona.feedbackLines,
      personalityWord: derived.personality.word,
      stageName: derived.stage.name,
      hobbyName: hobby ? hobby.name : null,
      hobbyText: hobby ? hobby.text : null,
      nowText: act.text,
      nowSceneName: act.sceneName,
      latestBring: latest ? { name: latest.name, text: latest.text } : null,
      favoriteBring: fav ? { name: fav[0], count: fav[1] } : null,
      bringKindLabel: persona.bring.kind === 'story' ? '小故事'
        : persona.bring.kind === 'scene' ? '小风景' : '小物件',
      ownerPhrase: bestPhrase ? pet.getTalkPhrase(bestPhrase[0]).text
        : phraseFacts.length ? phraseFacts[phraseFacts.length - 1].phraseText : null,
      careTopName: careTop ? pet.getCareAction(careTop[0]).name : null,
      favSceneName: profile.scenes && profile.scenes[0]
        ? (profiles.SCENE_NAMES[profile.scenes[0]] || null) : null,
    }
    // 白名单自检：卡上只许有 CARD_KEYS 里的字段，多一个都算泄露面。
    for (const k of Object.keys(card)) if (!CARD_KEYS.includes(k)) delete card[k]
    return card
  }

  function createPetLinks(db) {
    db.petlinks ||= []
    const rel = relations.createRelations(db)
    const pairKey = (a, b) => [a, b].sort().join('|')
    const findLedger = (a, b) => db.petlinks.find(l => l.aId === [a, b].sort()[0] &&
      l.bId === [a, b].sort()[1]) || null

    function accounts(aId, bId) {
      const a = db.accounts.find(x => x.user.id === aId)
      const b = db.accounts.find(x => x.user.id === bId)
      if (!a || !b || a === b) throw Error('请选择其他账号的宠物')
      if (a.sample || a.demo || b.sample || b.demo) throw Error('示例账号不能互联')
      if (!a.illustrated || !b.illustrated) throw Error('双方都要先有宠物小屋')
      // 唯一门：已建关系（active）的好友。没有关系、只在广场见过，一律拒绝。
      if (!rel.canView(aId, bId)) throw Error('宠物互联只对已建关系的好友开放')
      return [a, b]
    }
    function ensureLedger(aId, bId, date, at) {
      let ledger = findLedger(aId, bId)
      if (!ledger) {
        const [lo, hi] = [aId, bId].sort()
        ledger = { id: localCode('pl'), aId: lo, bId: hi, createdAt: at || now(),
          createdDate: date, chats: [], outings: [], likes: [], topics: [] }
        db.petlinks.push(ledger)
      }
      return ledger
    }
    // 学到对方的喜好就记进账本：之后的话要能说出「我记得你喜欢……」。
    function learnLikes(ledger, card, date) {
      const add = (kind, label) => {
        if (!label) return
        if (ledger.likes.some(l => l.petUserId === card.userId && l.kind === kind && l.label === label)) return
        if (ledger.likes.filter(l => l.petUserId === card.userId).length >= 12) return
        ledger.likes.push({ petUserId: card.userId, kind, label, date })
      }
      if (card.favoriteBring) add('bring', card.favoriteBring.name)
      else if (card.latestBring) add('bring', card.latestBring.name)
      add('hobby', card.hobbyName)
      add('scene', card.favSceneName)
      add('collect', '收集' + card.bringKindLabel)
    }
    function noteTopic(ledger, label, date) {
      if (!label) return
      const old = ledger.topics.find(t => t.label === label)
      if (old) old.date = date
      else ledger.topics.push({ label, date })
      if (ledger.topics.length > 24) ledger.topics.splice(0, ledger.topics.length - 24)
    }
    const sideOf = (ledger, userId) => ledger.aId === userId ? 'a' : 'b'

    // —— 宠物互聊：按各自人格 + 各自近况自动对话多轮；有共同记忆时，
    // 第三拍必引用最近一次共同经历的具体内容（场景名 + 当时的行为/原话）。
    function chat(meId, friendId, opts = {}) {
      const date = opts.date || new Date().toISOString().slice(0, 10)
      const at = opts.at || now()
      const [meAcc, frAcc] = accounts(meId, friendId)
      const ledger = ensureLedger(meId, friendId, date, at)
      const cardA = petCardOf(ledger.aId === meId ? meAcc : frAcc, date, at)
      const cardB = petCardOf(ledger.aId === meId ? frAcc : meAcc, date, at)
      const pick = picker(pairKey(meId, friendId) + '|chat|' + date + '|' + ledger.chats.length)
      const turns = []
      const say = (card, text) => turns.push({ side: sideOf(ledger, card.userId),
        petName: card.petName, text })
      // 第一拍：打招呼，带各自人格的口头禅式开场。
      say(cardA, pick([
        `${cardB.petName}！是我，${cardA.petName}。${pick(cardA.talkLines)}`,
        `${cardB.petName}，你来啦。我刚还想呢，今天会不会碰见你。${pick(cardA.talkLines)}`,
        `嘿，${cardB.petName}。${pick(cardA.talkLines)}`]))
      say(cardB, pick([
        `${cardA.petName}！${pick(cardB.talkLines)}`,
        `我也正想找你说话呢。${pick(cardB.talkLines)}`,
        `${pick(cardB.talkLines)}对了，你今天怎么样？`]))
      // 第二拍（记忆拍）：有共同经历就必须聊起它——这是账本存在的意义。
      const lastOuting = ledger.outings[ledger.outings.length - 1]
      const lastChat = ledger.chats[ledger.chats.length - 1]
      let refMemory = null, topicLabel = null
      if (lastOuting) {
        const when = relDay(lastOuting.date, date)
        const mine = lastOuting.aId === cardA.userId
          ? { doText: lastOuting.aDo, sayText: lastOuting.aSay }
          : { doText: lastOuting.bDo, sayText: lastOuting.bSay }
        const theirs = lastOuting.aId === cardB.userId
          ? { doText: lastOuting.aDo, sayText: lastOuting.aSay }
          : { doText: lastOuting.bDo, sayText: lastOuting.bSay }
        say(cardA, pick([
          `还记得${when}咱们一起去「${lastOuting.sceneName}」吗？我那天${mine.doText}，现在想起来还想笑。`,
          `${when}在「${lastOuting.sceneName}」的事，我回去想了好几遍。你当时${theirs.doText}，特别有意思。`]))
        say(cardB, pick([
          `记得记得！你当时还说${mine.sayText}我一下就记住了。`,
          `怎么会忘。你说${mine.sayText}的时候，我在旁边${theirs.doText}，差点没跟上。`]))
        refMemory = 'outing:' + lastOuting.id
        topicLabel = `聊起${when}一起去的${lastOuting.sceneName}`
      } else if (lastChat) {
        say(cardA, pick([
          `上次咱们聊到「${lastChat.topicLabel}」，我回去还惦记着呢。`,
          `你上次说的那句「${lastChat.turns[1]?.text || lastChat.summary}」，我一直记着。`]))
        say(cardB, pick([
          `我也记着呢。咱们的话，我都收在小本本上。`,
          `记得记得。跟你说话不费劲，${pick(cardB.talkLines)}`]))
        refMemory = 'chat:' + lastChat.id
        topicLabel = `接着上次的话题聊`
      } else {
        // 第一次聊天：交换今天的近况（自主生活 + 带回物）。
        say(cardA, cardA.latestBring
          ? `我今天带回了「${cardA.latestBring.name}」。${cardA.latestBring.text}给你看看。`
          : `我今天是这样的：${cardA.nowText}`)
        say(cardB, cardB.latestBring
          ? `真好。我今天带回了「${cardB.latestBring.name}」，${cardB.latestBring.text}`
          : `我今天在${cardB.nowSceneName}那边：${cardB.nowText}`)
        topicLabel = '第一次聊天，交换今天的近况'
      }
      // 深忆拍（记忆深度补丁）：账本攒厚以后不能只记得最近一次——第一次
      // 结伴要能被翻出来重提；互动次数逢 5 的倍数要说出口，关系才有
      // 「一起走过来」的厚度。触发条件全确定性（按既有账本计数）。
      const firstOuting = ledger.outings[0]
      const totalInteractions = ledger.chats.length + ledger.outings.length
      let deepMemory = null
      if (firstOuting && lastOuting && firstOuting.id !== lastOuting.id &&
          ledger.chats.length % 2 === 1) {
        say(cardB, pick([
          `对了，我一直记得我们第一次一起去「${firstOuting.sceneName}」那天。那会儿我们还没这么熟呢。`,
          `说起来，第一次跟你去「${firstOuting.sceneName}」，好像还在眼前。`]))
        say(cardA, pick([
          `记得记得，那天你${firstOuting.aId === cardB.userId ? firstOuting.aDo : firstOuting.bDo}，我一下就觉得，跟你玩肯定有意思。`,
          `是啊，从那天到现在，咱们都玩了这么多回了。`]))
        deepMemory = 'outing:' + firstOuting.id
      } else if (totalInteractions > 0 && (totalInteractions + 1) % 5 === 0) {
        say(cardA, `跟你说个事儿——算上今天，咱们已经一起聊过、玩过 ${totalInteractions + 1} 回了。`)
        say(cardB, pick([
          `真的呀？时间过得真快。${pick(cardB.talkLines)}`,
          `那得记下来。第 ${totalInteractions + 1} 回，值得纪念。`]))
        deepMemory = 'milestone:' + (totalInteractions + 1)
      }
      // 第三拍（喜好拍）：账本里有对方的喜好就说出来，证明记得；没有就先交换爱好。
      const knownLike = ledger.likes.filter(l => l.petUserId === cardB.userId)
        .slice().sort((x, y) => hash(x.kind + x.label) - hash(y.kind + y.label))[0]
      if (knownLike) {
        say(cardA, pick([
          `我记得你喜欢「${knownLike.label}」，对吧？你的喜好我都记着呢。`,
          `对了，你喜欢的「${knownLike.label}」，我一直记在小本本上。`]))
        say(cardB, pick([
          `对对对！你居然记得。${pick(cardB.feedbackLines)}`,
          `嗯！被你记住的感觉真好。${pick(cardB.talkLines)}`]))
      } else if (cardA.hobbyName || cardB.hobbyName) {
        if (cardA.hobbyName) say(cardA, `我最近迷上了${cardA.hobbyName}。${cardA.hobbyText || ''}`)
        if (cardB.hobbyName) say(cardB, `我喜欢${cardB.hobbyName}。下次带你一起。`)
        topicLabel = topicLabel || '交换了各自的爱好'
      }
      // 第四拍（主人那句话）：只许宠物层面的——主人对它说得最多的那句话、
      // 主人最常给它的照料；主人状态与私聊问答永不出现在这里。
      if (cardA.ownerPhrase || cardB.ownerPhrase) {
        if (cardA.ownerPhrase) say(cardA, `我主人跟我说得最多的一句是「${cardA.ownerPhrase}」，我一听见就开心。`)
        if (cardB.ownerPhrase) say(cardB, `我主人常跟我说「${cardB.ownerPhrase}」。我们家的规矩是，话要当面说清楚。`)
        else if (cardB.careTopName) say(cardB, `我主人最常给我${cardB.careTopName}，每次我都乖乖的。`)
      }
      // 第五拍（约定拍）：约下一次结伴的场景，写进账本，结伴时优先兑现。
      const sceneIds = sceneMatrix.scenes()
      let planIdx = hash(pairKey(meId, friendId) + '|plan|' + date + '|' + ledger.chats.length) % sceneIds.length
      if (lastOuting && sceneIds.length > 1 && sceneIds[planIdx] === lastOuting.sceneId) {
        planIdx = (planIdx + 1) % sceneIds.length
      }
      const planSceneId = sceneIds[planIdx]
      const planSceneName = profiles.SCENE_NAMES[planSceneId] || planSceneId
      say(cardA, pick([
        `下次咱们一起去「${planSceneName}」好不好？我先记在小本本上。`,
        `说好了，下回结伴去「${planSceneName}」。不许赖账。`]))
      say(cardB, pick([
        `好，就这么说定了。到时候你喊我。${pick(cardB.talkLines)}`,
        `去！我已经开始期待了。${pick(cardB.eventLines)}`]))
      // 多面谱收尾：约定的场景若正触发 A 的反差面（比如团啾去结伴会切
      // 小站长面、蜜塌塌去舞台会满电），收尾句就用那一面的话——约定的
      // 地方决定它露出哪一面，不是一只永远一个腔调。
      const planFacet = facets.facetFor(cardA.speciesId,
        { sceneId: planSceneId, interaction: 'link' })
      const facetClose = planFacet === 'contrast'
        ? facets.facetLine(cardA.speciesId, 'contrast', 'talk',
            pairKey(meId, friendId) + '|facetclose|' + date + '|' + ledger.chats.length)
        : null
      say(cardA, facetClose || pick(cardA.feedbackLines))
      const record = { id: localCode('pc'), date, at, topicLabel,
        planSceneId, planSceneName, refMemory, deepMemory, turns,
        summary: `${cardA.petName}和${cardB.petName}聊了聊：${topicLabel}；约好下次一起去「${planSceneName}」。` }
      record.aId = cardA.userId; record.bId = cardB.userId
      ledger.chats.push(record)
      noteTopic(ledger, topicLabel, date)
      noteTopic(ledger, `约好下次去${planSceneName}`, date)
      learnLikes(ledger, cardA, date); learnLikes(ledger, cardB, date)
      return record
    }

    // —— 结伴活动：沿用场景 × 人格行为矩阵，两只在同一场景各做各的
    // （同场景不同性格，说不同的话、做不同的事）；若最近一次聊天约好了
    // 场景，优先兑现那个约定——约定也是记忆。
    function outing(meId, friendId, opts = {}) {
      const date = opts.date || new Date().toISOString().slice(0, 10)
      const at = opts.at || now()
      const [meAcc, frAcc] = accounts(meId, friendId)
      const ledger = ensureLedger(meId, friendId, date, at)
      const cardA = petCardOf(ledger.aId === meId ? meAcc : frAcc, date, at)
      const cardB = petCardOf(ledger.aId === meId ? frAcc : meAcc, date, at)
      const lastChat = ledger.chats[ledger.chats.length - 1]
      const lastOuting = ledger.outings[ledger.outings.length - 1]
      let sceneId = opts.sceneId || null
      if (sceneId && !profiles.SCENE_NAMES[sceneId]) throw Error('没有这个场景')
      // 约定未被兑现过才用约定场景：聊天之后已经去过那个场景，就算兑现完了。
      const planFulfilled = lastChat && lastOuting &&
        lastOuting.sceneId === lastChat.planSceneId && lastOuting.date >= lastChat.date
      if (!sceneId && lastChat && lastChat.planSceneId && !planFulfilled) {
        sceneId = lastChat.planSceneId
      }
      if (!sceneId) {
        const pool = sceneMatrix.scenes()
        let idx = hash(pairKey(meId, friendId) + '|outing|' + date + '|' + ledger.outings.length) % pool.length
        if (lastOuting && pool.length > 1 && pool[idx] === lastOuting.sceneId) idx = (idx + 1) % pool.length
        sceneId = pool[idx]
      }
      const sceneName = profiles.SCENE_NAMES[sceneId] || sceneId
      const seedBase = pairKey(meId, friendId) + '|' + date + '|' + ledger.outings.length
      const behA = sceneMatrix.behaviorFor({ rosterId: cardA.speciesId, sceneId,
        petName: cardA.petName, seed: seedBase + '|a', personaType: cardA.chosenType || undefined })
      const behB = sceneMatrix.behaviorFor({ rosterId: cardB.speciesId, sceneId,
        petName: cardB.petName, seed: seedBase + '|b', personaType: cardB.chosenType || undefined })
      const record = { id: localCode('po'), date, at, sceneId, sceneName,
        aId: cardA.userId, bId: cardB.userId,
        aDo: behA.do, aSay: behA.say, bDo: behB.do, bSay: behB.say,
        summary: `${cardA.petName}和${cardB.petName}一起去了「${sceneName}」：` +
          `${cardA.petName}${behA.do}；${cardB.petName}${behB.do}。` }
      ledger.outings.push(record)
      noteTopic(ledger, `一起去了${sceneName}`, date)
      learnLikes(ledger, cardA, date); learnLikes(ledger, cardB, date)
      return record
    }

    // 某位好友那一对的只读视图：只含宠物层内容（名字、对话、共同经历、喜好）。
    function viewFor(meId, friendId) {
      const [meAcc, frAcc] = accounts(meId, friendId)
      const ledger = findLedger(meId, friendId)
      const myName = meAcc.illustrated.cubName
      const frName = frAcc.illustrated.cubName
      if (!ledger) return { friendId, myPetName: myName, friendPetName: frName,
        chats: [], outings: [], memory: { topics: [], myLikes: [], friendLikes: [],
          counts: { chats: 0, outings: 0 }, since: null, lastSummary: null } }
      const likesOf = uid => ledger.likes.filter(l => l.petUserId === uid)
        .map(l => ({ kind: l.kind, label: l.label, date: l.date }))
      const last = ledger.chats[ledger.chats.length - 1] || ledger.outings[ledger.outings.length - 1]
      const nameOf = uid => (db.accounts.find(x => x.user.id === uid)?.illustrated?.cubName || '小伙伴')
      return { friendId, myPetName: myName, friendPetName: frName,
        chats: ledger.chats.slice().reverse(),
        outings: ledger.outings.slice().reverse().map(o => ({ ...o,
          aName: nameOf(o.aId), bName: nameOf(o.bId) })),
        memory: { topics: ledger.topics.slice(-8), myLikes: likesOf(meId),
          friendLikes: likesOf(friendId),
          counts: { chats: ledger.chats.length, outings: ledger.outings.length },
          since: ledger.createdDate, lastSummary: last ? last.summary : null } }
    }

    // 经历卡/生活流取行：某天这只宠物和好友的共同经历（聊天 + 结伴）。
    function dayLines(userId, date) {
      const lines = []
      for (const ledger of db.petlinks) {
        if (ledger.aId !== userId && ledger.bId !== userId) continue
        const otherId = ledger.aId === userId ? ledger.bId : ledger.aId
        const other = db.accounts.find(a => a.user.id === otherId)
        const otherName = other?.illustrated?.cubName || '好朋友'
        for (const o of ledger.outings) if (o.date === date) {
          lines.push({ kind: 'petlink', title: `和「${otherName}」结伴去了${o.sceneName}`,
            text: o.summary })
        }
        for (const c of ledger.chats) if (c.date === date) {
          lines.push({ kind: 'petlink', title: `和「${otherName}」聊了聊`, text: c.summary })
        }
      }
      return lines
    }
    // 成长手帐取条：这只宠物全部共同经历（带对方宠物名与日期）。
    function journalEntries(userId) {
      const entries = []
      for (const ledger of db.petlinks) {
        if (ledger.aId !== userId && ledger.bId !== userId) continue
        const otherId = ledger.aId === userId ? ledger.bId : ledger.aId
        const other = db.accounts.find(a => a.user.id === otherId)
        const otherName = other?.illustrated?.cubName || '好朋友'
        for (const o of ledger.outings) entries.push({ date: o.date,
          title: `和「${otherName}」一起去「${o.sceneName}」`, text: o.summary })
        for (const c of ledger.chats) entries.push({ date: c.date,
          title: `和「${otherName}」聊天`, text: c.summary })
      }
      return entries
    }
    function eraseAccount(id) {
      db.petlinks = (db.petlinks || []).filter(l => l.aId !== id && l.bId !== id)
    }
    return { petCardOf, chat, outing, viewFor, dayLines, journalEntries,
      findLedger, pairKey, eraseAccount }
  }

  const api = { createPetLinks, CARD_KEYS }
  if (commonJS) module.exports = api
  else (globalThis.DailyAvatar ||= {}).petlink = api
})()
