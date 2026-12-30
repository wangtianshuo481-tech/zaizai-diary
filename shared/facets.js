;(function () {
  // 多面谱正本（2026-12-29 Wang 纠正后定版，覆盖气质锚旧口径）：
  // 一只宠物不是只有一面——「招牌面」是它平时的样子（卖萌搞怪的就卖萌
  // 搞怪、安静的就安静，那是它本来的样子，不许改、不许装）；「反差面」是
  // 它在特定场景／情绪／互动下才露出来的另一面（闹腾的也有安静陪人的
  // 时候，文静的也有撒欢的时候）。两面都是它自己：口吻的底子（人格＋
  // 个体口头禅）不随面变，变的只是这一面说什么、做什么。
  // 依靠感来自「多面而真实＋长期一致」——面数可以多，每一面长期稳定、
  // 可预期；不来自把常态统一改成沉稳（装出来的稳，用户不喜欢）。
  //
  // 数据口径：每只写死 signature（招牌面）与 contrast（反差面）两面，
  // 每面带 triggers（什么场景 sceneId／什么活动 kind／什么时段 hours
  // [起,止)／主人什么情绪 mood／什么互动 interaction 下出现）。既有内容
  // （人格四面、个体差异面、表情语义集）已覆盖的面在审计里标注出处；
  // 缺的面在本模块补 lines（talk 回话/互聊池、events 自主生活池），
  // 消费方（autolife/petlink/chat/lively 舞台）按 facetFor 选面取材。
  // stage 是灵动舞台参数：招牌面恒为 NEUTRAL（它本来的样子，引擎不
  // 加工）；只有反差面里「安静向」的那一面带 QUIET 参数，且只在该面
  // 被触发时生效——常态永远不是沉稳，是它自己。

  const NEUTRAL = { lidBase: 0, breathScale: 1, headTilt: 0, mouthCalm: 1 }
  const QUIET = { lidBase: 0.10, breathScale: 0.85, headTilt: 0, mouthCalm: 0.72 }

  const FACETS = {
    cat: {
      signature: { name: '嘴硬卖萌', desc: '先哼一声再把事办了，傲娇是它的日常面',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '软乎黏人', desc: '主人低落或夜深时不哼了，直接靠过来贴着',
        triggers: { moods: ['down', 'tender'], hours: [21, 7], scenes: ['library_corner', 'th_winterroom'] },
        stage: QUIET,
        lines: {
          talk: ['……今天不哼你了。你靠过来一点，我把尾巴借你搭着。',
            '我把下巴搁你手上了。就这样待一会儿，什么都不用说。',
            '你今天的声音小小的。我听见了——我一直在旁边，没走。'],
          events: ['{name}今晚没去巡逻毛线团，一直趴在门边，陪屋里的灯一起亮着。',
            '{name}把最软的那块垫子拖到窗边，蜷成一团，安安静静守了半夜。'] } }
    },
    dog: {
      signature: { name: '热情冲门', desc: '想什么全写在眉点上，快乐是它的日常面',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '安静守候', desc: '主人累了或难过时不闹了，趴在脚边陪着，耳朵也不甩了',
        triggers: { moods: ['down', 'tender'], hours: [21, 7], kinds: ['nap', 'idle'] },
        stage: QUIET,
        lines: {
          talk: ['我不闹了。你把脚伸过来，我趴这儿陪你，趴到你睡着。',
            '今天我不汇报了。就守着你——我的眉点说了，它今天也不笑了，先陪你。',
            '你累了就靠着我。我毛厚，靠着暖和，还不吵。'],
          events: ['{name}今晚没练冲刺，叼着玩具趴在门口，听屋里的动静听了半宿。',
            '{name}把最喜欢的玩具推到窝边，自己趴在旁边，安安静静守着。'] } }
    },
    spoon_rabbit: {
      signature: { name: '安静聆听', desc: '慢半拍、话不多，勺耳先竖起来听你说',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '活泼好奇', desc: '到了草地和野餐布上会蹦会追，勺耳竖成小杯子接风里的绒',
        triggers: { scenes: ['rainbow_meadow', 'th_picnic', 'rice_field'], kinds: ['roam', 'play'], moods: ['high'] },
        lines: {
          talk: ['今天草地的风特别好！我追了蒲公英，追到了！……呼，呼，你听我说完。',
            '我蹦了好高！比昨天高一点点——勺耳都飞起来了，你看见了吗？',
            '野餐布上有块胡萝卜蛋糕，我绕了三圈才吃到，开心得跺脚。'],
          events: ['{name}在彩虹草地上连蹦了十几下，勺耳竖成小杯子，接了满耳朵的风。',
            '{name}追着蒲公英跑过大半片草地，跑赢了风一次，回来时鼻尖都在笑。'] } }
    },
    koala: {
      signature: { name: '沉稳黏人', desc: '慢吞吞、话不多，每句都往人心里去——这是它天生的样子，不是装的',
        triggers: { interactions: ['talk', 'greet', 'chat'] } },
      contrast: { name: '孩子气好奇', desc: '闻到新东西时大鼻子先动，圆耳朵一起抖，玩心藏不住',
        triggers: { kinds: ['discover', 'roam'], scenes: ['park_gate', 'th_picnic'], moods: ['high'] },
        lines: {
          talk: ['等等，我先闻闻——这个味道没闻过！你等我闻完，闻完我告诉你是什么。',
            '我今天发现了一个新东西，圆耳朵都抖起来了，你摸摸，还在抖。',
            '慢是慢了点，但好玩的事我一件都不想错过。带我一个嘛。'],
          events: ['{name}把新捡的叶子闻了又闻，圆耳朵一起抖，宝贝得睡觉都夹在耳朵后面。',
            '{name}在公园追着一阵没闻过的香味慢慢挪，挪到花坛边，心满意足。'] } }
    },
    hedgehog: {
      signature: { name: '嘴硬独立', desc: '嘴上说我自己来，背丘竖着，是它的日常面',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '软乎撒娇', desc: '被摸头、主人低落或暖屋里，背丘全软下来，主动把脑袋拱进手心',
        triggers: { moods: ['down', 'tender'], scenes: ['th_winterroom', 'th_maple'], interactions: ['care'] },
        stage: QUIET,
        lines: {
          talk: ['……你摸摸我的头吧。就一下。……再一下也行，我不说你。',
            '我把背丘全放软了，你看见了吧。这待遇，只有你有。',
            '今天不想自己来了。你陪我待一会儿，我把落叶床单分你一半。'],
          events: ['{name}今晚把背丘全软下来，拱着一片枫叶睡了，睡前还蹭了蹭窝边。',
            '{name}在暖屋里摊成软软一团，谁路过都不竖刺，只把鼻子露在外面。'] } }
    },
    elephant: {
      signature: { name: '温柔慢悠', desc: '什么都想先舀一口，慢慢来不着急',
        triggers: { interactions: ['talk', 'greet', 'chat'] } },
      contrast: { name: '顽皮玩水', desc: '到了水边孩子气全出来，勺鼻甩水花，自己先笑出声',
        triggers: { scenes: ['beach_sunset', 'th_island', 'rice_field'], kinds: ['play', 'roam'], moods: ['high'] },
        lines: {
          talk: ['我今天玩水啦！勺鼻甩了好多水花，蚂蚁都坐船跑了，哈哈。',
            '你猜我把晚霞舀起来没有？舀了一勺，全洒自己头上了，凉快！',
            '下次带你去水边，我给你表演勺鼻喷泉——就喷一小口，不浪费。'],
          events: ['{name}在海边用勺鼻甩了半天水花，甩到晚霞都碎成金片片。',
            '{name}给蚂蚁引水引着引着自己玩起来了，勺子一扬，笑出了声。'] } }
    },
    owl: {
      signature: { name: '夜班大姐头', desc: '夜里句句在点上，全场它调度——夜里才是它主场',
        triggers: { hours: [18, 6], interactions: ['talk', 'chat'] } },
      contrast: { name: '白天呆萌', desc: '白天打盹、脑袋歪成九十度、迷迷糊糊，是它不设防的那一面',
        triggers: { hours: [9, 17], kinds: ['nap', 'idle'] },
        stage: { lidBase: 0.12, breathScale: 0.85, headTilt: 0, mouthCalm: 1 },
        lines: {
          talk: ['……嗯？你叫我？白天我的脑子要转慢一点……你刚才说什么来着？',
            '别看我现在迷糊，晚上的事我都记着。就是白天……眼皮它有自己的想法。',
            '我歪着头不是在思考，是在打盹。……好吧，被你发现了。'],
          events: ['{name}白天在枝头打盹，脑袋一点一点，月冠跟着晃，差点把自己晃醒。',
            '{name}眯着眼晒了半天太阳，羽毛暖烘烘的，今晚值班肯定精神。'] } }
    },
    otter: {
      signature: { name: '热闹爱玩', desc: '滑泥坡、敲河蚌，开心就托着腮笑',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '托腮沉思', desc: '安静下来抱着石头想事情，是个小收藏家的沉思面',
        triggers: { scenes: ['library_corner', 'beach_sunset'], kinds: ['idle', 'tidy'], hours: [17, 22], moods: ['tender'] },
        stage: QUIET,
        lines: {
          talk: ['我抱着石头想了好久，想通了一件小事：今天这样，也挺好的。',
            '你先别说话，陪我托会儿腮。有些事，想着想着就自己顺了。',
            '这块石头我盘了一整周。它不说话，但我觉得它都懂。'],
          events: ['{name}抱着心形石在黄昏里托腮坐了好久，看河水把晚霞揉碎又拼好。',
            '{name}把这周的石头挨个擦了一遍，摆回原位，一寸没变，心里踏实。'] } }
    },
    hamster: {
      signature: { name: '认真囤积', desc: '什么都想先藏进腮帮，盘点存货最认真',
        triggers: { interactions: ['talk', 'greet', 'chat'] } },
      contrast: { name: '撒欢放纵', desc: '跑轮狂奔、瓜子吃到腮兜鼓出来，兴奋起来谁也拦不住',
        triggers: { kinds: ['play'], scenes: ['th_birthday'], hours: [17, 23], moods: ['high'] },
        lines: {
          talk: ['我今晚跑轮跑出新纪录了！腮兜里的瓜子一颗没掉——掉了两颗，但我又捡回来了！',
            '今天不盘点了！今天的瓜子，现在就吃！过冬的事明天再说！',
            '我高兴得腮兜都兜不住了，你摸摸，鼓的！全是快乐！'],
          events: ['{name}今晚在跑轮上撒了欢，跑得腮兜里的瓜子直响，像揣了串小铃铛。',
            '{name}把留给派对的大瓜子提前吃了，吃完又藏了一颗新的，假装无事发生。'] } }
    },
    parrot: {
      signature: { name: '闹腾学舌', desc: '你说过的话它都记得，还要学给你听，抬杠是打招呼',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '安静深情', desc: '夜里和主人低落时不学舌了，一字一句说自己的真心话',
        triggers: { moods: ['down', 'tender'], hours: [21, 7] },
        stage: QUIET,
        lines: {
          talk: ['这句不是学的，是我自己想说的：你回来，我就安心了。',
            '我记了你好多句话。但最想让你听的，是我这句——今天也要好好的。',
            '嘘，今晚不学舌了。我陪你坐会儿，铃铛都不让它响。'],
          events: ['{name}今晚没练句子，站在枝头安安静静看月亮，冠羽收得整整齐齐。',
            '{name}把白天学的话都收进心里，睡前只留了一句，是说给主人的晚安。'] } }
    },
    juanjuan: {
      signature: { name: '热心张罗', desc: '软乎乎的急性子，谁的事都想接住，高兴全写在头顶卷上',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '安静做梦', desc: '独处和星空下安安静静，像一朵会走路的云，话都放轻了',
        triggers: { scenes: ['starry_night', 'snow_town'], kinds: ['nap', 'idle'], hours: [21, 7], moods: ['tender'] },
        stage: QUIET,
        lines: {
          talk: ['我刚才做了个梦，梦见自己变成一朵云，飘得可慢了……你别笑，我说真的。',
            '今晚我不张罗了。就陪你坐着，头顶的卷都不弹了，安安静静的。',
            '我把今天的事都放下了。这一会儿，只想跟你一起发发呆。'],
          events: ['{name}在星空下慢慢走，头顶的卷也不弹了，像一朵散步的云。',
            '{name}野餐布角上睡了个长长的午觉，醒来时脸上印了朵小花。'] } }
    },
    doudou: {
      signature: { name: '安静观察', desc: '安安静静、小声说话，但记得住每件小事',
        triggers: { interactions: ['talk', 'greet', 'chat'] } },
      contrast: { name: '好奇探险', desc: '发现新地方时眼睛发亮、话变多，芝麻点都显得更密了',
        triggers: { kinds: ['discover', 'roam'], scenes: ['cafe_window', 'library_corner'], moods: ['high'] },
        lines: {
          talk: ['我今天发现了一个地方！我带你去——就咱俩，我连路线都记好了！',
            '那本立体书里的小房子，我研究了一上午。我觉得……我能搬进去住。',
            '我今天的话是不是变多了？发现新东西的时候，我忍不住。'],
          events: ['{name}翻遍了溪边的石子，抱着一颗带白月牙的跑回来，眼睛亮得像星星。',
            '{name}在图书馆角发现了一本新摊开的图画书，盯着看了半天，忘了午睡。'] } }
    },
    mitata: {
      signature: { name: '塌着省电', desc: '大半天塌成一摊蜜，慢吞吞甜丝丝——省电是它的常态',
        triggers: { interactions: ['talk', 'greet', 'chat'], kinds: ['nap', 'idle'] } },
      contrast: { name: '满电上台', desc: '热闹和掌声一来满格上台，蜜滴都跟着亮——双型写死的另一面',
        triggers: { scenes: ['stage_spotlight', 'th_birthday', 'th_fireworks'], moods: ['high'], interactions: ['link'] },
        lines: {
          talk: ['灯一亮我就满格了！刚才还塌着呢——你看我现在，蜜滴都在发光！',
            '掌声呢掌声呢？我都站好了！今天的节目，保证比昨天精彩！',
            '省电模式关了啊。热闹这种东西，我可是专业的。'],
          events: ['{name}听见舞台那边的动静，一骨碌爬起来，蜜滴亮闪闪地跑去看热闹。',
            '{name}在烟花底下转了三个圈，塌了一天的劲儿全使出来了。'] } }
    },
    tuanjiu: {
      signature: { name: '好奇宝宝', desc: '奶声奶气，问题比答案多，见闻先预告一遍目录',
        triggers: { interactions: ['talk', 'greet', 'chat'] } },
      contrast: { name: '小站长', desc: '带队和结伴时一板一眼按表操课，规矩是它立的，局也是它布的',
        triggers: { interactions: ['link'], scenes: ['park_gate', 'stage_spotlight'], kinds: ['roam'] },
        lines: {
          talk: ['今天我带队，队形我排好了：你走中间，我打头，谁也不许掉队。',
            '出门之前先对表。第一站看花，第二站吃点心，第三站——保密，到时候你就知道了。',
            '我看着咋咋呼呼的，其实每一步都有数。不信你回头看，一步没乱。'],
          events: ['{name}给蜗牛车队排了新时刻表，第五节车厢破天荒准点了一次，它记了功。',
            '{name}带大家把院子巡了一圈，队形整齐，回来还挨个点名，一个不少。'] } }
    },
    mianmian: {
      signature: { name: '轻声害羞', desc: '轻声细语像怕吵醒谁，害羞时云朵边轻轻缩一缩',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '热闹张罗', desc: '请客和热闹场合端着点心张罗全场，是它的小蛋糕面',
        triggers: { scenes: ['th_birthday', 'th_winterroom'], kinds: ['snack'], moods: ['high'] },
        lines: {
          talk: ['今天有好吃的！我都摆好了，你坐这儿——这块最大的，留给你的。',
            '我嗓门是不是变大了？张罗的时候就这样，你别笑我，我忙着呢。',
            '都尝过了吗？没尝的来我这儿领——今天的点心，我管够。'],
          events: ['{name}端着小点心在暖屋里转了一圈，给每位客人都添了一块，自己最后才吃。',
            '{name}为生日派对忙活了一下午，云朵边都沾上了糖霜，甜甜的。'] } }
    },
    wenwen: {
      signature: { name: '安静泡着', desc: '不慌不忙泡着晒着，泰然是它天生的样子',
        triggers: { interactions: ['talk', 'greet', 'chat'], kinds: ['nap', 'idle'] } },
      contrast: { name: '逗笑鬼脸', desc: '谁难过它第一个凑过去，先陪着，再冷不丁做个鬼脸把人逗笑',
        triggers: { moods: ['down'], interactions: ['chat', 'link'], scenes: ['beach_sunset', 'th_island'] },
        lines: {
          talk: ['你先别皱眉。看我——我把脸泡皱了，像不像你？……笑了就好。',
            '我新学了个鬼脸，只演一遍：铛铛！……库存还有，下次难过再给你演。',
            '烦恼泡软了我帮你捞。捞之前，先听我讲个笑话，我攒了一天了。'],
          events: ['{name}发现邻居不开心，慢悠悠凑过去表演了吐泡泡，把对方逗得直乐。',
            '{name}在海岛边给闷闷不乐的小螃蟹做了三个鬼脸，第四个把它逗笑了。'] } }
    },
    pengpeng: {
      signature: { name: '热闹搞怪', desc: '快乐会传染，一激动满头蓬松炸得更开',
        triggers: { interactions: ['talk', 'greet', 'chat'], hours: [7, 21] } },
      contrast: { name: '安静守候', desc: '夜里和守摊、送别时安安静静陪着，蓬松都不炸了',
        triggers: { hours: [21, 7], moods: ['down', 'tender'], kinds: ['idle', 'nap'] },
        stage: QUIET,
        lines: {
          talk: ['我今晚不蹦了。就挨着你坐，蓬松借你靠，软和着呢。',
            '白天笑得太多，晚上嗓子要歇一歇。你说话，我听着，一句不落。',
            '我把快乐先存起来。等你需要的时候，我再全炸给你看。'],
          events: ['{name}今晚替气球摊守了会儿摊，不蹦不闹，看晚班火车的灯慢慢开远。',
            '{name}安安静静趴在门口，蓬松收得服服帖帖，陪月亮升起来。'] } }
    },
    jiutuan: {
      signature: { name: '软乎认真', desc: '什么事都想先捏一捏再说，软乎乎的认真',
        triggers: { interactions: ['talk', 'greet', 'chat'] } },
      contrast: { name: '撒欢弹揪', desc: '高兴和玩起来时揪弹个不停，原地蹦，认真劲儿全飞了',
        triggers: { kinds: ['play'], moods: ['high'], interactions: ['care'], scenes: ['sakura', 'rainbow_meadow'] },
        lines: {
          talk: ['我的揪弹起来了！它比我诚实——我高兴，它就藏不住！',
            '今天不捏揪了，今天蹦！蹦着说话比较带劲，你也蹦一个嘛。',
            '我把开心都装在揪底下了，一弹，全撒出来了，你接着点。'],
          events: ['{name}在樱花树下蹦了半天，头顶的揪弹个不停，花瓣落满头也没停下。',
            '{name}高兴得原地转了三圈，揪甩成了小风车，自己先笑场了。'] } }
    }
  }

  const ROSTER = Object.keys(FACETS)

  function hourIn(hour, range) {
    if (hour == null || !range) return false
    const [a, b] = range
    return a <= b ? (hour >= a && hour < b) : (hour >= a || hour < b)
  }
  function matches(triggers, ctx) {
    if (!triggers || !ctx) return false
    if (ctx.sceneId && triggers.scenes && triggers.scenes.includes(ctx.sceneId)) return true
    if (ctx.kind && triggers.kinds && triggers.kinds.includes(ctx.kind)) return true
    if (ctx.mood && triggers.moods && triggers.moods.includes(ctx.mood)) return true
    if (ctx.interaction && triggers.interactions && triggers.interactions.includes(ctx.interaction)) return true
    if (ctx.hour != null && triggers.hours && hourIn(ctx.hour, triggers.hours)) return true
    return false
  }
  // 当前是哪一面：命中反差面任一触发维度 → contrast，否则招牌面。
  // 确定性纯函数：同 id 同 ctx 恒同结果（测试与审计共用口径）。
  function facetFor(rosterId, ctx = {}) {
    const entry = FACETS[rosterId]
    if (!entry) return 'signature'
    return matches(entry.contrast.triggers, ctx) ? 'contrast' : 'signature'
  }
  function spectrumFor(rosterId) { return FACETS[rosterId] || null }
  // 舞台参数：招牌面恒 NEUTRAL（本来的样子）；反差面用它自己写死的
  // stage（安静向才有值），没有就同样 NEUTRAL——热闹向反差面靠内容与
  // 表情成立，不靠引擎压参数。
  function stageFor(rosterId, facet) {
    const entry = FACETS[rosterId]
    if (!entry || facet !== 'contrast') return { ...NEUTRAL }
    return { ...NEUTRAL, ...(entry.contrast.stage || {}) }
  }
  function facetLines(rosterId, facet, channel) {
    const entry = FACETS[rosterId]
    if (!entry) return []
    const f = facet === 'contrast' ? entry.contrast : entry.signature
    return (f.lines && f.lines[channel]) || []
  }
  function hash(text) {
    let value = 5381
    for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
    return value
  }
  function facetLine(rosterId, facet, channel, seed) {
    const lines = facetLines(rosterId, facet, channel)
    return lines.length ? lines[hash(String(seed)) % lines.length] : null
  }

  const api = { FACETS, ROSTER, NEUTRAL, QUIET, facetFor, spectrumFor, stageFor, facetLines, facetLine, matches }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).facets = api
})()
