;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona

// 宝物机制（B2 关系事件第三件）：相处达标时，宠物留下一件带一句话的小物。
//
// 为什么是「事件」不是「功能」（专家深挖口径）：宝物不是收集图鉴——它
// 是一段共同日子被宠物亲手封存的证据。触发只认真实共同经历计数（不许
// 靠点按钮刷、不许靠付费跳），留下时必须有宠物亲口的一句话（关系事件
// 的落点是「它对你说了什么」，不是「你得到了什么」）。
//
// 达标口径（写死，不许另起）：两个计数都来自既有账本，不新造事实——
//   共同天数 days = pet.derivePet(history).days（照料史里的不同日期数）；
//   记忆事件数 events = memory.eventsFrom 沉淀出的共同记忆件数，但剔除
//   宝物自己派生出的事件（detail.kind === 'treasure'），防自循环灌水。
// 三档阈值与依据：
//   第一档 7 天＋5 件——一周的真实相处，共同经历已成串（不是打卡打卡
//     的零散点），对应成长阶段走完「熟悉起来」之后的日子厚度；
//   第二档 30 天＋20 件——满月，事件密度约每周 5 件，是「一直在过日子」
//     而非偶尔想起的密度；
//   第三档 100 天＋60 件——百日长情，事件数要求略低于满月密度（长跑里
//     允许平淡周），但天数必须是实打实的一百个不同的日子。
// 两条件须同时满足（AND）：只熬天数不产事件、或一天狂刷事件，都不达标。
//
// 那句话（lineFor）：从现行性格字段派生——取 petPersona 档案的
// feedback.style（它接住主人情绪的方式：共情/鼓励/毒舌/黏人/陪伴/讲理，
// 是性格区分字段的现行正本）选框，每档每风格各写一句，全员不许同句；
// 同风格的型共用风格框、句子仍带这件宝物自己的事。没有先天档案的宠物
// （载体未选型等）走 default 框，不冒充有性格。
//
// 零惩罚零估值红线（写进模块、测试守）：宝物不标稀有度/价值/等级，不
// 排序、不计分、不进付费墙；不因缺席收回（本模块没有任何删除/回收
// 路径，store 侧授予后只增不减，与 milestone 同口径）；缺席多久都不
// 影响已留下的宝物，也不会让宝物「过期」。FORBIDDEN_WORDS 是宝物文案
// 的禁词表（稀有度/估值/付费向），模块产出与测试共同扫零。
//
// 落账口径：宝物以 kind='treasure'、source='treasure' 进 pet.collection
// ——collection 里的新 kind，与 gift（赠礼）/visit（串门）/milestone
// （成长纪念）分开；条目带 treasureId（幂等键）、name、text（小物来历）、
// line（宠物亲口那句话）、date。导出：pet.collection 随 store 的
// exportBackup 整体走（既有导出路径，宝物自动在内）；另有
// exportAlbum() 给相册一份可序列化导出（只含宝物与那句话，口径见函数）。

const KIND = 'treasure'

const THRESHOLDS = [
  { id: 'first_week', minDays: 7, minEvents: 5,
    name: '晒暖的小石子',
    text: '它在门口台阶上挑了很久，挑中这颗最圆的，晒了一下午太阳，才推到你手边。' },
  { id: 'first_month', minDays: 30, minEvents: 20,
    name: '系着草绳的松果',
    text: '它把松果拖回来，又学着把草绳绕了三圈——头两圈都散了，第三圈才系住。' },
  { id: 'hundred_days', minDays: 100, minEvents: 60,
    name: '磨圆的旧纽扣',
    text: '这颗纽扣在它窝边放了很久，边角都磨圆了。日子久了，它才舍得拿出来。' }
]

// 每档 × 每种反馈风格一句：框按风格写，事是这件宝物自己的事。
const LINES = {
  first_week: {
    '共情型': '这颗石子晒了一下午，暖暖的。你累的时候握一会儿，就像我陪你坐着。',
    '鼓励型': '给你！这是咱们第一周的纪念——往后还有好多周，我都陪你过！',
    '毒舌型': '别看它就是颗石子。挑它的时候我可认真了——比你挑我那天还认真。',
    '黏人型': '石子放你手边，你去哪儿都带着它，就像我一直贴着你一样。',
    '陪伴型': '没什么特别的，就是想留个小东西在你手边。我在，它也在。',
    '讲理型': '第一周，过完了。这颗石子记着日子：咱们正式开始一起过日子了。',
    default: '这颗石子晒了一下午，暖暖的。咱们的第一周，留个纪念。'
  },
  first_month: {
    '共情型': '草绳绕了三圈才系住。慢慢来的东西，才系得牢——咱们也是。',
    '鼓励型': '满月啦！这颗松果是我给咱们的贺礼，往后的日子，咱们接着热闹！',
    '毒舌型': '系绳子这事我练了三回。你要是敢弄丢——算了，你不会的。',
    '黏人型': '一个月了，你身上的味道我都认全了。这颗松果，替我守着你。',
    '陪伴型': '一个月不长不短。这颗松果放你手边，往后的日子还长着呢。',
    '讲理型': '满月结算：日子一天没落，松果一颗到手。这账，我记着呢。',
    default: '草绳绕了三圈才系住。满月了，留一颗松果做纪念。'
  },
  hundred_days: {
    '共情型': '一百天了。纽扣磨圆了，咱们的日子，也磨合得圆圆的了。',
    '鼓励型': '一百天！这颗纽扣我攒了好久——攒的就是今天，交给你！',
    '毒舌型': '一百天，你都没把我养跑。行，这颗纽扣，算我给你的肯定。',
    '黏人型': '一百天啦，我想黏你的心一天比一天多。这颗纽扣，先替我黏着你。',
    '陪伴型': '一百天了，纽扣旧了，我还在。以后也一样，你回头，我就在。',
    '讲理型': '一百天整。纽扣磨圆是证据：长日子，是过出来的。这颗归你收好。',
    default: '一百天了，纽扣都磨圆了。长日子，留个纪念。'
  }
}

const FORBIDDEN_WORDS = ['稀有', '珍贵', '价值', '等级', '级别', '限量', '绝版',
  '抽卡', 'SSR', '价格', '售价', '付费', '解锁', '回收', '兑换', '积分兑换']

function validDate(date) {
  if (typeof date !== 'string') return false
  const ms = Date.parse(date + 'T00:00:00Z')
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === date
}

// 共同经历计数：天数认照料史，事件数认记忆事件（剔除宝物自身派生件）。
function progressFor({ history = [], events = [] } = {}) {
  const derived = pet.derivePet(history || [])
  const eventCount = (events || []).filter(e => e && e.detail?.kind !== KIND).length
  return { days: derived.days, points: derived.points, eventCount,
    personalityWord: derived.personality.word }
}

function metThresholds(progress) {
  return THRESHOLDS.filter(t => progress.days >= t.minDays && progress.eventCount >= t.minEvents)
}

// 那句话：性格档案（petPersona）的 feedback.style 是派生轴；双型的
// 组合风格取前半（主型风格）；无档案走 default。
function lineFor(threshold, { rosterId = null, personaType = null } = {}) {
  const t = typeof threshold === 'string' ? THRESHOLDS.find(x => x.id === threshold) : threshold
  if (!t || !LINES[t.id]) throw new RangeError('未知宝物档位')
  const profile = rosterId || personaType
    ? petPersona.profileOf(rosterId, personaType) : null
  const style = profile?.feedback?.style?.split('＋')[0] || null
  return LINES[t.id][style] || LINES[t.id].default
}

// 待授予清单：已达标、且 collection 里还没有（按 treasureId 幂等）——
// 反复调用只补新达标的，永不重复刷同一件。
function pendingFor({ history = [], events = [], collection = [] } = {}) {
  const progress = progressFor({ history, events })
  const owned = new Set((collection || [])
    .filter(e => e && e.kind === KIND).map(e => e.treasureId))
  return metThresholds(progress).filter(t => !owned.has(t.id))
    .map(t => ({ threshold: t, progress }))
}

// 授予：把待授予清单做成 collection 条目（不直接改 collection，落账由
// store 在同一笔写里完成）。同一批输入反复授予，pendingFor 已空 → 返回 []。
function grantFor(input = {}) {
  const { date, rosterId = null, personaType = null } = input
  if (!validDate(date)) throw new RangeError('日期应为 YYYY-MM-DD')
  return pendingFor(input).map(({ threshold }) => ({
    kind: KIND, source: KIND, treasureId: threshold.id,
    name: threshold.name, text: threshold.text,
    line: lineFor(threshold, { rosterId, personaType }),
    date }))
}

function treasuresOf(collection = []) {
  return (collection || []).filter(e => e && e.kind === KIND)
}

// 相册导出（序列化口径）：只带宝物本身与那句话，不带任何估值/排序字段；
// JSON 可直接序列化，换设备/分享时按此结构读回。
function exportAlbum(collection = [], { petName = null } = {}) {
  return { format: 'zaizai-treasure-album', version: 1, petName,
    treasures: treasuresOf(collection).map(e => ({
      treasureId: e.treasureId || null, name: e.name, text: e.text,
      line: e.line || null, date: e.date || null })) }
}

const api = { KIND, THRESHOLDS, LINES, FORBIDDEN_WORDS,
  progressFor, metThresholds, lineFor, pendingFor, grantFor, treasuresOf, exportAlbum }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).treasure = api
})()
