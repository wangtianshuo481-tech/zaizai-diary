;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona

// 出门游历：它会自己出门——按自己的人格与在家憋的程度，自己决定哪天
// 出门、去哪儿、去几天，主人不能催，也没有召回按钮（旅行青蛙式）。
// 在外期间小屋空着，只留一张字条；途中一天寄回一张明信片（场景＋它
// 口吻的一句）；回来带一件当地的纪念品进收藏。
// 目的地池不求大（16 处），求每只去法不同：去哪儿由物种×人格的偏好
// 标签筛池，怎么去、明信片怎么开口、字条怎么写，全按它的型走。
// 防重复三条写死：目的地近 4 趟不重选；纪念品已收藏的不再带回；
// 明信片由（开场白 × 见闻 × 去法）三段组合，同趟内不重样。
// 全部确定性：同一只、同一起点、同一段日子，模拟多少遍都同一结果。

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function pick(list, seed) { return list[hash(String(seed)) % list.length] }
function named(text, petName) { return String(text || '').replaceAll('{name}', petName || '小家伙') }
function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date) throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}
function addDays(date, n) { return new Date((dayNumber(date) + n) * 86400000).toISOString().slice(0, 10) }

// 人格出门参数：roam 基础出门意愿（每日）/ minHome 出门前最少在家天数。
// E 型坐不住、P 型随性，说走就走；I 型与 J 型要攒够了才动身。
const TYPE_PARAMS = {
  ENFP: { roam: 0.34, minHome: 2 }, ENTP: { roam: 0.32, minHome: 2 },
  ESFP: { roam: 0.30, minHome: 2 }, ESTP: { roam: 0.30, minHome: 2 },
  ENFJ: { roam: 0.24, minHome: 2 }, ESFJ: { roam: 0.22, minHome: 2 },
  ISTP: { roam: 0.22, minHome: 2 }, ISFP: { roam: 0.20, minHome: 2 },
  ENTJ: { roam: 0.20, minHome: 2 }, INFP: { roam: 0.18, minHome: 2 },
  ESTJ: { roam: 0.16, minHome: 3 }, INTP: { roam: 0.16, minHome: 3 },
  INFJ: { roam: 0.14, minHome: 3 }, INTJ: { roam: 0.14, minHome: 3 },
  ISFJ: { roam: 0.12, minHome: 3 }, ISTJ: { roam: 0.10, minHome: 3 }
}
// 每型的去法：出门的样子与明信片里少不了的那句——同去一个地方，
// ISTP 是去修东西的，ESFJ 是去请客的，INFP 是去发呆的。
const MANNER = {
  INFP: ['我走得很慢，看到花开就停下来。这一路，我把心事也晾了晾。', '我没赶路。路边的每朵云，我都打了招呼。'],
  ENFP: ['我一路交了好多朋友！这张明信片，是替我们一起寄的！', '我跑得可欢了，快乐都追不上我——你闻闻，这张卡上有风的味道！'],
  INFJ: ['我走得很安静。有些地方，适合一个人慢慢看。', '这一路我想了很多。想得最多的，还是家里。'],
  INTJ: ['路线我提前规划好了，分毫不差。风景，也都在计划之内地好看。', '我按最优路线走的。省下的时间，都用来发呆了。'],
  ISFJ: ['我把沿路的小店都记下来了，下次带你来，挨个吃过去。', '我走得很稳。你的照片我带在身上，想你了就看看。'],
  ISTP: ['路上修了个小东西，手痒，顺手的事。', '我没怎么看风景，光顾着研究沿路的东西怎么转了。'],
  ISFP: ['我走走停停，哪里好看就在哪里坐一会儿。', '这一路的颜色真好。我把最好看的那段，记在心里带给你。'],
  ESTP: ['我专挑热闹的地方钻！哪儿人多哪儿有我！', '这一路玩得可野了。细节嘛，等我回来当面表演给你看。'],
  ESFP: ['我把快乐撒了一路！遇到的人，都被我逗笑了！', '我在这边交了好多朋友，他们都说要跟我回家看你。'],
  ESTJ: ['我按计划走的，一站没落。明信片也是按时寄的，放心。', '行程表执行得很好。唯一的计划外，是风景比计划里好看。'],
  ISTJ: ['我走的是计划好的老路，一站一站，都对得上。', '我每天都按时寄明信片。这是第几张，我都记着数呢。'],
  ENTJ: ['我这一路，张罗了不少事。走到哪儿，哪儿就有了秩序。', '我把沿路的好地方都摸清了。下次，我带队，你跟上。'],
  ENTP: ['我临时改了三次路线！每次改道，都有新发现！', '我跟当地人辩论了一路，赢了几场，输了几场，快乐是满的。'],
  ENFJ: ['我这一路，帮了好几个赶路的人。帮完了，才想起自己也在赶路。', '我把沿路的好心人都记下来了。世界这么暖，我得讲给你听。'],
  INTP: ['我走着走着就走神了，神游了半程，腿自己把路走完的。', '我在路上想了个问题，想了一路，快想通了——回去说给你听。'],
  ESFJ: ['我把沿路的好吃的都尝了一遍，最好吃的那家，我记了地址！', '我在这边请大家吃了顿好的。你的那份，我留着心意呢。']
}
// 字条：出门时留在小屋里的那张。按反馈风格开口，目的地与归期不写死
// （它自己也没全想好），只给一句准话：不用等、不用找。
const NOTES = {
  '共情型': ['我出门走走，心里装着家呢。别担心，我就是去把日子过宽一点，回来讲给你听。', '我出去散散心。屋子留给你，风景我带回来。等我。'],
  '鼓励型': ['我出发啦！去看看外面的世界，回来给你带一箩筐的故事！屋子交给你看好啦！', '我去远方充电啦！等我满格回来，快乐翻倍！'],
  '毒舌型': ['我出门了。别找，找也找不到。纪念品会有的，你的任务是：把家看好，别把我垫子坐塌了。', '我出去几天。丑话说前头：不许趁我不在把点心都吃光。'],
  '黏人型': ['我出门啦，有点舍不得，但还是要去看看。你在家好好的，我天天给你寄明信片。', '我走了哦。门别锁太紧，我回来还要第一个冲进去抱你。'],
  '陪伴型': ['我出去走一走。不远，就到心能走到的地方。你在家，我在路上，咱们也算作伴。', '我出门了。屋里的位置都别动，我回来还要按老样子坐。'],
  '讲理型': ['我出门一趟，路线和归期都安排好了：去看看，学学，然后回来。屋里的事，按老规矩。', '我出去几天，行程有数。你把家守好，我把纪念品带好。分工明确。']
}
// 明信片开场白：按反馈风格，报平安的话每型有每型的说法。
const CARD_OPENERS = {
  '共情型': ['我在这边一切都好，你别惦记。', '风有点凉，但我的心是热的。'],
  '鼓励型': ['我到啦！这边超棒的，你听我说！', '报个平安：我好得很，快乐也是！'],
  '毒舌型': ['先报平安，省得你瞎惦记。', '我很好。这边的伙食，比你做的好一点点。'],
  '黏人型': ['我到地方啦。第一件事就是想你。', '这边再好，也没有你在旁边好。'],
  '陪伴型': ['我到了。找了个舒服的地方坐下，先给你写卡。', '这边很安静，适合慢慢看。'],
  '讲理型': ['按时抵达，先报平安。', '行程正常。先说结论：这边值得来。']
}

// 目的地池（16 处）：tags 是偏好标签，sceneId 对应既有场景资产
// （明信片的图就用那张场景图），days 是这一趟的天数带。
const DESTINATIONS = [
  { id: 'river_sea', name: '河口看海', sceneId: 'beach_sunset', tags: ['water', 'green'], days: [2, 3],
    sights: ['河到这儿就变成海了，水面宽得没有边。', '我在潮线边坐了很久，看浪把白天都收走。', '卖鱼的小摊收摊了，海鸥在空摊子上开会。'],
    souvenirs: [{ name: '海口的平贝壳', text: '河口的贝壳被水磨得最平，握在手里刚刚好。' }, { name: '一小瓶海风', text: '瓶子是空的，但我把海风装进去了——你打开的时候快点闻。' }] },
  { id: 'mountain_post', name: '山顶邮局', sceneId: 'starry_night', tags: ['mountain', 'night'], days: [2, 3],
    sights: ['邮局在云上面，邮戳敲下去，整座山都听得见。', '我站在山顶看星星，觉得自己离天特别近。', '送信的路要走一整天，信比我还辛苦。'],
    souvenirs: [{ name: '山顶邮戳拓片', text: '我把邮戳拓了一张回来，圆圆的，像个小月亮。' }, { name: '云上面的一根松针', text: '云上面的松针，比山下的香一点。' }] },
  { id: 'old_town', name: '老城小巷', sceneId: 'snow_town', tags: ['town', 'food'], days: [1, 2],
    sights: ['巷子窄得只能过一个人，猫在墙头上给我让路。', '老城的点心铺排了长队，我替你多闻了一会儿。', '每扇门后面都像藏着一个老故事。'],
    souvenirs: [{ name: '老城的糖纸', text: '这颗糖的纸是金色的，我把甜和纸都带回来了。' }, { name: '巷口的旧门环拓印', text: '门环是狮子头的，我拓了它的脸回来。' }] },
  { id: 'flower_market', name: '清晨花市', sceneId: 'th_picnic', tags: ['town', 'green', 'food'], days: [1, 2],
    sights: ['花市要天不亮就去，花都带着露水，像刚睡醒。', '卖花的婆婆把最香的那把，凑到我鼻子底下。', '我数了数，今天的花有十一种颜色。'],
    souvenirs: [{ name: '压好的干花', text: '我把最香的那朵压平了带回来，香还在。' }, { name: '花市的纸袋', text: '纸袋上印着小花，装过今天最新鲜的风。' }] },
  { id: 'night_fair', name: '夜市', sceneId: 'th_fireworks', tags: ['town', 'night', 'food'], days: [1, 2],
    sights: ['夜市的灯一串接一串，把夜晚照成了白天。', '我看中了一个会发光的小玩意，盯了它半条街。', '烤串的烟飘起来，整条街都是香的。'],
    souvenirs: [{ name: '夜市的小灯笼', text: '巴掌大的小灯笼，晚上点起来，屋里就像过节。' }, { name: '一串糖葫芦签', text: '糖葫芦吃完了，签子我留着——上面还有山楂的酸甜。' }] },
  { id: 'bamboo_forest', name: '竹林深处', sceneId: 'rainbow_meadow', tags: ['green', 'mountain'], days: [2, 2],
    sights: ['竹林里全是沙沙声，风一过，像下了一场绿色的雨。', '我在竹根边发现一颗刚冒头的小笋，替它让了让光。', '林子深处有一小片空地，阳光正好落在正中间。'],
    souvenirs: [{ name: '一片竹叶书签', text: '最直的那片竹叶，夹在书里，书都有了风声。' }, { name: '竹节小哨', text: '吹了一下，声音脆脆的，像竹林在回话。' }] },
  { id: 'snow_village', name: '雪夜山村', sceneId: 'snow_town', tags: ['snow', 'mountain', 'town'], days: [2, 3],
    sights: ['山村的雪下得安安静静，每家的窗都亮着黄光。', '我踩着新雪走了一条街，身后是一串只有我认得的脚印。', '村口的炉子烧得旺，路过的人都能烤烤手。'],
    souvenirs: [{ name: '山村的松明子', text: '点起来有松香，冬夜里最暖的味道。' }, { name: '一小块冻梨皮', text: '冻梨甜得发黑，皮我留着作证。' }] },
  { id: 'desert_edge', name: '沙漠边缘', sceneId: 'th_island', tags: ['green', 'night'], days: [2, 3],
    sights: ['沙漠的边上有一棵独树，影子长得能走二里地。', '夜里沙子凉下来，星星低得像伸手能够着。', '风把沙丘的纹路一夜之间全换了。'],
    souvenirs: [{ name: '一小瓶彩沙', text: '沙是一层一层的颜色，是风自己排的队。' }, { name: '骆驼铃的回声石', text: '这块石头敲一敲，有铃铛的余音——我试过很多遍。' }] },
  { id: 'lake_town', name: '湖边小镇', sceneId: 'cafe_window', tags: ['water', 'town'], days: [1, 2],
    sights: ['小镇的人把日子过得很慢，连船都慢慢的。', '湖边的咖啡馆有只老猫，它看了我一下午。', '傍晚的湖面把镇子的灯都收下了，一盏不少。'],
    souvenirs: [{ name: '湖边的圆石子', text: '湖水磨了不知道多少年的圆，握着它像握着慢日子。' }, { name: '小镇车票', text: '这张票我没舍得用完，留了半张作纪念。' }] },
  { id: 'maple_temple', name: '枫林古寺', sceneId: 'th_maple', tags: ['mountain', 'green'], days: [2, 2],
    sights: ['古寺的钟声飘过枫林，叶子落得慢了半拍。', '台阶上全是红叶，扫地的人扫得很慢，像怕吵醒谁。', '我在寺门口坐了很久，心里静得能听见叶子落。'],
    souvenirs: [{ name: '古寺的红叶', text: '这片叶子落在钟声里过，我替它把声音也带回来了。' }, { name: '一颗菩提子', text: '圆润光亮，握在手里心就稳了。' }] },
  { id: 'island_lighthouse', name: '海岛灯塔', sceneId: 'th_island', tags: ['water', 'night'], days: [2, 3],
    sights: ['灯塔的光一圈一圈扫过海面，像给夜路点名。', '守塔的人请我喝了热水，讲了讲他年轻时候的海。', '岛上的夜没有别的声音，只有浪和灯。'],
    souvenirs: [{ name: '灯塔下的小螺号', text: '对着它吹，海会回话——至少风是这么说的。' }, { name: '一小片灯塔漆', text: '红白相间的那种红，是我见过最正的红。' }] },
  { id: 'rice_terraces', name: '梯田人家', sceneId: 'rice_field', tags: ['green', 'mountain', 'food'], days: [2, 2],
    sights: ['梯田一层一层，天光云影全落在水里。', '田边的人家留我吃了顿新米饭，香得我走不动路。', '傍晚的梯田像一面面镜子，排着队照晚霞。'],
    souvenirs: [{ name: '一小把新米', text: '今年的新米，我替你先尝了，香。' }, { name: '田埂边的草编环', text: '田边的小孩编给我的，手艺比我好。' }] },
  { id: 'stage_town', name: '戏台老镇', sceneId: 'stage_spotlight', tags: ['town', 'stage'], days: [1, 2],
    sights: ['老镇的戏台天天有戏，台下的人比台上的还入戏。', '我学了一段唱腔，嗓子到现在还有点哑。', '散场的时候，月亮正好升到戏台的屋顶上。'],
    souvenirs: [{ name: '戏台的节目单', text: '节目单上墨迹未干，我把今晚的戏都记给你了。' }, { name: '一颗戏服扣子', text: '亮闪闪的扣子，是后台的阿姨送的。' }] },
  { id: 'library_city', name: '有图书馆的城', sceneId: 'library_corner', tags: ['town', 'night'], days: [1, 2],
    sights: ['这座城的图书馆开到深夜，灯比星星还亮。', '我在最里面的角落读完了一个故事，替主人公高兴了半天。', '闭馆的时候，管理员把最暖的那盏灯留到最后。'],
    souvenirs: [{ name: '一张旧书签', text: '书签上写着一句话，我抄在背面带给你了。' }, { name: '图书馆的借书卡', text: '卡上盖满了章，每一格都是一本书的日子。' }] },
  { id: 'hot_spring', name: '山间温泉', sceneId: 'th_winterroom', tags: ['mountain', 'water', 'snow'], days: [2, 2],
    sights: ['温泉的热气飘起来，山里的冷都躲远了。', '我泡得浑身软乎乎，连心事都泡开了。', '雪落在温泉边上，落一片化一片。'],
    souvenirs: [{ name: '温泉边的暖石', text: '这块石头在温泉边泡了很久，捂在手里一直是暖的。' }, { name: '一小包温泉粉', text: '下次在家，我给你也调一池小的。' }] },
  { id: 'meadow_camp', name: '草原营地', sceneId: 'th_mooncamp', tags: ['green', 'night'], days: [2, 3],
    sights: ['草原的夜里，篝火和星星比赛谁更亮。', '我听了一晚上的虫鸣，它们唱得比篝火还起劲。', '清晨的草原有雾，马在雾里像画一样。'],
    souvenirs: [{ name: '营地的小木哨', text: '牧羊人送的，吹起来，羊会抬头。' }, { name: '一根马尾草', text: '草原上最直的一根，我给它留了个座。' }] }
]

// 物种偏好标签：水边的往水边去，夜行的爱夜路——去哪儿先过这一关。
const SPECIES_TAGS = {
  cat: ['town', 'night'], dog: ['green', 'town'], spoon_rabbit: ['green'],
  koala: ['green', 'town'], hedgehog: ['green', 'mountain'], elephant: ['water', 'green'],
  owl: ['night', 'mountain'], otter: ['water'], hamster: ['town', 'food'],
  parrot: ['stage', 'town'], juanjuan: ['green', 'town'], doudou: ['town', 'night'],
  mitata: ['food', 'town'], tuanjiu: ['stage', 'night'], mianmian: ['snow', 'night'],
  wenwen: ['water', 'snow'], pengpeng: ['stage', 'town', 'night']
}
const TYPE_TAGS = {
  INFP: ['green', 'night'], ENFP: ['town', 'stage'], INFJ: ['night', 'mountain'],
  INTJ: ['mountain', 'night'], ISFJ: ['town', 'food'], ISTP: ['mountain', 'water'],
  ISFP: ['green', 'water'], ESTP: ['town', 'stage'], ESFP: ['town', 'food'],
  ESTJ: ['town'], ISTJ: ['town', 'mountain'], ENTJ: ['mountain', 'town'],
  ENTP: ['town', 'night'], ENFJ: ['town', 'green'], INTP: ['night', 'mountain'],
  ESFJ: ['food', 'town']
}
function tagsFor(rosterId, type) {
  return [...new Set([...(SPECIES_TAGS[rosterId] || []), ...(TYPE_TAGS[type] || [])])]
}
function paramsFor(profile) {
  const base = TYPE_PARAMS[profile?.type] || TYPE_PARAMS.INFP
  return { roam: Math.min(0.6, base.roam + (profile?.rare ? 0.04 : 0)), minHome: base.minHome }
}
function poolFor(rosterId, profile) {
  const tags = tagsFor(rosterId, profile?.type)
  const matched = DESTINATIONS.filter(d => d.tags.some(t => tags.includes(t)))
  return matched.length >= 6 ? matched : DESTINATIONS
}

// 沿途播报：出门在外时，它每天还会往家里捎一句「走到哪儿了」——不是
// 明信片（明信片是正式卡片、进收藏），是途中见闻的短讯：走到第几天、
// 路上看见了什么、还有几天到家。由（行程 × 日期）确定性派生，主人哪天
// 打开都读到同一句；不落收藏、不计数，只挂在今日经历与午间仪式上。
const ENROUTE_PHASES = {
  early: ['才刚出发，脚步还带着家里的热乎气。', '刚走不远，回头还能望见家的方向。'],
  mid: ['走到半路了，两边的风景都换了一茬。', '路走了一半，它把步子放慢，专挑好看的看。'],
  late: ['离回家只剩一小段路了。', '快到家了，它开始在心里排练先跟你说哪件事。']
}
const ENROUTE_LINES = [
  '路上遇到一只赶路的蜗牛，互相让了让路。',
  '它在一棵大树下歇了脚，树荫凉得像家里的小屋。',
  '风把一朵云推过来，它跟着云走了一段。',
  '它捡起一片好看的叶子夹在耳朵边，走了一路。',
  '路边有朵花开得正好，它替你多看了一会儿。',
  '它听见远处有水声，绕过去洗了把脸。',
  '有一小段路特别安静，它把脚步放得轻轻的。',
  '它在岔路口站了一会儿，选了有花的那条。',
  '太阳落到山那边时，它找了个坡，坐着看完才走。',
  '它把今天的云看了个遍，最喜欢像小船的那朵。'
]
function bulletinFor(state, { date, petName } = {}) {
  if (!state || state.status !== 'away' || !state.trip || !date) return null
  const trip = state.trip
  if (date <= trip.departDate || date > trip.returnDate) return null
  const dest = DESTINATIONS.find(d => d.id === trip.destId)
  if (!dest) return null
  const totalDays = dayNumber(trip.returnDate) - dayNumber(trip.departDate)
  const dayIndex = dayNumber(date) - dayNumber(trip.departDate)
  const remainDays = dayNumber(trip.returnDate) - dayNumber(date)
  const phase = dayIndex >= totalDays ? 'late' : dayIndex === 1 ? 'early' : 'mid'
  const seed = (trip.destId || '') + '|' + trip.departDate + '|' + date + '|bulletin'
  const text = pick(ENROUTE_PHASES[phase], seed + '|phase') +
    pick(ENROUTE_LINES, seed + '|line') +
    '（去「' + dest.name + '」的第 ' + dayIndex + ' 天' +
    (remainDays > 0 ? '，还有 ' + remainDays + ' 天到家' : '，今天就到家') + '）'
  return { date, destId: dest.id, destName: dest.name, dayIndex, totalDays,
    remainDays, text: named(text, petName) }
}

// 游历时长：先看来去处的天数带，再看它出门的性子——坐不住、爱在外面
// 撒欢的型（roam 高）在带内取上限，恋家的型取下限，中间的型才由种子
// 在带内定。不纯随机：同一只去同一个地方，时长先由这两件事决定。
function durationFor(dest, profile, seed) {
  const [lo, hi] = dest.days
  if (hi <= lo) return lo
  const roam = paramsFor(profile).roam
  if (roam >= 0.28) return hi
  if (roam <= 0.14) return lo
  return lo + (hash(String(seed)) % (hi - lo + 1))
}

function initialState() {
  return { status: 'home', homeDays: 0, lastSettled: null, trip: null, lastDestIds: [], trips: 0 }
}

// 推进一天。ctx: { date, petKey, petName, rosterId, ownedSouvenirNames }
// 返回 { state, events }：events 至多含 depart/postcard/return。
function stepDay(state, ctx) {
  const profile = petPersona.assignmentFor(ctx.rosterId, ctx.personaType)
  const petName = ctx.petName || '小家伙'
  const s = JSON.parse(JSON.stringify(state || initialState()))
  const events = []
  const seedBase = (ctx.petKey || ctx.rosterId || 'pet') + '|' + ctx.date + '|travel'
  if (s.status === 'away' && s.trip) {
    const trip = s.trip
    trip.postcardDates ??= []
    const dest = DESTINATIONS.find(d => d.id === trip.destId)
    const isReturn = dayNumber(ctx.date) >= dayNumber(trip.returnDate)
    if (!trip.postcardDates.includes(ctx.date) && dayNumber(ctx.date) > dayNumber(trip.departDate)) {
      const style = profile?.feedback?.style || '陪伴型'
      const openers = CARD_OPENERS[style] || CARD_OPENERS['陪伴型']
      const manners = MANNER[profile?.type] || MANNER.INFP
      // 明信片不重文（同趟＋跨趟都算）：三段组合从确定性起点出发，
      // 撞上任何一张旧卡就按 见闻→开场→口吻 的顺序逐段顺延，直到不重。
      const avoid = new Set(ctx.pastCardTexts || [])
      if (trip.lastCardText) avoid.add(trip.lastCardText)
      const oi = hash(seedBase + '|open') % openers.length
      const si = hash(seedBase + '|sight') % dest.sights.length
      const mi = hash(seedBase + '|manner') % manners.length
      let text = null
      outer: for (let ds = 0; ds < dest.sights.length; ds++)
        for (let dop = 0; dop < openers.length; dop++)
          for (let dm = 0; dm < manners.length; dm++) {
            const candidate = [openers[(oi + dop) % openers.length],
              dest.sights[(si + ds) % dest.sights.length],
              manners[(mi + dm) % manners.length]].join('')
            if (!avoid.has(candidate)) { text = candidate; break outer }
          }
      text ??= [openers[oi], dest.sights[si], manners[mi]].join('')
      trip.lastCardText = text
      trip.postcardDates.push(ctx.date)
      events.push({ kind: 'postcard', date: ctx.date, destId: dest.id, destName: dest.name,
        sceneId: dest.sceneId, text: named(text, petName), day: trip.postcardDates.length })
    }
    if (isReturn) {
      const owned = new Set(ctx.ownedSouvenirNames || [])
      const fresh = dest.souvenirs.filter(x => !owned.has(x.name))
      const souvenir = (fresh.length ? fresh : dest.souvenirs)[hash(seedBase + '|souv') % (fresh.length ? fresh.length : dest.souvenirs.length)]
      events.push({ kind: 'return', date: ctx.date, destId: dest.id, destName: dest.name,
        souvenir: { ...souvenir }, days: dayNumber(trip.returnDate) - dayNumber(trip.departDate) })
      s.lastDestIds = [...s.lastDestIds, dest.id].slice(-4)
      s.trips += 1
      s.status = 'home'; s.homeDays = 0; s.trip = null
    }
    s.lastSettled = ctx.date
    return { state: s, events }
  }
  // 在家：先攒出门的心，攒够了再掷今天的骰子。
  s.homeDays += 1
  const params = paramsFor(profile)
  if (profile && s.homeDays >= params.minHome) {
    const chance = Math.min(0.6, params.roam * (0.45 + s.homeDays * 0.08))
    const roll = (hash(seedBase + '|roll') % 1000) / 1000
    if (roll < chance) {
      const pool = poolFor(ctx.rosterId, profile).filter(d => !s.lastDestIds.includes(d.id))
      const dest = (pool.length ? pool : DESTINATIONS)[hash(seedBase + '|dest') % (pool.length ? pool.length : DESTINATIONS.length)]
      const duration = durationFor(dest, profile, seedBase + '|dur')
      const style = profile.feedback?.style || '陪伴型'
      const note = named(pick(NOTES[style] || NOTES['陪伴型'], seedBase + '|note'), petName)
      s.trip = { destId: dest.id, departDate: ctx.date, returnDate: addDays(ctx.date, duration), postcardDates: [] }
      s.status = 'away'; s.homeDays = 0
      events.push({ kind: 'depart', date: ctx.date, destId: dest.id, destName: dest.name,
        sceneId: dest.sceneId, note, returnDate: s.trip.returnDate })
    }
  }
  s.lastSettled = ctx.date
  return { state: s, events }
}

// 多日模拟（验收与测试共用）：从 startDate 连推 days 天，返回全部事件与终态。
function simulate({ rosterId, petKey, petName, startDate, days, ownedSouvenirNames = [] }) {
  let state = initialState()
  const events = []
  const owned = [...ownedSouvenirNames]
  const pastCards = []
  for (let i = 0; i < days; i++) {
    const date = addDays(startDate, i)
    const out = stepDay(state, { date, petKey, petName, rosterId, ownedSouvenirNames: owned, pastCardTexts: pastCards })
    state = out.state
    for (const e of out.events) {
      events.push(e)
      if (e.kind === 'return') owned.push(e.souvenir.name)
      if (e.kind === 'postcard') pastCards.push(e.text)
    }
  }
  return { state, events }
}

const api = { DESTINATIONS, TYPE_PARAMS, MANNER, NOTES, CARD_OPENERS,
  SPECIES_TAGS, TYPE_TAGS, tagsFor, paramsFor, poolFor,
  ENROUTE_PHASES, ENROUTE_LINES, bulletinFor, durationFor,
  initialState, stepDay, simulate, addDays, dayNumber }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).travel = api
})()
