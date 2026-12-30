;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const profiles = commonJS ? require('./profiles') : globalThis.DailyAvatar.profiles
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
const sceneMatrix = commonJS ? require('./sceneMatrix') : globalThis.DailyAvatar.sceneMatrix
const facets = commonJS ? require('./facets') : globalThis.DailyAvatar.facets

// 自主生活引擎：它有自己的命——主人不在的时候，它也在过日子。
// 一天的日程由（这只的种子 × 日期）确定性排出来：同只同日恒定、换只换天
// 就变；排程的口味由三层决定——物种与个体差异面（profiles：偏好场景、
// 小动作、日常事件）、先天人格（petPersona：日常事件倾向与口吻）、
// 后天照料史不改它的日程（日子是它的，性格才是你养的，与 daylife 同口径）。
// 主人打开小屋时，它正在日程里的某一格里过着（不是站桩待机）；离开期间
// 的格子就是「它今天做了什么」的生活流，进经历卡与手帐，主人回来能翻看。

function hash(text) {
  let value = 5381
  for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
  return value
}
function pick(list, seed) { return list[hash(String(seed)) % list.length] }
function named(text, petName) { return String(text).replaceAll('{name}', petName || '小家伙') }
const pad = n => String(n).padStart(2, '0')
const fmt = min => pad(Math.floor(min / 60)) + ':' + pad(min % 60)

// 每只的小爱好：它自己练着玩的那件事。爱好是它区别于同类的日常签名——
// 鹦鹉练口播、猫头鹰值夜班、仓鼠盘存货……爱好时段每天至少出现一次。
const HOBBIES = {
  jiutuan: { name: '捏揪造型练习', lines: ['{name}对着水洼把头顶的揪重新捏了捏，左边歪一点，右边正一点，最后决定还是正的。', '{name}练了一套揪的表情：竖起来是认真，弹一弹是高兴，塌下去是想睡了。'] },
  cat: { name: '巡逻毛线团路线', lines: ['{name}把毛线团推到门边又推回来，巡逻路线一寸没改。', '{name}趴在毛线团旁边监工，尾巴尖一下一下点地，像在打拍子。'] },
  dog: { name: '练门口三秒冲刺', lines: ['{name}从窝里冲到门口练了三趟，第三趟比第一趟快了一耳朵。', '{name}对着门口练迎接的表情，眉点皱了又松，松了又皱。'] },
  spoon_rabbit: { name: '攒蒲公英绒', lines: ['{name}把今天攒的蒲公英绒数了数，离一床指甲盖被子还差小半把。', '{name}用勺耳接着风里的绒，一朵一朵往洞口左边存。'] },
  koala: { name: '闻一闻再决定', lines: ['{name}把今天遇到的每样东西都先闻了闻，闻完才决定要不要理它。', '{name}抱着树干打了个盹，醒来时大鼻子上落了片叶子，它闻了半天才舍得吹掉。'] },
  hedgehog: { name: '排橡果队形', lines: ['{name}把橡果按大小排好队，最小的那颗又想插队，被它按回去第三次。', '{name}给背丘上的小蘑菇让了个位置，自己挪了挪窝。'] },
  elephant: { name: '给蚂蚁引水', lines: ['{name}用勺鼻一勺一勺给蚂蚁引水，引到新家门口，还多送了一勺。', '{name}对着风铃草练轻碰，碰出一首完整的，才满意地走开。'] },
  owl: { name: '守夜值班', lines: ['{name}把今晚要守的星星列了个名单，最亮的那颗排第一个。', '{name}和打更的猫对了暗号，今晚的班，一颗星星都不许少。'] },
  otter: { name: '盘幸运石', lines: ['{name}把这周摸到的石头挨个淘汰，只留下今天这块抱在腮边。', '{name}对着心形石托腮想了想，想通了：今天也是它。'] },
  hamster: { name: '盘点腮兜存货', lines: ['{name}把腮兜里的存货全倒出来数了一遍，又一颗不少地塞回去。', '{name}给过冬的那颗大瓜子换了个更里层的位置，谁也不告诉。'] },
  parrot: { name: '练新学的句子', lines: ['{name}把新学的那句话练了十遍，第十遍终于不跑调了。', '{name}对着窗台自己彩排谢幕词，鞠躬的角度练了三种。'] },
  juanjuan: { name: '比谁更卷', lines: ['{name}对着花瓣研究了一下午：到底是头顶的卷更卷，还是花瓣更卷。没比出结果。', '{name}追着自己的影子转圈，头顶的卷和影子一起晕。'] },
  doudou: { name: '收藏最圆的石子', lines: ['{name}把收藏的石子按圆的程度排了队，今天的第一名换人了。', '{name}盯着立体书里弹起来的小房子看了很久，像在考虑搬进去。'] },
  mitata: { name: '摊着烤太阳', lines: ['{name}把自己摊成最薄的一张，烤得浑身是蜂蜜和太阳的味道。', '{name}头顶的蜜滴晒化了一点点，它一点也不着急。'] },
  tuanjiu: { name: '给蜗牛车队当站长', lines: ['{name}数了数今天过站的蜗牛车队，第五节车厢还是最慢的那个。', '{name}追着会飞的小灯跑了一条巷子，回来时小芽还在兴奋地摇。'] },
  mianmian: { name: '擦窗看星星', lines: ['{name}把暖屋的窗擦了又擦，就为了晚上能多看一颗星星。', '{name}数星星数到一半睡着了，梦里星星排着队跟它说晚安。'] },
  wenwen: { name: '送蚂蚁过河', lines: ['{name}把叶子船推下水，送今天的第三只蚂蚁去了对岸。', '{name}趴在浮冰上漂了半站路，下船时跟浮冰挥了挥手。'] },
  pengpeng: { name: '客串会动的树', lines: ['{name}在舞台边练站姿，说是随时准备客串一棵会动的树。', '{name}替气球摊练吆喝，吆喝声把自己的蓬松都震得抖了抖。'] },
}
function hobbyFor(rosterId) {
  if (rosterId && HOBBIES[rosterId]) return HOBBIES[rosterId]
  return { name: '自己的小爱好', lines: ['{name}练了一会儿自己的小爱好，认真得谁喊都不抬头。',
    '{name}把小爱好又练了一遍，比昨天顺手了一点点。'] }
}

// 活动目录：kind 是生活流与小屋「此刻」的分类口径。text 池按 kind 给，
// 占位 {scene} 是这一格所在的场景名、{micro} 是它今天的小动作、
// {hobby} 是它的小爱好名。roam 格会换到偏好场景里的另一处。
const KIND_NAMES = { play: '玩玩具', roam: '串场景', nap: '打盹', discover: '发现小东西',
  hobby: '练小爱好', idle: '发呆放空', snack: '给自己加餐', tidy: '收拾小窝' }
const LINES = {
  play: ['{name}把最喜欢的玩具找出来，陪它玩到尽兴，玩累了就抱着它坐一会儿。',
    '{name}把玩具叼到最亮的那块地板上，仪式感十足地开玩。',
    '{name}发明了一个只有它懂规则的游戏，玩得特别认真。',
    '{name}把心爱的玩具藏起来又自己找出来，假装是第一次发现。',
    '{name}自己跟自己玩了一局，输赢都是它，奖品是晒太阳。',
    '{name}把玩具排成一排，挨个点名，点到谁谁陪它玩。'],
  roam: ['{name}溜达到「{scene}」，在那儿待了好一阵，{micro}。',
    '{name}沿着「{scene}」的边边慢慢走了一圈，像在巡视自己的领地。',
    '{name}去「{scene}」那边看了看热闹，{micro}，心满意足地回来了。',
    '{name}去「{scene}」转了一圈，回来的时候脚步比去时轻快。',
    '{name}在「{scene}」认识了一位新朋友，聊了好一会儿才回来。'],
  nap: ['{name}找了个最舒服的角度打盹，呼吸一起一伏，梦里还在{micro}。',
    '{name}睡前把自己团成最圆的形状，刚闭眼就打起了小呼噜。',
    '{name}梦见了好吃的，嘴角动了动，又翻了个身接着睡。',
    '{name}趴着睡了个午觉，醒来时脸上压出一道小印，自己不知道。',
    '{name}半梦半醒地翻了个身，把脸埋进软垫里接着睡。'],
  discover: ['{name}在角落里发现了一样小东西，围着它研究了半天，决定先不告诉任何人。',
    '{name}发现了一片形状特别的叶子，决定把它列入本周收藏。',
    '{name}听见了一个没听过的声音，竖着耳朵找了半天来源。',
    '{name}在老地方发现了一样新东西——其实是阳光换了个角度。',
    '{name}翻出一件早就藏好的宝贝，擦了擦，又藏回原处。',
    '{name}盯着一样新东西看了很久，最后小心翼翼地碰了碰它。'],
  snack: ['{name}给自己加了个小餐，吃得一粒不剩，还把碗舔得锃亮。',
    '{name}把小点心分成两半，一半现在吃，一半……也现在吃。',
    '{name}给自己泡了杯想象中的热茶，配小点心，讲究。',
    '{name}把存着的小点心拿出来闻了闻，又放回去——说要留到最想吃的时候。'],
  tidy: ['{name}把窝边收拾得整整齐齐，还给明天的自己留了个小记号。',
    '{name}把最喜欢的那件收藏挪到枕头边，睡醒第一眼就能看见。',
    '{name}给小窝添了点新布置，退后两步欣赏了好一会儿。',
    '{name}把收藏挨个擦了一遍，摆回原位，位置一寸没变。'],
  idle: ['{name}在「{scene}」发了会儿呆，{micro}，什么都没想，也挺好。',
    '{name}数了数今天飘过去的云，数到第七朵的时候忘了数到哪了。',
    '{name}对着窗外放空，耳朵偶尔跟着风动一下。',
    '{name}看着云把影子慢慢推过墙头，推到哪儿看到哪儿。']
}

// 日程骨架：一天切成六段，每段 1–2 格。段的口味写死（午间偏打盹、
// 傍晚偏串场景），格内活动由种子在段内口味池里选——既有生活规律，
// 又逐只逐日不同。
const SLOTS = [
  { from: 7 * 60, to: 9 * 60 + 30, kinds: ['play', 'tidy', 'snack'] },
  { from: 9 * 60 + 30, to: 12 * 60, kinds: ['roam', 'hobby', 'discover'] },
  { from: 12 * 60, to: 14 * 60, kinds: ['nap', 'snack', 'nap'] },
  { from: 14 * 60, to: 17 * 60 + 30, kinds: ['hobby', 'roam', 'play', 'discover'] },
  { from: 17 * 60 + 30, to: 20 * 60 + 30, kinds: ['roam', 'play', 'idle'] },
  { from: 20 * 60 + 30, to: 22 * 60 + 30, kinds: ['idle', 'nap', 'hobby'] }
]

function scheduleFor({ rosterId, petKey, petName, date, bringName, personaType } = {}) {
  if (!date) throw new RangeError('日期应为 YYYY-MM-DD')
  const profile = profiles.profileFor(rosterId)
  const persona = petPersona.assignmentFor(rosterId, personaType)
  const hobby = hobbyFor(rosterId)
  const seedBase = (petKey || rosterId || 'pet') + '|' + date + '|life'
  const blocks = []
  let prevKind = null
  SLOTS.forEach((slot, si) => {
    const span = slot.to - slot.from
    const two = hash(seedBase + '|slot' + si) % 3 !== 0
    const cuts = two ? [slot.from, slot.from + Math.floor(span / 2), slot.to] : [slot.from, slot.to]
    for (let bi = 0; bi + 1 < cuts.length; bi++) {
      const seed = seedBase + '|s' + si + 'b' + bi
      let kind = slot.kinds[hash(seed + '|kind') % slot.kinds.length]
      if (kind === prevKind) kind = slot.kinds[(hash(seed + '|kind') + 1) % slot.kinds.length]
      prevKind = kind
      const sceneId = kind === 'roam'
        ? profile.scenes[hash(seed + '|scene') % profile.scenes.length]
        : profile.scenes[hash(seedBase + '|home') % profile.scenes.length]
      const sceneName = profiles.SCENE_NAMES[sceneId] || sceneId
      let text
      if (kind === 'hobby') text = pick(hobby.lines, seed + '|hobby')
      else if (kind === 'roam' && persona && hash(seed + '|flavor') % 2 === 0)
        text = pick(persona.events.lines, seed + '|persona')
      else text = pick(LINES[kind], seed + '|line')
      text = named(text, petName)
        .replaceAll('{scene}', sceneName)
        .replaceAll('{micro}', profile.micro[hash(seed + '|micro') % profile.micro.length])
        .replaceAll('{hobby}', hobby.name)
      if (kind === 'discover' && bringName && hash(seed + '|bring') % 2 === 0)
        text = named('{name}今天发现的好东西是「' + bringName + '」，先围着它转了三圈，才小心收起来。', petName)
      // 场景 × 人格矩阵优先：这一格若发生在某个场景里（串场景必是，留在
      // 本日场景的格大半也是），行为与台词从矩阵抽——同场景不同脾气干的
      // 是不同的事、说的是不同的话（Wang 定版的差异主轴）。抽不中或种子
      // 落在模板侧时才用上面的 kind 模板池。
      let matrix = null
      if (['roam', 'play', 'idle', 'discover'].includes(kind) && hash(seed + '|mx') % 5 !== 0) {
        const cell = sceneMatrix.behaviorFor({ rosterId, sceneId, petName, seed })
        if (cell) { matrix = cell; text = cell.do + cell.say }
      }
      // 多面谱：这一格按场景/活动/时段选面；命中反差面且不是矩阵格时，
      // 半数格子用反差面自己的事件句（它另一面的日子也是它的日子）。
      // 矩阵格优先（场景×人格已是差异主轴），招牌面不改既有取材。
      const facet = facets.facetFor(rosterId, { sceneId, kind,
        hour: Math.floor(cuts[bi] / 60), interaction: 'life' })
      if (facet === 'contrast' && !matrix && hash(seed + '|facet') % 2 === 0) {
        const line = facets.facetLine(rosterId, 'contrast', 'events', seed + '|facetline')
        if (line) text = named(line, petName)
      }
      blocks.push({ startMin: cuts[bi], endMin: cuts[bi + 1], start: fmt(cuts[bi]), end: fmt(cuts[bi + 1]),
        kind, kindName: KIND_NAMES[kind], sceneId, sceneName, text, matrix, facet,
        hobbyName: kind === 'hobby' ? hobby.name : null })
    }
  })
  // 生活底线：一天里至少有一次小爱好、一次打盹、一次出门串场景、一次发现——
  // 缺哪样，把当天最后一格同类替换掉（骨架口味池已高概率覆盖，这里兜底）。
  for (const need of ['hobby', 'nap', 'roam', 'discover']) {
    if (!blocks.some(b => b.kind === need)) {
      const idx = blocks.findIndex((b, i) => i > 1 && !['hobby', 'nap', 'roam', 'discover'].includes(b.kind))
      if (idx >= 0) {
        const b = blocks[idx], seed = seedBase + '|fix' + need
        const sceneId = profile.scenes[hash(seed + '|scene') % profile.scenes.length]
        b.kind = need; b.kindName = KIND_NAMES[need]
        b.sceneId = sceneId; b.sceneName = profiles.SCENE_NAMES[sceneId] || sceneId
        b.text = need === 'hobby' ? named(pick(hobby.lines, seed), petName)
          : named(pick(LINES[need], seed), petName).replaceAll('{scene}', b.sceneName)
            .replaceAll('{micro}', profile.micro[hash(seed + '|micro') % profile.micro.length])
        b.hobbyName = need === 'hobby' ? hobby.name : null
      }
    }
  }
  return { rosterId: profile.id, date, hobby: hobby.name, blocks }
}

// 此刻它在干什么：minutes 是当天分钟数（0–1439）。日程外（深夜/清晨）
// 它在睡觉——那也是它的生活，不是空白。
const SLEEP_LINES = ['它睡着了，呼吸一起一伏。它的日子，要等天亮才接着过。',
  '它睡得很沉，偶尔动一下耳朵，像是在梦里听见了什么。',
  '它抱着最喜欢的收藏睡着了，睡相特别安稳。',
  '它睡前把自己团成最圆的形状，这会儿正睡得香。']
function activityAt(schedule, minutes) {
  if (!schedule || !schedule.blocks) return null
  const block = schedule.blocks.find(b => minutes >= b.startMin && minutes < b.endMin)
  if (block) return { ...block, awake: true }
  return { startMin: minutes, endMin: minutes, start: fmt(minutes), end: fmt(minutes),
    kind: 'sleep', kindName: '睡觉', sceneId: null, sceneName: '小屋',
    text: SLEEP_LINES[hash((schedule.rosterId || 'pet') + '|' + schedule.date + '|sleep' +
      (minutes >= 22 * 60 || minutes < 2 * 60 ? '|late' : '|early')) % SLEEP_LINES.length],
    hobbyName: null, awake: false }
}

// 生活流：某个时间窗内的日程格（主人离开期间它过的日子）。窗外不编，
// 窗内逐格如实——回来翻看时看到的，就是它真过完的那些格。
function streamFor(schedule, { fromMin = 0, toMin = 24 * 60 } = {}) {
  if (!schedule) return []
  return schedule.blocks.filter(b => b.endMin > fromMin && b.startMin < toMin)
    .map(b => ({ time: b.start, endTime: b.end, kind: b.kind, kindName: b.kindName,
      sceneId: b.sceneId, sceneName: b.sceneName, text: b.text,
      say: b.matrix?.say || null, behavior: b.matrix?.do || null }))
}

const api = { HOBBIES, hobbyFor, KIND_NAMES, LINES, SLOTS, scheduleFor, activityAt, streamFor }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).autolife = api
})()
