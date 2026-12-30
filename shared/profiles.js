;(function () {
  // 逐只差异面正本（多养差异化波）：每只宠物写死六个差异面——
  // 偏好场景集 / 日常事件池 / 带回物倾向 / 回话口吻 / 小动作池 / 迎接方式。
  // 养几只之所以有区别，不靠随机数，靠这张表：一只的日子从它的表里长出来。
  // 名册 20 只 = 物种 10（可领养）+ 定稿设计 7 + 新 3 只（并行波接入）。
  // 新 3 只未落码前，profileFor 对未知 id 走确定性回落（derived:true，按 id 哈希
  // 从模板池取面，互不相同）；并行波把新只的 id 与手写条目补进 PROFILES 即覆盖。
  const SCENE_NAMES = {
    sakura: '樱花树下', beach_sunset: '海边黄昏', starry_night: '星空夜幕',
    rainbow_meadow: '彩虹草地', snow_town: '雪夜小镇', cafe_window: '咖啡馆窗边',
    library_corner: '图书馆角', park_gate: '游乐园门口', rice_field: '稻田乡间',
    stage_spotlight: '舞台聚光灯', th_picnic: '春日野餐·花海', th_island: '夏日海岛',
    th_maple: '秋日枫林', th_winterroom: '冬日暖屋', th_birthday: '生日派对',
    th_fireworks: '跨年烟花', th_graduation: '毕业纪念', th_mooncamp: '月夜露营·星河'
  }
  const SCENE_IDS = Object.keys(SCENE_NAMES)

  const PROFILES = {
    // —— 揪团（原创家族第 1 只样板：16 只非动物原创生物与 16 型人格一一对应的人格主线；样板阶段人格领养时自选、与长相解耦，见 petPersona 载体口径）——
    jiutuan: { name: '揪团', scenes: ['sakura', 'starry_night', 'th_graduation'],
      bringBias: 'object', favoriteBring: ['jiutuan_button', 'jiutuan_ribbon'],
      voice: { tone: '软乎乎的认真，什么事都想先捏一捏再说', quirk: '高兴时头顶的揪会自己弹一弹' },
      greet: ['{name}老远就把揪竖得直直的迎你，跑近了先让你捏一下揪，才算打过招呼。',
        '{name}把今天攒的话都装在揪底下，你一回来，揪都高兴得弹了弹。'],
      micro: ['揪揪弹一弹', '把脸埋进爪子里揉一揉', '原地轻轻蹦一下'],
      events: ['{name}在樱花树下把落到头顶的花瓣顶了半天，走到哪儿带到哪儿，像戴了顶小帽子。',
        '{name}在星空下数星星，数到第四十四颗时，把第四十四颗许给了你。',
        '{name}在毕业纪念的拱门边看大孩子们拍照，自己也挺了挺揪，站得笔直。',
        '{name}把散步路上捡到的小东西在窝边摆成一圈，挨个介绍给月亮听。'] },
    // —— 物种 10 只（可领养，带回物池见 pet.js SPECIES_ITEMS）——
    cat: { name: '呆毛尖尾猫', scenes: ['cafe_window', 'library_corner', 'rainbow_meadow'],
      bringBias: 'object', favoriteBring: ['cat_yarnmap', 'fan'],
      voice: { tone: '嘴硬心软，先哼一声再把事办了', quirk: '高兴了尾巴尖会轻轻抖两下' },
      greet: ['{name}假装刚从窗台上醒来，呆毛还翘着——其实早就在等你了。',
        '{name}先瞥你一眼，再慢慢把下巴搁到爪子上：回来啦。'],
      micro: ['呆毛抖一抖', '尾巴尖卷成小问号', '拿爪子拨一拨毛线球'],
      events: ['{name}在咖啡馆窗边占了老位置，看街上的人来人往，呆毛被风吹得一晃一晃。',
        '{name}钻进图书馆角的旧沙发缝里睡了个午觉，醒来时尾巴尖压出一道印。',
        '{name}追着一片落叶跑了半条巷子，最后决定放它走——是它跑得太快。',
        '{name}把毛线球推到门边又推回来，像在给自己排一条巡逻路线。'] },
    dog: { name: '垂耳眉点狗', scenes: ['park_gate', 'rice_field', 'sakura'],
      bringBias: 'story', favoriteBring: ['dog_doordash', 'shadow'],
      voice: { tone: '热乎直接，想什么全写在眉点上', quirk: '高兴了耳朵甩得像两面小旗' },
      greet: ['听见动静，{name}三秒冲到门口，垂耳在后面追了一路。',
        '{name}叼着最喜欢的玩具在门口转圈，眉点都笑弯了：你可回来了。'],
      micro: ['垂耳甩一甩', '原地转个圈', '把玩具往你脚边推一推'],
      events: ['{name}在游乐园门口看了一上午旋转木马，替每个下来的人高兴了一遍。',
        '{name}沿着稻田边跑了个来回，耳朵兜满了风，回来时一身青草香。',
        '{name}在樱花树下接花瓣，接住三片，第四片落在鼻子上，引得它打了个喷嚏。',
        '{name}帮邻居奶奶把滚远的毛线团叼了回来，尾巴摇了一路。'] },
    spoon_rabbit: { name: '折耳兔', scenes: ['rainbow_meadow', 'rice_field', 'th_picnic'],
      bringBias: 'species', favoriteBring: ['spoon_dew', 'spoon_cotton'],
      voice: { tone: '慢半拍，话不多，但每句都认真', quirk: '听人说话时勺耳会先竖成小杯子' },
      greet: ['{name}的勺耳先竖起来听了听，确认是你，才一蹦一蹦地迎过来。',
        '{name}从草丛里探出头，勺耳上还沾着一滴没干的露。'],
      micro: ['勺耳竖成小杯子', '后腿轻轻跺一下', '鼻尖快速嗅一嗅'],
      events: ['{name}在彩虹草地躺了半天，数云朵数到睡着，醒来时草叶在脸上压出小印。',
        '{name}沿着稻田埂慢慢走，把每一株探头的苗都看了一遍，像在点名。',
        '{name}在野餐布角上分到一小块胡萝卜蛋糕，吃得耳朵都垂下来了。',
        '{name}把蒲公英的绒攒了一小把，说要给指甲盖做床被子——已经攒够了。'] },
    koala: { name: '圆耳大鼻考拉', scenes: ['park_gate', 'th_picnic', 'library_corner'],
      bringBias: 'object', favoriteBring: ['koala_leaf', 'koala_button'],
      voice: { tone: '慢吞吞，话不多，但每句都往人心里去', quirk: '开心时两只圆耳朵会一起抖一抖' },
      greet: ['{name}从树杈上慢慢挪下来，张开手在原地等你：抱一下再走。',
        '{name}把大脑袋往你肩膀上一靠，圆耳朵蹭了蹭：等你半天了。'],
      micro: ['圆耳抖一抖', '抱着肚皮打个盹', '大鼻子先动一动，闻闻你今天去了哪儿'],
      events: ['{name}在公园的长椅上睡了个午觉，醒来时耳朵上落了一片银杏叶，它没舍得抖掉。',
        '{name}在野餐布边分到一小块蜂蜜蛋糕，捧着闻了半天才舍得吃第一口。',
        '{name}在图书角最里排书架下找到一个安静角落，靠着睡了个回笼觉，梦里全是树。',
        '{name}把一片最圆的桉树叶夹在耳朵后面，说这是今天的纪念，睡觉也不摘。'] },
    hedgehog: { name: '圆丘背刺猬', scenes: ['th_maple', 'library_corner', 'th_winterroom'],
      bringBias: 'species', favoriteBring: ['hh_mushroom', 'hh_leafbed'],
      voice: { tone: '嘴上说我自己来，被摸一下就软', quirk: '放松时背丘会慢慢软下来' },
      greet: ['{name}先在门口探了探头，确认安全，才把背丘放松下来迎你。',
        '{name}背着一片枫叶回来，假装是顺路——其实绕了远路去接你。'],
      micro: ['背丘软下来', '小鼻子拱一拱落叶', '缩成小圆团又展开'],
      events: ['{name}在枫林里挑了半天，选出今年最红的一片叶子，拖回来铺床。',
        '{name}在图书馆角找到一本摊开的图画书，趴在书页边睡着了，背丘一起一伏。',
        '{name}把橡果按大小排好队，最小的那颗总想插队，它按了三次队形。',
        '{name}雨后路过松树林，一朵小蘑菇落在背丘上，它顶着走了半里路才发现。'] },
    elephant: { name: '短勺鼻小象', scenes: ['rice_field', 'beach_sunset', 'th_picnic'],
      bringBias: 'story', favoriteBring: ['el_puddle', 'el_spoonleaf'],
      voice: { tone: '什么都想先舀一口，慢慢来不着急', quirk: '高兴时勺鼻会舀起一小捧风' },
      greet: ['{name}迈着小步迎过来，勺鼻先舀了一捧晚风送你：路上辛苦啦。',
        '{name}听见你回来，勺鼻卷着一片银杏叶，站在门口等了好一会儿。'],
      micro: ['勺鼻舀一舀', '大耳朵扇一扇', '小步跺一跺'],
      events: ['{name}在稻田边用勺鼻一勺一勺给蚂蚁引水，引到它们的新家门口才走。',
        '{name}在海边看黄昏，用勺鼻舀起一小片晚霞——当然没舀住，但它很满意。',
        '{name}野餐时负责分果汁，勺鼻一勺一勺量，谁的那份都不许少。',
        '{name}路过风铃草，用鼻子轻轻碰了碰，听它们唱完了一整首才走。'] },
    owl: { name: '眉月羽冠猫头鹰', scenes: ['starry_night', 'library_corner', 'th_mooncamp'],
      bringBias: 'story', favoriteBring: ['owl_moon', 'owl_nightwatch'],
      voice: { tone: '白天话少，夜里句句都在点上', quirk: '说到要紧处月冠会晃一晃' },
      greet: ['{name}从枝头滑下来，月冠在夜色里晃了晃：今晚的星星一颗都没少。',
        '{name}睁开一只眼又睁开另一只，把最好的枝头位置让给你坐。'],
      micro: ['月冠晃一晃', '脑袋歪成九十度', '羽冠轻轻开合'],
      events: ['{name}守了大半夜的星空，把最亮的那颗星的位置记下来，说要讲给你听。',
        '{name}和打更的猫在屋檐上交了班，对方说今晚平安，它才放心回窝。',
        '{name}在月夜露营地外围慢慢踱步，替睡着的人们听着林子里的动静。',
        '{name}天亮前守完最后一班，看太阳把云边染成橘子色，才慢慢闭上眼。'] },
    otter: { name: '抱石腮托水獭', scenes: ['beach_sunset', 'th_island', 'rainbow_meadow'],
      bringBias: 'object', favoriteBring: ['ot_stoneheart', 'ot_driftwood'],
      voice: { tone: '心爱的小石头不离手，开心就托着腮', quirk: '想事情时抱着石头托腮' },
      greet: ['{name}抱着心形石从水里冒头，托着腮看你：今天回来得比昨天早。',
        '{name}把石头在腮边蹭了蹭，才舍得放下来迎你，尾巴在水里摆个不停。'],
      micro: ['托腮想一想', '抱着石头打个滚', '尾巴拍一拍水面'],
      events: ['{name}在河底摸了半天石头，淘汰了七块，才把今天的幸运石抱回来。',
        '{name}下过雨的泥坡滑得不行，它滑了七趟，最后一趟把晚霞都滑下来了。',
        '{name}敲了敲河蚌的壳，对方张开嘴打了个大哈欠，它在旁边笑出声。',
        '{name}顺流捡了块有小洞的木片，对着洞看天，说那是河写给它的字。'] },
    hamster: { name: '满兜颊仓鼠', scenes: ['th_winterroom', 'cafe_window', 'th_birthday'],
      bringBias: 'object', favoriteBring: ['hm_seedsort', 'hm_cornhusk'],
      voice: { tone: '什么都想先藏进腮帮，安全感是囤出来的', quirk: '说话前先把腮兜里的东西咽下去' },
      greet: ['{name}从窝里探出头，腮兜鼓鼓的，先把瓜子咽下去才跟你打招呼。',
        '{name}抱着一颗大瓜子在门口等你，说这颗是特意留给你的——想了三秒，又抱回去了。'],
      micro: ['腮兜鼓一鼓', '两只小爪搓一搓', '把瓜子塞进腮兜又掏出来'],
      events: ['{name}把腮兜里的存货全倒出来盘点了一遍：瓜子三颗，燕麦两粒，一颗大的留着过冬。',
        '{name}在冬日暖屋的窗台上晒太阳，腮兜里的瓜子都晒得暖烘烘。',
        '{name}今晚在跑轮上跑出了新纪录，腮兜里的瓜子一颗没掉，它自己很得意。',
        '{name}给生日派对留了一颗最大的瓜子，藏在窝的最里层，谁也不告诉。'] },
    parrot: { name: '扇冠羽鹦鹉', scenes: ['stage_spotlight', 'park_gate', 'sakura'],
      bringBias: 'story', favoriteBring: ['pt_echo', 'pt_bell'],
      voice: { tone: '你说过的话它都记得，还会学给你听', quirk: '得意时冠羽会唰地开成扇' },
      greet: ['{name}冠羽唰地开成扇，用刚学会的话迎你：「吃饭啦——」哦不对，是「回来啦」。',
        '{name}站在枝头先清清嗓子，把你的脚步声学了一遍，才肯下来。'],
      micro: ['冠羽开开扇', '脑袋一点一点打拍子', '学一声听来的铃铛响'],
      events: ['{name}在舞台边看了一下午彩排，把谢幕词背得滚瓜烂熟，就等没人时自己演一遍。',
        '{name}学会了隔壁窗台那句「吃饭啦」，练了一下午，嗓子都练哑了一点点。',
        '{name}用喙拨窗边的铃铛，它响一声，它跟一句，合唱了一整个黄昏。',
        '{name}在樱花树下学小朋友唱歌，跑调跑到第三句，自己先笑场了。'] },
    // —— 定稿设计 7 只（设计层角色，同一张差异表管）——
    juanjuan: { name: '卷卷', scenes: ['sakura', 'th_picnic', 'rainbow_meadow'],
      bringBias: 'story', favoriteBring: ['petal', 'boat'],
      voice: { tone: '软乎乎的急性子，高兴全写在头顶那撮卷上', quirk: '情绪一动头顶卷就弹一弹' },
      greet: ['{name}头顶的卷先弹了两下，才看清是你——它比眼睛先认出你。',
        '{name}一路小跑过来，头顶卷被风吹成一个小问号。'],
      micro: ['头顶卷弹一弹', '原地小跳两下', '把脸往掌心埋一埋'],
      events: ['{name}在樱花树下转了好多圈，想看看头顶的卷和花瓣哪个更卷，没比出结果。',
        '{name}野餐时守着布角睡着了，梦见自己变成一朵会走路的云。',
        '{name}在草地上追自己的影子，追到太阳下山，影子先回了家。',
        '{name}把飘进窗的桃花瓣夹进小本本，说这是春天给它的回信。'] },
    doudou: { name: '豆豆', scenes: ['cafe_window', 'th_winterroom', 'library_corner'],
      bringBias: 'object', favoriteBring: ['stone', 'cap'],
      voice: { tone: '安安静静，小声说话，但记得住每件小事', quirk: '背上的芝麻点紧张时会显得更密' },
      greet: ['{name}从垫子后面探出小半张脸，确认是你，才整个挪出来。',
        '{name}把收藏的小石子往你那边推了推：这颗，今天最圆。'],
      micro: ['探头又缩回去', '把小石子排一排', '耳朵尖动一动'],
      events: ['{name}在咖啡馆窗边看了一上午的雨，把每滴雨的落点都记住了——它自己说的。',
        '{name}在溪边翻了好多颗石子，只有一颗带白月牙，它抱着睡了午觉。',
        '{name}在图书馆角找到一本立体书，盯着弹起来的小房子看了很久。',
        '{name}把冬天的存粮数了三遍，每遍都多出一颗——它也不知道哪来的。'] },
    mitata: { name: '蜜塌塌', scenes: ['th_winterroom', 'cafe_window', 'snow_town'],
      bringBias: 'object', favoriteBring: ['ribbon', 'ticket'],
      voice: { tone: '慢吞吞甜丝丝，塌下来也是一种认真', quirk: '开心时头顶的蜜滴会亮一下' },
      greet: ['{name}慢慢挪到门口，头顶的蜜滴先探出来：回来啦，慢慢的。',
        '{name}把自己摊在门垫上迎你——这是它最隆重的姿势了。'],
      micro: ['蜜滴晃一晃', '整个摊平一秒', '长耳朵垂下来又抬起'],
      events: ['{name}在暖屋里烤了一下午，浑身都是太阳和蜂蜜的味道，自己闻了又闻。',
        '{name}去面包店打烊前排队，店长给它剪了一小段包饼干的缎带，它宝贝了一路。',
        '{name}看雪落在小镇的路灯上，一盏一盏，像谁把星星调低了亮度。',
        '{name}把花车票根折好收着，说上面有小花印，是它出过远门的证据。'] },
    tuanjiu: { name: '团啾', scenes: ['stage_spotlight', 'park_gate', 'th_birthday'],
      bringBias: 'story', favoriteBring: ['train', 'lantern'],
      voice: { tone: '奶声奶气的好奇宝宝，问题比答案多', quirk: '兴奋时头顶的小芽会左右摇' },
      greet: ['{name}连蹦带跳地迎出来，头顶小芽摇个不停：你猜我今天看见什么了！',
        '{name}先绕着你飞快转一圈，把今天的见闻预告了一遍目录。'],
      micro: ['小芽摇一摇', '连蹦两下', '歪头杀预备'],
      events: ['{name}在舞台边看灯光师调灯，追着光斑跑了一晚上，累并快乐着。',
        '{name}数了五只蜗牛排队爬篱笆，等最后一节车厢过去，月亮都出来了。',
        '{name}在生日派对上负责吹蜡烛，吹了三次——前两次是练习，它坚持这么说。',
        '{name}跟着一盏会飞的小灯走到草丛边，对方扑扇两下翅膀飞上树，它仰头看了好久。'] },
    mianmian: { name: '棉棉', scenes: ['snow_town', 'th_winterroom', 'starry_night'],
      bringBias: 'object', favoriteBring: ['fan', 'petal'],
      voice: { tone: '轻声细语，像怕吵醒谁', quirk: '害羞时云朵边会轻轻缩一缩' },
      greet: ['{name}从云朵边里探出眼睛，小声说：回来啦，今天外面冷不冷。',
        '{name}把最软的一角让出来给你靠，自己在旁边团成小小一团。'],
      micro: ['云朵边缩一缩', '轻轻打个小哈欠', '把脸埋进绒里'],
      events: ['{name}在雪夜小镇的屋顶边坐了很久，看每家的窗户一盏盏亮起来。',
        '{name}在长椅上睡了个午觉，醒来时鼻尖上搁着一把银杏小扇，它也不知道谁放的。',
        '{name}数星星数到一半睡着了，梦里星星排着队跟它说晚安。',
        '{name}把暖屋的窗擦得干干净净，就为了晚上能多看一颗星星。'] },
    wenwen: { name: '温温', scenes: ['beach_sunset', 'th_island', 'th_mooncamp'],
      bringBias: 'story', favoriteBring: ['glass', 'boat'],
      voice: { tone: '不慌不忙，像被太阳晒透了一样温和', quirk: '满足时会慢慢眯起眼' },
      greet: ['{name}慢慢游上岸，把捂暖的扁石子放在你脚边：回来了，先暖暖手。',
        '{name}在老地方等你，身边留了块晒热的石头，是它给你占的座。'],
      micro: ['慢慢眯起眼', '把石头往你那边推一推', '晒着太阳打个盹'],
      events: ['{name}退潮时从两枚贝壳中间扒出一块薄荷色海玻璃，对着太阳看了好久。',
        '{name}把一片叶子推下水，送一只蚂蚁搭船去对岸，挥手挥到船看不见。',
        '{name}在露营地边守着篝火的余烬，听了一晚上木柴噼啪的悄悄话。',
        '{name}趴在浮冰上漂了半站路，下船时还跟浮冰挥了挥手，约好下次再见。'] },
    pengpeng: { name: '蓬蓬', scenes: ['th_fireworks', 'stage_spotlight', 'park_gate'],
      bringBias: 'story', favoriteBring: ['lantern', 'train'],
      voice: { tone: '热闹担当，笑点低，快乐会传染', quirk: '一激动满头蓬松就炸得更开' },
      greet: ['{name}顶着满头蓬松冲出来，快乐得像刚放完一挂小鞭炮。',
        '{name}先原地蹦了三下才想起要打招呼：回来啦回来啦回来啦！'],
      micro: ['蓬松炸一炸', '原地蹦三下', '笑得直抖'],
      events: ['{name}在烟花底下张大嘴巴，每炸一朵就「哇」一声，嗓子都哇哑了。',
        '{name}在舞台上帮场工递道具，递着递着自己客串了一棵会动的树。',
        '{name}在游乐园门口替气球摊看摊三分钟，差点被一阵风连人带球带走。',
        '{name}追着晚班小火车的灯跑了一条街，跑到终点跟司机说了声辛苦啦。'] },
    // —— 新 3 只（并行波接入，与上同表同口径）——
  }

  // 回话词库：性格决定表情和动作（pet.js TALK_REPLIES），说出口的话是它自己的——
  // 同性格的两只宠物，回话也不会撞句，因为词库逐只写死在这里。
  const TALK = {
    jiutuan: ['听到了！我把这句话捏进揪里了，跟宝贝放在一起。', '你说话的时候，我的揪一直在点头——它比我还认真。', '这句话软软的，我先抱着它坐一会儿，再慢慢想。'],
    cat: ['哼，听到了。……耳朵已经先替我答应了，你没看见而已。', '话我记下了，记在毛线团旁边那个位置——就是最重要的那个。', '你说话就说话，别顺手挠我下巴。……算了，挠吧。'],
    dog: ['听到啦听到啦！我已经在门口转了三圈了！', '你说的每个字我都接住了，一个没漏——不信你闻闻，我耳朵里全是。', '嗯嗯！然后呢？说完我们出去跑一圈吧，就一圈！'],
    spoon_rabbit: ['……嗯，我听完了。勺耳把每个字都接住了，一个没洒。', '你慢慢说，我慢慢记。记好的话，我会收在洞口左边。', '这句话我先存着，等月亮出来，再拿出来想一遍。'],
    koala: ['嗯……我在听。大鼻子先闻了闻，这句话是真心的。', '你再说一遍嘛，我两只耳朵都竖起来了，刚才那句听得心里暖暖的。', '话收到了。我慢慢挪过来一点，靠着你听，比较暖和。'],
    hedgehog: ['……听、听到了。我的背丘都软下来了，你还看不出来吗。', '这句话我先收进落叶床单底下，谁也不给看。', '嗯。我自己也能行——但你说的话，我还是想听完。'],
    elephant: ['我用勺鼻把这句话舀起来啦，稳稳的，没洒。', '慢慢说，我慢慢记。我的记性，可是能装下一条河的。', '这句话我先含在勺子里，等会儿讲给风铃草听。'],
    owl: ['听清了。今晚值班的时候，我会替你把这句话再想一遍。', '这句话值得记在月亮账上。我记下了，一笔一划。', '你说，我听。夜里的话，我都记得格外清楚。'],
    otter: ['我抱着石头听完的——它作证，我一个字没漏。', '这句话我托着腮想了想，想通了：你说的对。', '话先放我这儿，跟我的幸运石摆一起，都是宝贝。'],
    hamster: ['等、等我把腮兜里的咽下去……好了，你说，我全听见了！', '这句话我要藏进腮兜，跟过冬的瓜子放一起，都是要紧的。', '听到啦！我记性可好了，尤其是你说的话。'],
    parrot: ['这句话我学会啦！等你明天来，我说给你听，一字不差！', '我先复述一遍你听听——不对的地方，你再教我。', '这句话好听，我要练十遍，练到比铃铛还响。'],
    juanjuan: ['听到了听到了！我头顶的卷都高兴得弹起来了！', '这句话我记在小本本第一页，还画了个圈——是我头顶这种圈。', '你说话的时候我一直在点头，点得卷都晕了。'],
    doudou: ['……嗯，我听到了。我把这句话放在最圆的那颗石子旁边了。', '我记性很好的，你说的每句话，我都收好了。', '小声告诉你：你说话的时候，我的芝麻点会变密——是高兴的密。'],
    mitata: ['嗯……我听着呢。慢是慢了点，但一个字都没漏。', '这句话甜甜的，像蜜一样，我先含一会儿。', '你说的我都记下了，记在缎带旁边，那个最宝贝的位置。'],
    tuanjiu: ['然后呢然后呢！这句话后面肯定还有，快讲快讲！', '我把这句话记下来啦，回去讲给蜗牛车队听，它们肯定没听过！', '你一说话，我头顶的小芽就摇——它替我鼓掌呢。'],
    mianmian: ['……我听到了，很轻很轻地记下了。', '这句话我放在云朵边里了，软软的，不会丢。', '你说话的声音像雪落下来，我听着就想睡个好觉。'],
    wenwen: ['我听着呢。海风大，你的话我一句一句都接稳了。', '这句话我先捂在暖石子旁边，等它也暖和了再慢慢想。', '嗯，不着急。你说完，我陪你看一会儿海。'],
    pengpeng: ['哈哈这句话好！我要学下来，讲给全游乐园听！', '听到了！我高兴得满头蓬松都炸开了，你看见没！', '再说一遍再说一遍！好听的话就要多说几遍！'],
  }

  // 未知 id 的确定性回落：按 id 哈希从模板池取面，同 id 恒定、不同 id 互不相同。
  // 只作接入垫片——新角色落码时在 PROFILES 补手写条目即被覆盖（derived 标记随之消失）。
  const FALLBACK_EVENTS = [
    '{name}去了它最喜欢的角落待了一阵，把今天的小见闻都记在心里。',
    '{name}出门转了一圈，回来的时候脚步比去的时候轻快。',
    '{name}今天认识了一个新朋友，回来学对方的样子给空气看。',
    '{name}把窝边收拾得整整齐齐，还给明天的自己留了个小记号。'
  ]
  const FALLBACK_GREETS = ['{name}听见动静迎出来，眼睛亮亮的。', '{name}先探出头确认是你，才整个凑过来。']
  const FALLBACK_MICRO = ['耳朵动一动', '原地转个小圈', '把脸往掌心蹭一蹭']

  function hash(text) {
    let value = 5381
    for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
    return value
  }

  function profileFor(rosterId) {
    if (rosterId && PROFILES[rosterId]) {
      return { id: rosterId, derived: false, ...PROFILES[rosterId], talk: TALK[rosterId] || [] }
    }
    const seed = hash('profile|' + (rosterId || 'unknown'))
    const scenes = [0, 1, 2].map(i => SCENE_IDS[(seed >> (i * 4)) % SCENE_IDS.length])
      .filter((v, i, arr) => arr.indexOf(v) === i)
    while (scenes.length < 3) scenes.push(SCENE_IDS[(seed + scenes.length * 5) % SCENE_IDS.length])
    return { id: rosterId || null, derived: true, name: rosterId || '小家伙',
      scenes: [...new Set(scenes)].slice(0, 3), bringBias: ['story', 'object', 'species'][seed % 3],
      favoriteBring: [], talk: [], voice: { tone: '有自己的小脾气，慢慢就摸清了', quirk: '高兴时小动作比平时多' },
      greet: FALLBACK_GREETS, micro: FALLBACK_MICRO, events: FALLBACK_EVENTS }
  }

  const ROSTER = [...Object.keys(PROFILES)]
  const api = { PROFILES, ROSTER, SCENE_NAMES, profileFor }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).profiles = api
})()
