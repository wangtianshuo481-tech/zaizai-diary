;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const profiles = commonJS ? require('./profiles') : globalThis.DailyAvatar.profiles

const CARE_ACTIONS = [
  { id: 'feed', name: '喂食', mark: '🍯' },
  { id: 'play', name: '陪玩', mark: '🧶' },
  { id: 'pat', name: '摸摸头', mark: '✋' },
  { id: 'talk', name: '说说话', mark: '💬' }
]

function getCareAction(id) {
  const action = CARE_ACTIONS.find(a => a.id === id)
  if (!action) throw new RangeError('未知照料动作')
  return action
}

const CARE_LINES = {
  feed: ['{name}把碗边的最后一粒也舔走了。', '{name}吃一口，点一下头。', '{name}抿了抿嘴，鼻尖还沾着一小滴蜜。'],
  play: ['{name}追着线球绕了个大圈。', '{name}从软垫后面探头，等着再来一局。', '{name}把小球轻轻推了回来。'],
  pat: ['{name}眯起眼睛，往掌心蹭了蹭。', '{name}把脑袋又往上顶了一点。', '{name}打了个长长的小哈欠。'],
  talk: ['{name}竖起耳朵，把话听完，还回了一句。', '{name}歪着头听你说完，轻轻应了一声。', '{name}眼睛亮了一下，像是等这句话等了半天。']
}

// 说话逗它：主人只能从现成话术里选（不做自由输入，照料面不长成聊天框），
// 宠物按它当下的性格回话——表情、小动作、一句宠物口吻的回话，三件一起给。
const TALK_PHRASES = [
  { id: 'hardday', text: '今天辛苦啦' },
  { id: 'guess', text: '猜猜我给你带了什么' },
  { id: 'good', text: '你今天乖不乖' },
  { id: 'back', text: '我回来啦' },
  { id: 'secret', text: '讲个秘密给你听' },
  { id: 'night', text: '晚安，做个好梦' }
]

function getTalkPhrase(id) {
  const phrase = TALK_PHRASES.find(p => p.id === id)
  if (!phrase) throw new RangeError('未知话术')
  return phrase
}

const TALK_REPLIES = {
  '慢热': { expression: '探头探脑', motion: '先竖起耳朵，过了两秒才慢慢挪过来',
    lines: ['……嗯，我在听。耳朵先替我答应了。', '你说话的时候，我把尾巴尖悄悄翘起来了。', '慢是慢了点，但你说的每个字我都收好了。'] },
  '好奇': { expression: '瞪圆眼睛', motion: '歪着头，把每个字都听完',
    lines: ['然后呢然后呢？快往下讲！', '这句话我没听过——再说一遍，就一遍。', '这句话我记小本本上了，排第一页。'] },
  '贪吃': { expression: '眯眯眼笑', motion: '先瞄了一眼你的手心，才抬头接话',
    lines: ['你一开口，我还以为是开饭的暗号。', '话收到了。点心……没有的话，话也行。', '嗯嗯，你说，我边听边把碗推近一点。'] },
  '爱玩': { expression: '开心蹦跳', motion: '原地蹦了两下，抢着接话',
    lines: ['接到啦！接话比赛我可是冠军。', '你说话归说话，别耽误等会儿陪我玩。', '这句话好玩，我能学着说一整天。'] },
  '黏人': { expression: '满足呼噜脸', motion: '蹭过来，贴着你的手背听',
    lines: ['你声音一出来，我就想往你身边挪。', '再多说两句嘛，我呼噜都打起来了。', '你说话的时候，我连梦都做得踏实些。'] },
  '爱搭话': { expression: '星星眼', motion: '话音没落，已经接上了',
    lines: ['这话我接得住！我等的就是你开口。', '咱俩这叫有来有回——再来一句？', '你说上半句，我都想好下半句了。'] }
}

// 回话按性格取整套（表情＋动作＋台词），台词在套内按种子确定性选，同输入同结果。
// 传 rosterId 时台词换成这只自己的词库（profiles.TALK）：性格决定表情和动作，
// 说出口的话是它自己的——同性格的两只也不会撞句。不传时与旧行为逐字一致。
function talkReply(phraseId, personalityWord, petName, seed, rosterId) {
  const phrase = getTalkPhrase(phraseId)
  const set = TALK_REPLIES[personalityWord] || TALK_REPLIES['慢热']
  let lines = set.lines
  if (rosterId) {
    const own = profiles.profileFor(rosterId)
    if (!own.derived && own.talk.length) lines = own.talk
  }
  return { phraseId: phrase.id, phrase: phrase.text, expression: set.expression, motion: set.motion,
    text: namedLine(lines, petName, phrase.id + '|' + seed) }
}

// 陪玩的具体玩法：三选一，轻交互。玩法是乐趣层＋带回物倾向层——
// chase 出门爱讲见闻（story）、catch 容易捡回小物件（object）、
// hide 总在贴身处发现东西（species 专属池）；play 计数与性格构成不分玩法。
const PLAY_VARIANTS = [
  { id: 'chase', name: '追点点', mark: '✨', tendency: 'story', tendencyName: '路上见闻' },
  { id: 'catch', name: '抛接球', mark: '🎾', tendency: 'object', tendencyName: '小物件' },
  { id: 'hide', name: '躲猫猫', mark: '🙈', tendency: 'species', tendencyName: '贴身小物' }
]

function getPlayVariant(id) {
  const variant = PLAY_VARIANTS.find(v => v.id === id)
  if (!variant) throw new RangeError('未知陪玩玩法')
  return variant
}

const PLAY_LINES = {
  chase: ['{name}追着光点绕了个大圈，最后扑了个空，自己先笑场了。', '{name}盯着光点爬上墙，仰着头，尾巴摇成了小旗。', '{name}一个急转弯，把光点堵在了墙角，得意得直哼哼。'],
  catch: ['{name}盯着球升到最高点，一跃而起，稳稳接住。', '{name}没接住！球滚到垫子底下，它趴着够了半天。', '{name}接住之后把球轻轻推回来，意思很明白：再来。'],
  hide: ['{name}掀开第二张软垫——空的；第三张底下，它自己先探出头来。', '{name}躲在帘子后面，尾巴尖露在外面，摇得正欢。', '{name}刚数到三就换了个地方，耳朵先出卖了它。']
}

function playReaction(variantId, petName, seed) {
  const variant = getPlayVariant(variantId)
  return { variantId: variant.id, variantName: variant.name,
    text: namedLine(PLAY_LINES[variant.id], petName, variant.id + '|' + seed) }
}

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}

function namedLine(lines, petName, seed) {
  return lines[hash(String(seed)) % lines.length].replace('{name}', () => petName)
}

function careReaction(actionId, petName, seed) {
  const action = getCareAction(actionId)
  return namedLine(CARE_LINES[action.id], petName, seed)
}

// 内容池（生命阶段裁定 T6 池解耦）：表情／动作／习惯是内容资产，在此
// 明确成池定义——只有内容本身，没有段名、没有门槛，不再由任何「阶段」
// 携带或解锁呈现。池内容逐字保留自退场前的内部池来源（迁移前后快照
// 比对见 docs/shots_exp_lifestage_t6/）。
const CONTENT_POOL = [
  { expression: '探头探脑', action: '闻闻新家', habit: null },
  { expression: '眯眯眼笑', action: '门口迎接', habit: '在门口打个滚迎你' },
  { expression: '星星眼', action: '叼来最喜欢的玩具', habit: '最喜欢小毛线球，爱睡在窗台上' },
  { expression: '满足呼噜脸', action: '叼来小毯子', habit: '你坐下时，它总睡在你的左手边' }
]

// 内部派生进度（不呈现）：累计照料点数／天数算出内容池累计可用到第几格，
// stageIndex 仅供 petAssets 微动作选择等内部派生消费；段名口径已由
// life_stage 新三段接管，本表不带任何段名、不进任何呈现面。
const POOL_PROGRESS = [
  { minPoints: 0, minDays: 0 },
  { minPoints: 3, minDays: 0 },
  { minPoints: 8, minDays: 2 },
  { minPoints: 15, minDays: 4 }
]

function personalityFor(history) {
  const counts = { feed: 0, play: 0, pat: 0, talk: 0 }
  for (const entry of history) counts[getCareAction(entry?.actionId).id]++
  const highest = Math.max(counts.feed, counts.play, counts.pat, counts.talk)
  let word = '慢热'
  if (history.length >= 3 && highest * 2 < history.length) word = '好奇'
  else if (highest) {
    // 并列时按照料按钮的顺序取第一个：喂食 > 陪玩 > 摸摸头 > 说说话。
    word = counts.feed === highest ? '贪吃' : counts.play === highest ? '爱玩'
      : counts.pat === highest ? '黏人' : '爱搭话'
  }
  return { word, counts }
}

function derivePet(history) {
  if (!Array.isArray(history)) throw new TypeError('照料史应为数组')
  const personality = personalityFor(history)
  const dates = new Set()
  for (const { date } of history) {
    const ms = Date.parse(date + 'T00:00:00Z')
    if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) {
      throw new RangeError('日期应为 YYYY-MM-DD')
    }
    dates.add(date)
  }
  const points = history.length
  const days = dates.size
  const unlockedCount = POOL_PROGRESS.filter(s => points >= s.minPoints && days >= s.minDays).length
  const stageIndex = unlockedCount - 1
  const unlocked = CONTENT_POOL.slice(0, unlockedCount)
  return { points, days, stageIndex, stage: { ...unlocked[stageIndex] }, personality,
    expressions: unlocked.map(s => s.expression), actions: unlocked.map(s => s.action),
    habits: unlocked.map(s => s.habit).filter(Boolean) }
}

const BRING_ITEMS = [
  { id: 'puddle', kind: 'story', name: '水洼里的云', text: '我绕着水洼走了三圈，没踩到一朵云。最后一朵是被风吹走的。' },
  { id: 'cap', kind: 'object', name: '橡果小帽', text: '我在橡树底下捡到这顶帽子，刚好能扣住一粒豆子。' },
  { id: 'echo', kind: 'story', name: '桥洞回声', text: '我在桥洞里打了个喷嚏。桥的另一头也打了一个！' },
  { id: 'glass', kind: 'object', name: '薄荷色海玻璃', text: '退潮时，我从两枚贝壳中间扒出了这块圆润的海玻璃。' },
  { id: 'boat', kind: 'story', name: '树叶渡船', text: '我把一片叶子推下水，一只蚂蚁搭船去了对岸。' },
  { id: 'ribbon', kind: 'object', name: '格子缎带', text: '面包店打烊前，店长给我剪了一小段包饼干的缎带。' },
  { id: 'shadow', kind: 'story', name: '影子赛跑', text: '出门的时候，影子一直跑在我前头。拐过街角，我反超啦！' },
  { id: 'fan', kind: 'object', name: '银杏小扇', text: '我在长椅上睡了个午觉，醒来时这把小扇子就搁在鼻尖上。' },
  { id: 'rain', kind: 'story', name: '雨点鼓手', text: '我在屋檐下摆了两只空罐子，雨点敲了一下午的鼓。' },
  { id: 'stone', kind: 'object', name: '月牙石', text: '我在溪边翻了好多颗石子，只有这颗带一道白月牙。' },
  { id: 'train', kind: 'story', name: '晚班小火车', text: '我看见五只蜗牛排着队爬过篱笆。等最后一节车厢过去，月亮都出来了。' },
  { id: 'ticket', kind: 'object', name: '半张花车票', text: '花车绕广场一圈后，我把盖着小花印的票根折好带了回来。' },
  { id: 'lantern', kind: 'story', name: '会飞的路灯', text: '我跟着一盏小灯走到草丛边。它扑扇两下翅膀，飞到树上去了。' },
  { id: 'petal', kind: 'object', name: '桃花书签', text: '我把飘进窗的桃花瓣夹在书里，今天翻到了它。' }
]

// 物种专属带回物：每只至少一批，内容贴它自己的身体构造与生活半径，
// 避免所有宠物带回同一套模板（VOICES 骂声类 4：内容重复、新鲜感耗尽）。
const SPECIES_ITEMS = {
  jiutuan: [
    { id: 'jiutuan_button', kind: 'object', name: '揪边的布纽扣', text: '这颗纽扣圆得跟我的揪一样。我把它别在窝边，睡前看一眼，心里就稳了。' },
    { id: 'jiutuan_ribbon', kind: 'object', name: '一截旧丝带', text: '风把一截丝带吹到我揪上，缠了两圈才摘下来。颜色软软的，送你。' },
    { id: 'jiutuan_petal', kind: 'object', name: '压平的樱花瓣', text: '这片花瓣在我头顶待了一下午，带上了我的温度，现在它有两个人的纪念了。' },
    { id: 'jiutuan_star', kind: 'story', name: '第四十四颗星星', text: '昨晚数星星，第四十四颗最亮，我把它的位置记下来了。今晚带你一起认。' },
    { id: 'jiutuan_shell', kind: 'object', name: '迷你小贝壳', text: '小到只能贴在揪边上当别针。我试了，刚刚好。' },
    { id: 'jiutuan_note', kind: 'story', name: '拱门边的合影位', text: '毕业拱门边有个最好的拍照位置，我替你占下了——用我的揪占的，谁也不许抢。' }
  ],
  spoon_rabbit: [
    { id: 'spoon_dew', kind: 'object', name: '耳尖露珠瓶', text: '我把勺耳竖成小杯子，接了三滴晨露，封在瓶里带回来。' },
    { id: 'spoon_carrot', kind: 'story', name: '半根胡萝卜的去向', text: '我在菜畦边发现半根胡萝卜。不是我吃的——是隔壁田鼠先动的手，我作证。' },
    { id: 'spoon_burrow', kind: 'story', name: '洞口的新邻居', text: '洞口左边搬来一只甲虫。它每天出门前，都要把壳擦得锃亮。' },
    { id: 'spoon_cotton', kind: 'object', name: '蒲公英棉被芯', text: '我攒了一小把蒲公英的绒，够给指甲盖做床被子了。' }
  ],
  koala: [
    { id: 'koala_leaf', kind: 'object', name: '耳后桉树叶', text: '这片叶子圆得刚刚好，我把它夹在耳朵后面转了一圈，决定带回来给你看。' },
    { id: 'koala_button', kind: 'object', name: '树洞里的木纽扣', text: '树洞最里面躺着一颗木纽扣，不知道是谁掉的，我用大鼻子拱了半天才拱出来。' },
    { id: 'koala_honey', kind: 'story', name: '一小口野蜂蜜', text: '蜂窝底下漏了一小滴蜜，我伸舌头接住，甜得两只耳朵一起抖了抖。' },
    { id: 'koala_bark', kind: 'object', name: '心形树皮', text: '这块树皮自己长成了心的形状，我抱着它睡了一觉，上面还有我的耳印。' },
    { id: 'koala_dew', kind: 'story', name: '鼻尖上的晨露', text: '早上醒来，鼻尖上挂着一颗晨露，我顶着它走了好远，走到你面前才舍得让它掉。' },
    { id: 'koala_acorn', kind: 'object', name: '戴帽子的橡果', text: '这颗橡果的帽子戴得特别正，我把它放在肚皮上晒了晒太阳，它好像也挺满意。' }
  ],
  hedgehog: [
    { id: 'hh_mushroom', kind: 'object', name: '背丘上的小蘑菇', text: '雨后路过松树林，一朵小蘑菇不知什么时候落在了我的背丘上。' },
    { id: 'hh_acorn', kind: 'story', name: '橡果排队', text: '我把捡到的橡果按大小排好队，最小的那颗总想插队。' },
    { id: 'hh_leafbed', kind: 'story', name: '落叶床单', text: '我拖回一片最大的梧桐叶，今晚的床单有着落了。' },
    { id: 'hh_dewdrop', kind: 'object', name: '刺尖水晶', text: '清晨的露珠挂在背丘边上，亮晶晶的，我一路小心没让它掉。' }
  ],
  elephant: [
    { id: 'el_spoonleaf', kind: 'object', name: '勺鼻舀的银杏叶', text: '我用鼻尖的勺子舀起一片银杏叶，它在勺子里转了个圈才躺平。' },
    { id: 'el_puddle', kind: 'story', name: '给蚂蚁引水', text: '我用勺鼻一勺一勺，把水洼的水引到蚂蚁的新家门口。' },
    { id: 'el_bell', kind: 'story', name: '风铃草合唱', text: '我路过一片风铃草，用鼻子轻轻碰了碰，它们就唱完了一整首。' },
    { id: 'el_mudprint', kind: 'object', name: '泥地脚印拓片', text: '雨后的泥地留下了我的脚印，我拓了一张回来，像朵四瓣花。' }
  ],
  owl: [
    { id: 'owl_moon', kind: 'object', name: '月冠接住的月光', text: '昨晚月亮升到正中间的时候，我的月冠刚好接住了一小片月光。' },
    { id: 'owl_nightwatch', kind: 'story', name: '夜班交接', text: '我和打更的猫在屋檐上交了班。它说今晚的星星，一颗都没少。' },
    { id: 'owl_feather', kind: 'object', name: '备用小羽毛', text: '我换羽的时候留下一根最软的，垫在窝里，睡起来不硌。' },
    { id: 'owl_dawn', kind: 'story', name: '第一班晨光', text: '天亮前我守了最后一班，看太阳把云边染成橘子色才下班。' }
  ],
  otter: [
    { id: 'ot_stoneheart', kind: 'object', name: '心形腮托石', text: '我在河底摸到一块心形的石头，托在腮边刚刚好，就它了。' },
    { id: 'ot_slide', kind: 'story', name: '泥坡滑梯', text: '下过雨的泥坡滑得不行，我滑了七趟，最后一趟把晚霞都滑下来了。' },
    { id: 'ot_clam', kind: 'story', name: '河蚌的哈欠', text: '我敲了敲河蚌的壳，它张开嘴打了个大哈欠，又慢慢合上了。' },
    { id: 'ot_driftwood', kind: 'object', name: '顺流木片', text: '这块木片从上游漂下来，上面有被水磨圆的小洞，像句没说完的话。' }
  ],
  cat: [
    { id: 'cat_tuftbell', kind: 'object', name: '呆毛勾住的铃铛线', text: '我路过栅栏时，呆毛勾住了一小段挂铃铛的线，我站着等风把它解开才走。' },
    { id: 'cat_tailfish', kind: 'story', name: '尾巴尖钓鱼记', text: '我把白尾巴尖垂进水洼，鱼没来，倒是引来一只想跟它握手的蝌蚪。' },
    { id: 'cat_sunnybox', kind: 'story', name: '纸箱里的日光浴', text: '我钻进一只空纸箱晒太阳，箱子比床还合身，睡过头了。' },
    { id: 'cat_yarnmap', kind: 'object', name: '毛线团路线图', text: '我追毛线球绕了房间三圈，线在地上画出一张只有我能看懂的地图。' }
  ],
  dog: [
    { id: 'dog_earleaf', kind: 'object', name: '垂耳兜住的叶子', text: '一片叶子正好落在我的垂耳里，我就一路兜着它回来了，没舍得甩掉。' },
    { id: 'dog_browwish', kind: 'story', name: '眉点的心愿', text: '门口等你的时候，我把两个眉点都皱起来许愿：今天也要第一个听见你的脚步。' },
    { id: 'dog_doordash', kind: 'story', name: '门口三秒冲刺', text: '听见钥匙响，我从窝里冲到门口只用了三秒，耳朵在后面追了我一路。' },
    { id: 'dog_bonebox', kind: 'object', name: '埋骨头的小土包', text: '我把最喜欢的骨头埋在老地方，还踩了两下土——位置只告诉你一个人。' }
  ],
  hamster: [
    { id: 'hm_seedsort', kind: 'story', name: '腮兜盘点日', text: '我把腮兜里的存货全倒出来数了一遍：瓜子三颗，燕麦两粒，一颗留着过冬的大的。' },
    { id: 'hm_cheekbed', kind: 'object', name: '腮兜掉出的棉絮', text: '我从腮兜里掏出一小团棉絮，今晚的窝又能厚一点了。' },
    { id: 'hm_wheelrecord', kind: 'story', name: '跑轮新纪录', text: '我今晚在跑轮上跑出了新纪录，腮兜里的瓜子一颗都没掉，不服不行。' },
    { id: 'hm_cornhusk', kind: 'object', name: '玉米皮小毯', text: '我把玉米皮拖回窝边，它晒干了脆脆的，垫着睡有太阳的味道。' }
  ],
  parrot: [
    { id: 'pt_fanfeather', kind: 'object', name: '冠羽换下的小羽', text: '我开扇的时候掉了一根小冠羽，颜色最亮的那根，留给你做书签。' },
    { id: 'pt_echo', kind: 'story', name: '学会的那句话', text: '我今天学会了隔壁窗台那句「吃饭啦」，练了一下午，就等你回来喊给你听。' },
    { id: 'pt_bell', kind: 'story', name: '铃铛合唱', text: '我用喙拨了拨窗边的铃铛，它响一声，我跟一句，合唱了一整个黄昏。' },
    { id: 'pt_millet', kind: 'object', name: '小米穗的尾巴', text: '我把小米穗吃剩最后一截，穗尾巴像我的冠羽，留着比了比谁更翘。' }
  ],
}

// 性格专属带回物：照料方式长出的性格不同，带回的东西也该不同。
const TRAIT_ITEMS = {
  '贪吃': [
    { id: 'trait_snackmap', kind: 'object', name: '点心地图', text: '我把闻到过点心香的地方都记下来了，画成一张只有我看得懂的地图。' },
    { id: 'trait_lastbite', kind: 'story', name: '最后一口的决定', text: '最后一口点心，我在「现在吃」和「留着等会儿吃」之间，选了等会儿——等了三秒。' }
  ],
  '爱玩': [
    { id: 'trait_kite', kind: 'story', name: '追风筝的影子', text: '我追着风筝的影子跑了两条街，最后它落在一棵树上冲我摆尾巴。' },
    { id: 'trait_marble', kind: 'object', name: '冠军弹珠', text: '我在墙角赢下一颗有花纹的弹珠——对手是一只很认真的麻雀。' }
  ],
  '黏人': [
    { id: 'trait_waiting', kind: 'story', name: '门口的那阵风', text: '我今天在门口等了好一会儿，风替你先到，吹乱了我头顶的毛。' },
    { id: 'trait_scarf', kind: 'object', name: '小围巾', text: '我把落叶串成一条小围巾，留着天冷的时候分你一半。' }
  ],
  '好奇': [
    { id: 'trait_keyhole', kind: 'story', name: '栅栏那边的世界', text: '我从栅栏缝里看了好久，那边有一整片我没去过的草地，记在小本本上了。' },
    { id: 'trait_bottle', kind: 'object', name: '漂流瓶回信', text: '我在瓶子里找到半句话，剩下半句被水洇开了，我猜了一路。' }
  ],
  '慢热': [
    { id: 'trait_corner', kind: 'story', name: '墙角的下午', text: '我在一个没人注意的墙角待了一下午，看云把影子慢慢推过墙头。' },
    { id: 'trait_warmstone', kind: 'object', name: '晒透的圆石', text: '这块石头在太阳底下晒了一整天，我抱回来的时候它还是暖的。' }
  ],
  '爱搭话': [
    { id: 'trait_parrotnews', kind: 'story', name: '隔壁的口信', text: '隔壁窗台的鹦鹉托我带句话给你——它说的是什么，我学了三遍才学像。' },
    { id: 'trait_halfline', kind: 'object', name: '半句话纸条', text: '我捡到一张写了半句话的纸条，下半句被风吹走了，我猜了一路。' }
  ]
}

const ALL_BRING_ITEMS = [...BRING_ITEMS,
  ...Object.values(SPECIES_ITEMS).flat(), ...Object.values(TRAIT_ITEMS).flat()]

// 按物种与性格组装候选池：通用池打底，专属池贴身。人格（先天型）的专属
// 带回物由调用方从 petPersona 查好传入（personaItems）——差异第一轴是人格，
// 池的合成顺序写死：通用 → 物种 → 后天性格 → 先天人格，后入者不挤掉先入者。
function bringPoolFor({ speciesId, personality, personaItems } = {}) {
  const seen = new Set(), pool = []
  const push = item => { if (item && !seen.has(item.id)) { seen.add(item.id); pool.push(item) } }
  for (const item of BRING_ITEMS) push(item)
  for (const item of SPECIES_ITEMS[speciesId] || []) push(item)
  for (const item of TRAIT_ITEMS[personality] || []) push(item)
  for (const item of personaItems || []) push(item)
  return pool
}

// 选取规则：近 7 天已带回过的不再重复（recentIds 由账本按日期窗给出）；
// 候选被过滤空时才回落全池，保证每天必有带回物。
// prefer 是最近一次陪玩玩法留下的倾向（story/object/species）：只在候选内
// 优先同类，偏好组为空时回落原候选——不传 prefer 时与旧行为逐字一致。
function pickBringBack(petKey, date, { speciesId, personality, recentIds = [], prefer, personaItems, personaKind } = {}) {
  const pool = bringPoolFor({ speciesId, personality, personaItems })
  const recent = new Set(recentIds)
  const fresh = pool.filter(item => !recent.has(item.id))
  let candidates = fresh.length ? fresh : pool
  // 倾向优先级写死：陪玩玩法（prefer，当天的事）> 先天型倾向（personaKind，
  // 一辈子的偏好）。personaKind 只在 prefer 缺席时生效，不覆盖玩法。
  if (!prefer && personaKind) prefer = personaKind
  if (prefer) {
    const speciesItems = SPECIES_ITEMS[speciesId] || []
    const preferred = candidates.filter(item => prefer === 'species'
      ? speciesItems.some(s => s.id === item.id) : item.kind === prefer)
    if (preferred.length) candidates = preferred
  }
  const item = candidates[hash(petKey + '|' + date) % candidates.length]
  return { ...item, date }
}

function bringBackFor(petKey, date, options) {
  if (options) return pickBringBack(petKey, date, options)
  const item = BRING_ITEMS[hash(petKey + '|' + date) % BRING_ITEMS.length]
  return { ...item, date }
}

const INTERACT_KINDS = [{ id: 'tease', name: '逗一逗' }, { id: 'feed', name: '帮喂一次' }]
const REACTION_LINES = {
  tease: ['{name}原地转了个圈，歪头停住了。', '{name}躲到帘子后面，露出半张脸。', '{name}蹦了两下，一头扎进软垫。'],
  feed: ['{name}抱住小碗，咔嚓咔嚓嚼了起来。', '{name}把点心掰成两半，先吃了大块的。', '{name}吃完抖了抖身上的碎屑。'],
  // 拍一拍：无文字、低压力、可不回。台词只记宠物自己的反应，不替主人表态。
  pat: ['{name}被轻轻拍了一下，抬头看了看，又趴回去。', '{name}晃了晃脑袋，把脸往软垫里埋了埋。', '{name}耳朵动了动，像是说了声「在呢」。']
}

function reactionFor(kind, petName, seed) {
  if (!INTERACT_KINDS.some(k => k.id === kind) && kind !== 'pat') throw new RangeError('未知宠物互动')
  return namedLine(REACTION_LINES[kind], petName, seed)
}

// 求陪伴的回应动作：朋友只能用动作回应，不写长文，压力低、回执明确。
const COMPANION_ACTIONS = [
  { id: 'sit', name: '陪坐一会儿', line: '{name}在旁边安安静静坐下了，陪了好一会儿。' },
  { id: 'hug', name: '抱一抱', line: '{name}张开前肢，认真抱了一下。' },
  { id: 'joke', name: '讲个笑话', line: '{name}讲了个冷笑话，自己先笑出了声。' },
  { id: 'music', name: '一起听首歌', line: '{name}把耳机分了一只过来，歌放得很轻。' },
  { id: 'snack', name: '分你一半点心', line: '{name}把点心掰成两半，大的一半推了过来。' }
]

function getCompanionAction(id) {
  const action = COMPANION_ACTIONS.find(a => a.id === id)
  if (!action) throw new RangeError('未知陪伴动作')
  return action
}

function companionLine(actionId, petName, seed) {
  return namedLine([getCompanionAction(actionId).line], petName, seed)
}

const api = { CARE_ACTIONS, getCareAction, CARE_LINES, careReaction,
  TALK_PHRASES, getTalkPhrase, TALK_REPLIES, talkReply,
  PLAY_VARIANTS, getPlayVariant, PLAY_LINES, playReaction,
  CONTENT_POOL, personalityFor, derivePet,
  BRING_ITEMS, SPECIES_ITEMS, TRAIT_ITEMS, ALL_BRING_ITEMS, bringPoolFor, pickBringBack, bringBackFor,
  INTERACT_KINDS, REACTION_LINES, reactionFor,
  COMPANION_ACTIONS, getCompanionAction, companionLine }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).pet = api
})()
