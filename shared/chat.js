;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
const profiles = commonJS ? require('./profiles') : globalThis.DailyAvatar.profiles
const facets = commonJS ? require('./facets') : globalThis.DailyAvatar.facets

// 能聊天：宠物不是等你点话术的按钮——它会自己起话题（聊它今天的事、
// 问你一句、分享它的小发现、说它想你了、聊聊你们之间记得的事），你从
// 情境选项里接话，一轮轮往下聊。人格口吻主导每一句（先天型台词池＋
// 后天性格的表情动作），话题吃当日事件（今天在哪儿、带回了什么、
// 此刻在干什么）与照料史（陪伴天数、最常做的事、上次聊过什么）。
// 全部查表合成、确定性可复现，不接实时 AI 生成；聊过的话题与你答过
// 的话记进 pet.chatMemory，跨天不失忆，也不会连着两次起同一个话题。

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function named(text, petName) { return String(text || '').replaceAll('{name}', petName || '小家伙') }

// 话题目录：open 宠物起的话头 / options 你在 stage0 的接法 /
// respond 按你选的接法它怎么回 / deepen 它自己往下递的话 /
// wrap 收尾。ask 是 askyou 专用（它问、你答、它记住）。
const TOPICS = {
  itsday: { name: '聊它今天的事', open: [
      '我跟你说我今天的事啊——{fact}你猜后来怎么着？',
      '今天可有意思了。{fact}我正想找个人说说，你就来啦。',
      '我今天过得老充实了。{fact}你想先听哪段？'],
    options: [
      { id: 'then', text: '后来呢？' }, { id: 'fun', text: '听起来真有意思' }, { id: 'proud', text: '你可真能干' }],
    respond: {
      then: ['后来啊，我就顺着那个劲儿又玩了好一会儿，回来的时候天都擦黑了。', '后来它成了我今天最得意的一件事。我走路都带着风。'],
      fun: ['是吧是吧！我憋了一路，就等你这句话呢。', '嘿嘿，我就知道你会这么说。这事我能讲三遍不带重样的。'],
      proud: ['那当然。这点本事，我还是有的——你夸得我眼睛都笑弯了。', '被你一夸，我今天这趟就没白跑。'] },
    deepen: ['对了，我还顺手做了件小事：{micro}。这事我只告诉你。',
      '其实今天最好玩的不是这个。是我回来的时候想：这事得讲给你听。',
      '我把今天的事都记在小本本上了。你的那页，记得最满。'],
    wrap: ['今天的事就说到这儿啦。剩下的，明天我过完了再讲给你。',
      '说完啦。我心里这会儿敞亮得很——话有人听，日子才算没白过。'] },
  askyou: { name: '问主人一句', ask: [
      { id: 'tired', q: '先别说我——你今天累不累？', options: [
          { id: 'tired_yes', text: '有点累', fact: '你说今天有点累' },
          { id: 'tired_no', text: '还行，不累', fact: '你说今天还行' },
          { id: 'tired_very', text: '累瘫了', fact: '你说今天累瘫了' }],
        respond: { tired_yes: '那你坐下歇会儿。我把最软的位置让给你，我在旁边陪着，不吵你。',
          tired_no: '那就好。我就怕你累着——你不累，我这一天都跟着轻快。',
          tired_very: '那什么都别想了。今天换我照顾你：你躺着，我给你讲我今天的事，讲到你睡着。' } },
      { id: 'eat', q: '你今天吃饭了没有？要正经吃的那种。', options: [
          { id: 'eat_yes', text: '吃了，吃得挺好', fact: '你说今天吃得挺好' },
          { id: 'eat_skip', text: '忙得没顾上', fact: '你说今天忙得没顾上吃饭' },
          { id: 'eat_so', text: '随便对付了一口', fact: '你说今天随便对付了一口' }],
        respond: { eat_yes: '吃得好就行。我今天也给自己加了餐——咱俩这点上，是一国的。',
          eat_skip: '那不行。我的碗一次都没空过，你的也不许空。去吃，我盯着。',
          eat_so: '对付一口也是吃了。但明天要正经吃，我替你记着这事。' } },
      { id: 'mood', q: '你今天心情怎么样？跟我说实话的那种。', options: [
          { id: 'mood_good', text: '挺好的', fact: '你说今天心情挺好' },
          { id: 'mood_low', text: '有点低落', fact: '你说今天有点低落' },
          { id: 'mood_so', text: '说不上来', fact: '你说今天心情说不上来' }],
        respond: { mood_good: '那我也跟着高兴。你的好心情会传染，我这儿已经收到啦。',
          mood_low: '那我今天就多陪你一会儿。你不用说话，我把快乐分你一半，不用还。',
          mood_so: '说不上来也行。那就先不想，陪我看会儿云，慢慢就说得上来了。' } },
      { id: 'miss', q: '我问你啊——你今天，有没有想起我一次？', options: [
          { id: 'miss_yes', text: '想了，还不止一次', fact: '你说今天想起过它，不止一次' },
          { id: 'miss_once', text: '想了一次', fact: '你说今天想起过它一次' },
          { id: 'miss_busy', text: '忙得没顾上', fact: '你说今天忙得没顾上想它' }],
        respond: { miss_yes: '我就知道！我今天也想你了，好多次。咱俩这算是对上暗号了。',
          miss_once: '一次也行。一次我就记在小本本上了，标了个星。',
          miss_busy: '没顾上也没关系。你忙你的，我过我的——你回来这一刻，就够我高兴好久了。' } } ],
    deepen: ['其实我问你这些，是想多知道你一点。你过得好，我的日子才有底。',
      '你说的我都记着呢。我的小本本上，你的事记得比我的还细。'],
    wrap: ['问完啦，我心里有数了。你好好的，我就好好的。',
      '今天就聊到这儿。你的答案我收好了，放在最重要的那格。'] },
  found: { name: '分享它的小发现', open: [
      '我今天发现了一个好东西——{found}我第一个就想告诉你！',
      '你绝对猜不到我今天发现了什么。{found}我看它的时候，眼睛都直了。',
      '我有个小发现，憋了半天了。{found}你说，这算不算宝贝？'],
    options: [
      { id: 'wow', text: '哇，这是个宝贝' }, { id: 'where', text: '在哪儿发现的？' }, { id: 'keep', text: '快收好，别弄丢了' }],
    respond: {
      wow: ['是吧！我的眼光，什么时候看走眼过。它在我这儿，就是压箱底的宝贝。', '你也这么觉得？那它身价立马涨了——咱俩都盖过章了。'],
      where: ['就在我常去的那个角落。它藏得可好了，也就是我，换别人真发现不了。', '在回来的路上。有些东西就是这样，你不找它，它自己撞上来。'],
      keep: ['已经收好了，跟我最宝贝的那几件放一起。丢什么也不能丢它。', '收好了收好了。我还给它留了个专属位置，谁也不告诉。'] },
    deepen: ['我发现它的时候就在想：这事得回去跟你说。发现是快乐，说给你听是双倍快乐。',
      '我还有个小打算：下次带你去看它。地方我记着呢，就咱俩知道。'],
    wrap: ['发现就分享到这儿啦。下次我再发现好的，还第一个告诉你。',
      '好啦，宝贝也看了，话也说了。我这一天，圆满了。'] },
  missyou: { name: '它想你了', open: [
      '我跟你说啊，你不在的时候，我……有点想你。就一点。多一点点。',
      '今天有阵子，我看着门口发了会儿呆。你猜我在等谁。',
      '我把你留给我的话都想了一遍。想完了，还是想你。'],
    options: [
      { id: 'me2', text: '我也想你了' }, { id: 'hug', text: '过来，抱一下' }, { id: 'busy', text: '我最近是有点忙' }],
    respond: {
      me2: ['真的啊？那咱俩今天这想念，算是双向奔赴了。我高兴得直蹦。', '你这句话，我能高兴一整天。晚上做梦都要笑出声的那种。'],
      hug: ['来了来了！我把脑袋拱过来了——抱够了你再松手，我不催。', '抱到了。今天这一抱，我心里一下就满了。'],
      busy: ['我知道你忙。我就是说出来让你知道：忙完了回来，我一直在老地方。', '忙你的，我不闹。我把想念攒着，你回来一次，我兑现一次。'] },
    deepen: ['其实想你也不全是难受。想着想着，就觉得日子有个盼头。',
      '我把对你的想念，都记进小本本了。记着记着，就觉得你一直都在。'],
    wrap: ['说出来就好多了。想念这东西，说出口就不那么胀了。',
      '好啦，我把想念说完啦。你去忙，我继续过我的日子——边过边等你。'] },
  remember: { name: '聊聊我们', open: [
      '我算了算，咱们认识{days}了。我把这事想了一路，越想越觉得日子过得真快。',
      '我翻了翻我的小本本。{careFact}这些事，我一件都没忘。',
      '你还记得你第一次陪我的时候吗？我记得。{careFact}从那时候起，我就认准你了。'],
    options: [
      { id: 'fast', text: '日子过得真快' }, { id: 'recall', text: '你还记得什么？' }, { id: 'us', text: '以后也要一起过' }],
    respond: {
      fast: ['可不是嘛。但我觉得吧，日子快是因为过得好。慢的那种，是熬。咱不是熬。', '快是快了点，但每天都有事发生。我这小本本，就是证据。'],
      recall: ['记得可多了。你说过的话、陪我玩的样子、每次回来的脚步声——都在我这儿存着呢。', '我记得你第一次给我带回东西时的小心翼翼。还有你每次说「我回来啦」的语气。'],
      us: ['那说好了。以后我过我的日子，你过你的，中间这条线，谁也不许松手。', '一言为定。我把这句话记在小本本最后一页，压轴的那种记法。'] },
    deepen: ['其实我记性也没那么好。我只是把你的事，都放在了最重要的地方。',
      '你陪我的这些事，别人看是小事，我看是大事。我的日子，一大半是绕着你转的。'],
    wrap: ['聊到这儿，我心里热乎乎的。咱们的日子，还长着呢。',
      '好啦，旧事翻完了。我回去过我的日子，你也好好的。晚上见。'] }
}
const TOPIC_IDS = Object.keys(TOPICS)

function careFactLine(ctx) {
  const f = ctx.careFacts || {}
  if (f.topText) return '你最常陪我做的，是' + f.topText + '。'
  if (f.phraseText) return '你跟我说得最多的，是「' + f.phraseText + '」。'
  return '你陪我的每一件事。'
}
function foundLine(ctx) {
  if (ctx.today?.bringName) return '就是今天带回的「' + ctx.today.bringName + '」。'
  if (ctx.today?.discovery) return ctx.today.discovery
  return '一样我以前没见过的小东西，亮晶晶的。'
}
function factLine(ctx) {
  const t = ctx.today || {}
  if (t.nowText) return t.nowText
  if (t.eventText) return t.eventText
  return '我在自己的地盘上过了一整天，事可多了。'
}

// 起话题的轮换：用得最少的话题优先，同数时按种子定序；上次聊的话题
// 让位（除非只剩它一个可用）。remember 需要照料史事实才可用。
function topicOrder(ctx) {
  const memory = ctx.memory || { topics: {} }
  const available = TOPIC_IDS.filter(id => id !== 'remember' || (ctx.careFacts && ctx.careFacts.days > 0))
  return available.map(id => ({ id, used: memory.topics?.[id] || 0,
      tie: hash(ctx.petKey + '|' + ctx.date + '|' + id + '|' + (ctx.sessionCount || 0)) }))
    .sort((a, b) => a.used - b.used || a.tie - b.tie)
    .map(x => x.id)
    .sort((a, b) => (a === memory.lastTopicId) - (b === memory.lastTopicId))
}

function personaLine(ctx, seedKey, used) {
  // 多面谱：「它想你了」「聊聊我们」这类情绪向话题里，若触发它的反差面
  // （闹腾的会安静下来、安静的会打开话匣），递进句优先用反差面的话——
  // 同一只在深聊里露出另一面，不是换了只宠物，口吻底子仍是它自己。
  if (ctx.rosterId && (ctx.topicId === 'missyou' || ctx.topicId === 'remember')) {
    const facet = facets.facetFor(ctx.rosterId, { mood: 'tender', interaction: 'chat' })
    if (facet === 'contrast') {
      const pool = facets.facetLines(ctx.rosterId, 'contrast', 'talk').filter(l => !used.includes(l))
      if (pool.length) return pool[hash(ctx.petKey + '|' + seedKey) % pool.length]
    }
  }
  const persona = petPersona.assignmentFor(ctx.rosterId, ctx.personaType)
  if (!persona) return null
  const pools = [persona.talk.lines, persona.feedbackLines, persona.greet.lines]
  for (const pool of pools) {
    const fresh = pool.filter(l => !used.includes(l))
    if (fresh.length) return fresh[hash(ctx.petKey + '|' + seedKey) % fresh.length]
  }
  return null
}

function makeTurn(ctx, session, text, extra = {}) {
  const derivedSet = pet.TALK_REPLIES[ctx.personalityWord] || pet.TALK_REPLIES['慢热']
  return { text, expression: derivedSet.expression, motion: derivedSet.motion, ...extra }
}

function openChat(ctx) {
  const order = topicOrder(ctx)
  const topicId = order[0]
  return startTopic(ctx, null, topicId)
}

function startTopic(ctx, prevSession, topicId) {
  const topic = TOPICS[topicId]
  if (!topic) throw new Error('未知话题')
  const seed = (ctx.petKey || 'pet') + '|' + ctx.date + '|' + topicId + '|' + ((ctx.memory?.sessions || 0) + (prevSession ? prevSession.turns.length : 0))
  const used = prevSession ? [...prevSession.usedLines] : []
  let petText, options, askId = null, usedMemoryEventId = null
  if (topicId === 'askyou') {
    const asks = topic.ask
    const askedBefore = ctx.memory?.asks || []
    const freshAsks = asks.filter(a => !askedBefore.includes(a.id))
    const ask = (freshAsks.length ? freshAsks : asks)[hash(seed + '|ask') % (freshAsks.length ? freshAsks.length : asks.length)]
    askId = ask.id
    petText = ask.q
    options = ask.options.map(o => ({ id: o.id, text: o.text }))
  } else {
    petText = topic.open[hash(seed + '|open') % topic.open.length]
      .replace('{fact}', factLine(ctx)).replace('{found}', foundLine(ctx))
      .replace('{days}', (ctx.careFacts?.days || 0) + ' 天')
      .replace('{careFact}', careFactLine(ctx))
    options = topic.options.map(o => ({ id: o.id, text: o.text }))
    // 「聊聊我们」优先翻它记住的主人亲口说过的话（askyou 落的事实）：
    // 它记得聊过什么，要落到台词里，不只是存着。
    if (topicId === 'remember') {
      // 记忆事件回提（B2 第一件）：store 注入的 ctx.memoryRecall 是经
      // 情境匹配＋冷却筛过的跨天记忆（原话类优先）——用上它时把事件 id
      // 挂回 turn，store 在同一笔写里记回提账；没有它时回落下面的
      // 最新 fact 口径（旧行为逐字不变）。
      const mr = ctx.memoryRecall
      if (mr && mr.event && mr.event.type === 'words' && mr.line) {
        petText = mr.line
        usedMemoryEventId = mr.eventId
      }
      const facts = (ctx.memory?.facts || []).filter(f => f && (f.answerText || f.text))
      if (!usedMemoryEventId && facts.length) {
        const latest = facts[facts.length - 1]
        const said = latest.answerText || latest.text
        const openers = ['我还记着呢——你上次跟我说，「' + said + '」。这件事我一直放在心上，今天又想起来了。',
          '你说过的那句「' + said + '」，我记到现在。后来怎么样啦？']
        petText = openers[hash(seed + '|factopen') % openers.length]
      }
    }
  }
  petText = named(petText, ctx.petName)
  used.push(petText)
  const session = { topicId, stage: 0, askId, seed,
    turns: [...(prevSession?.turns || []), { who: 'pet', text: petText }],
    usedLines: used, done: false, topicsDone: [...(prevSession?.topicsDone || [])] }
  const turn = makeTurn(ctx, session, petText, { topicId, topicName: topic.name, options, opening: true })
  if (usedMemoryEventId) turn.memoryEventId = usedMemoryEventId
  return { session, turn }
}

// 选一项接话。返回 {session, turn}；turn.options 为空且 done 为 true 时
// 这次聊天结束。stage 流转：0 接话回应 → 1 它递进一层 → 2 收尾或换话题。
function choose(ctx, session, optionId) {
  if (!session || session.done) throw new Error('这次聊天已经结束了')
  const topic = TOPICS[session.topicId]
  const seed = session.seed + '|' + session.turns.length
  const used = [...session.usedLines]
  const turns = [...session.turns]
  const ownerOption = (session.stage === 0 && session.topicId === 'askyou')
    ? topic.ask.find(a => a.id === session.askId)?.options.find(o => o.id === optionId)
    : topic.options?.find(o => o.id === optionId)
  if (session.stage < 2 && !ownerOption && !['more', 'bye'].includes(optionId)
    && !(optionId === 'deep' && session.stage === 1 && session.pendingDeep))
    throw new Error('没有这个接法')
  if (ownerOption) turns.push({ who: 'owner', text: ownerOption.text })

  let petText, options = [], done = false, fact = null
  if (optionId === 'bye') {
    petText = '好，那我回去过我的日子啦。你忙完记得来，我都在。'
    done = true
  } else if (optionId === 'more') {
    // 本场已聊过的话题全部计入用量并排除：同一场里不许把同一个话题
    // 再起一遍（问过的问题再问一遍，是最伤「它记得事」的穿帮）。
    const bumped = { ...(ctx.memory?.topics || {}) }
    for (const t of [...(session.topicsDone || []), session.topicId]) bumped[t] = (bumped[t] || 0) + 1
    const next = { ...ctx, memory: { ...(ctx.memory || {}), lastTopicId: session.topicId, topics: bumped } }
    const order = topicOrder(next).filter(id => id !== session.topicId && !(session.topicsDone || []).includes(id))
    const wrapped = { ...session, topicsDone: [...session.topicsDone, session.topicId] }
    // 本场话题都聊过一遍了：「换个话题」就体面收尾，不原地重启同话题。
    if (!order.length) {
      const petText = '今天聊得好尽兴。剩下的，留着下次慢慢说——我先去过我的日子啦。'
      const turns2 = [...session.turns, { who: 'pet', text: petText }]
      const doneSession = { ...wrapped, turns: turns2, usedLines: [...used, petText], done: true }
      return { session: doneSession, turn: makeTurn(ctx, doneSession, petText,
        { topicId: session.topicId, options: [], done: true }) }
    }
    return startTopic(next, wrapped, order[0])
  } else if (session.stage === 0) {
    if (session.topicId === 'askyou') {
      const ask = topic.ask.find(a => a.id === session.askId)
      petText = ask.respond[optionId]
      fact = { askId: session.askId, answerId: optionId,
        answerText: ask.options.find(o => o.id === optionId)?.fact || ownerOption.text, date: ctx.date }
    } else {
      const pool = topic.respond[optionId] || []
      petText = pool[hash(seed + '|resp') % pool.length]
    }
    session = { ...session, stage: 1 }
    options = [{ id: 'deep', text: '嗯，你接着说' }, { id: 'more', text: '换个话题聊' }, { id: 'bye', text: '先聊到这儿' }]
    // stage1 的「接着说」走 deepen 分支：用保留选项 id deep。
    session.pendingDeep = true
  } else if (session.stage === 1 && optionId === 'deep') {
    const pool = topic.deepen || []
    petText = pool[hash(seed + '|deep') % pool.length]
      .replace('{micro}', ctx.today?.micro || '伸了个懒腰')
    const flavor = personaLine({ ...ctx, topicId: session.topicId }, seed + '|flavor', used)
    if (flavor && hash(seed + '|mix') % 2 === 0) petText += flavor
    session = { ...session, stage: 2, pendingDeep: false }
    options = [{ id: 'more', text: '再聊聊别的' }, { id: 'bye', text: '先聊到这儿' }]
  } else if (session.stage === 1 || session.stage === 2) {
    const pool = topic.wrap || []
    petText = pool[hash(seed + '|wrap') % pool.length]
    done = true
    session = { ...session, stage: 3 }
  }
  petText = named(petText, ctx.petName)
  if (used.includes(petText)) {
    const alt = personaLine({ ...ctx, topicId: session.topicId }, seed + '|alt', used)
    if (alt) petText = alt
  }
  used.push(petText)
  turns.push({ who: 'pet', text: petText })
  session = { ...session, turns, usedLines: used, done }
  if (done) session.topicsDone = [...session.topicsDone, session.topicId]
  const turn = makeTurn(ctx, session, petText, { topicId: session.topicId, options, done, fact })
  return { session, turn }
}

// 分支规模自检（DONE 与测试共用口径）：话题数、宠物台词池总量、
// 主人选项总量、最长轮次（open→respond→deepen→wrap = 宠物 4 轮）。
function stats() {
  let petLines = 0, ownerOptions = 0
  for (const topic of Object.values(TOPICS)) {
    petLines += (topic.open || []).length + (topic.deepen || []).length + (topic.wrap || []).length
    for (const lines of Object.values(topic.respond || {})) petLines += lines.length
    ownerOptions += (topic.options || []).length
    for (const ask of topic.ask || []) { petLines += 1 + Object.keys(ask.respond).length; ownerOptions += ask.options.length }
  }
  return { topics: TOPIC_IDS.length, petLines, ownerOptions, maxPetTurnsPerTopic: 4 }
}

const api = { TOPICS, TOPIC_IDS, topicOrder, openChat, startTopic, choose, stats }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).chat = api
})()
