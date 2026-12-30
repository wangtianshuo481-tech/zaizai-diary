;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona
const neverDisappoint = commonJS ? require('./never_disappoint') : globalThis.DailyAvatar.neverDisappoint

// 生崽小样（实验面第三票）：两只宠物一起过出来的新成员。
//
// 机制一句话：生崽不是把两只宠物的数值捏在一起，也不是靠运气
// 摇出一个结果——它是关系事件：两只宠物先要有一起过日子的真实
// 共同经历（结伴、宝物、共同游历带回，全部是既有账本里已经在记
// 的事），经历攒够了，家里才添新成员。后代是独立个体：有自己的
// 性格谱（双亲四轴确定性混合＋一条它自己的小性子）、自己的
// 外形继承表、自己的名字（名字由主人起，这里只给一个乳名提示）。
//
// 触发口径（只认既有事件源，不新造任何计数器）：
//   好友结伴 —— memory 的 type='link' 事件（petlink 共同经历）；
//   宝物     —— treasure 留下的小物（kind='treasure'）；
//   共同游历 —— 游历带回的见闻（bring ＋ detail.kind='travel'，
//               含 clone_travel 汇回的同一口径）。
// 门槛：共同经历合计至少 5 件、至少来自 2 类、其中结伴至少 2 件
// （新成员是「一起出门过日子」结出的果子，只在家里收小物还不够）。
// 达不到就不触发，只返回还差什么，不产生任何扣减或催促。
//
// 确定性：后代的一切都由双亲身份键＋共同经历指纹经哈希派生，
// 同输入同结果、事件清单换个顺序结果不变；全程没有随机源。
// 只增不减（与 never_disappoint R2 同源）：经历不会因为日子久了
// 或隔很久没打开而失效——eligibilityAfterAbsence 把这条写死，
// 时间流逝不参与任何计算。
//
// 宪法红线在本模块写成结构：
//   - 后代对象只有白名单字段（CHILD_FIELDS），里面没有等级、
//     高下序位、标价、币点数任何一项；
//   - 导出面没有任何收费、加速、跳过门槛的入口——新成员是日子
//     换来的，日子买不到；
//   - 诞生文案与后代话术全量过 never_disappoint 禁词扫描，命中
//     即抛错不出句；诞生只讲庆祝与来历，不讲任何账。

const CHILD_FIELDS = Object.freeze(['cubId', 'petKey', 'nameHint',
  'parentKeys', 'parentNames', 'rosterFrom', 'formFrom', 'type',
  'subType', 'style', 'secondaryStyle', 'temper', 'quirk', 'axes',
  'appearance', 'inheritance', 'bornDate', 'bornReason', 'lines',
  'memoryEntryId'])
// 后代禁有字段：等级/序位/标价/币点类，专测逐个扫。
const FORBIDDEN_CHILD_FIELDS = Object.freeze(['level', 'exp', 'experience',
  'rarity', 'score', 'rank', 'price', 'coins', 'points', 'grade',
  'stage', 'hunger', 'satiety', 'moodScore', 'ssr', 'tier'])
const RULE = Object.freeze({ minTotal: 5, minKinds: 2, minCompanion: 2 })

function hash(text) {
  let h = 5381
  for (let i = 0; i < text.length; i++) h = (h * 33 + text.charCodeAt(i)) >>> 0
  return h
}
function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date)
    throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}

// —— 共同经历口径：与 life_stage 同源，只认三类既有事件 ——
function kindOf(event) {
  if (!event || typeof event !== 'object') return null
  const detailKind = event.detail && event.detail.kind
  if (detailKind === 'treasure' || event.kind === 'treasure') return 'treasure'
  if (detailKind === 'travel') return 'travel_return'
  if (event.type === 'bring' && !detailKind) return 'travel_return'
  if (event.type === 'link') return 'companion_outing'
  return null
}
function countSharedEvents(events) {
  const byKind = { treasure: 0, travel_return: 0, companion_outing: 0 }
  for (const e of events || []) {
    const k = kindOf(e)
    if (k) byKind[k]++
  }
  const total = byKind.treasure + byKind.travel_return + byKind.companion_outing
  const kindsPresent = Object.keys(byKind).filter(k => byKind[k] > 0).length
  return { total, byKind, kindsPresent }
}
// 经历指纹：只取类别＋日期＋来源键，与入参顺序无关。
function eventsFingerprint(events) {
  const keys = []
  for (const e of events || []) {
    const k = kindOf(e)
    if (!k) continue
    keys.push(k + '|' + (e.date || '') + '|' + (e.type || '') + '|' +
      ((e.detail && e.detail.kind) || e.kind || '') + '|' +
      (e.title || e.name || (e.detail && e.detail.name) || ''))
  }
  keys.sort()
  return hash(keys.join(';;')).toString(36)
}

function eligibilityFor({ events = [] } = {}) {
  const shared = countSharedEvents(events)
  const missing = []
  if (shared.total < RULE.minTotal)
    missing.push('共同经历还差 ' + (RULE.minTotal - shared.total) + ' 件')
  if (shared.kindsPresent < RULE.minKinds)
    missing.push('共同经历的种类还差 ' + (RULE.minKinds - shared.kindsPresent) + ' 类')
  if (shared.byKind.companion_outing < RULE.minCompanion)
    missing.push('一起结伴的经历还差 ' +
      (RULE.minCompanion - shared.byKind.companion_outing) + ' 件')
  return { eligible: missing.length === 0, total: shared.total,
    byKind: shared.byKind, kindsPresent: shared.kindsPresent, missing }
}
// 时间流逝不参与计算：隔多少天回来，资格原样。gapDays 只校验合法。
function eligibilityAfterAbsence(events, gapDays) {
  const gap = Number(gapDays)
  if (!Number.isFinite(gap) || gap < 0) throw new RangeError('gapDays 应为不小于 0 的数')
  return eligibilityFor({ events })
}

// —— 双亲档案：性格一律经 petPersona 正本取，不在本模块另立人格 ——
function parentProfile(parent) {
  if (!parent || !parent.petKey || !parent.rosterId)
    throw new TypeError('双亲都需要 petKey 与 rosterId')
  const profile = petPersona.assignmentFor(parent.rosterId, parent.personaType)
  if (!profile) throw new Error('无此宠物的人格档案：' + parent.rosterId)
  return { petKey: parent.petKey, rosterId: parent.rosterId,
    petName: parent.petName || '小家伙', profile,
    appearance: parent.appearance || null }
}

// —— 性格混合：四轴逐轴定，全程哈希确定性 ——
const AXES = Object.freeze([
  { letters: ['E', 'I'], label: '热闹与安静' },
  { letters: ['S', 'N'], label: '眼见与心想' },
  { letters: ['T', 'F'], label: '讲理与体贴' },
  { letters: ['J', 'P'], label: '有谱与随性' }
])
// 它自己的小性子池：不是双亲任何一边的脾气，是它自己长出来的。
const QUIRKS = Object.freeze([
  { habit: '睡前要把捡到的小物在窝边摆成一小排，摆完才肯躺下', note: '做事有自己的仪式感' },
  { habit: '说话说到一半会先笑一下，再把后半句慢慢说完', note: '快乐藏不住，先漏出来一点' },
  { habit: '喜欢把听来的话学着说一遍，语气像山谷里的回声', note: '学什么都快，学完还要自己加工' },
  { habit: '走路爱绕开地上的影子，绕完又回头看一眼', note: '好奇心重，什么都想看个究竟' },
  { habit: '高兴的时候耳朵先动，嘴还没跟上', note: '情绪都写在小动作上，藏不住' },
  { habit: '想事情时会把脸埋进爪子里，闷闷地先说一句给自己听', note: '有话先在心里过一遍，是个小思想家' },
  { habit: '爱收集圆圆的东西，攒在窝角，时不时拿出来数一数', note: '对圆满的东西没有抵抗力' },
  { habit: '听到歌声会轻轻跟着晃，晃着晃着就睡着了', note: '心大，挨着音乐就能安心' }
])
function mixPersona(a, b, seed) {
  const axes = []
  let type = ''
  AXES.forEach((axis, i) => {
    const la = a.profile.type[i], lb = b.profile.type[i]
    let letter, from
    if (la === lb) { letter = la; from = 'both' }
    else if (hash(seed + '|axis' + i) % 2 === 0) { letter = la; from = 'parentA' }
    else { letter = lb; from = 'parentB' }
    type += letter
    axes.push({ axis: axis.label, letters: axis.letters.join('/'),
      from, letter })
  })
  const persona = petPersona.getPersona(type)
  const quirk = QUIRKS[hash(seed + '|quirk') % QUIRKS.length]
  const styleA = a.profile.feedback.style, styleB = b.profile.feedback.style
  const style = persona.feedback.style
  const secondaryStyle = styleA === styleB ? null
    : (styleA === style ? styleB : styleA)
  return { type, axes, quirk, style, secondaryStyle,
    temper: persona.temper + '；又带点它自己的性子——' + quirk.note }
}

// —— 外形继承：父母没给外形时按 rosterId 从池里确定性取（接线方
//    可用真实外观覆盖）；继承逐特征定来源，另有一件它自己的。 ——
const COATS = Object.freeze(['奶油色', '橘白相间', '灰蓝色', '浅棕色',
  '雪白色', '蜜糖色', '墨黑色', '三花相间'])
const EARS = Object.freeze(['圆圆的小耳', '尖尖的三角耳', '垂下来的软耳',
  '耳尖带一撮小绒毛的耳'])
const TAILS = Object.freeze(['短短的圆尾巴', '长尾巴，尾尖带一圈浅色',
  '蓬蓬的一团尾巴', '细细的尾巴，高兴时轻轻摆'])
const MARKINGS = Object.freeze(['额头一道浅纹', '脸颊一点小痣',
  '背上一片云朵形的花纹', '四只爪子像踩了白雪'])
const ACCENTS = Object.freeze(['颈边一抹薄荷绿', '耳后一朵小花色',
  '尾巴根一圈暖黄色', '胸前一小片月白色'])
const OWN_MARKS = Object.freeze(['眼角一颗小小的星点', '鼻尖一点淡淡的粉',
  '笑起来左边有个小酒窝', '眉心一撮翘起的小毛'])
function defaultAppearance(rosterId) {
  const pickFrom = (pool, trait) => pool[hash(rosterId + '|look|' + trait) % pool.length]
  return { coat: pickFrom(COATS, 'coat'), ear: pickFrom(EARS, 'ear'),
    tail: pickFrom(TAILS, 'tail'), marking: pickFrom(MARKINGS, 'marking'),
    accent: pickFrom(ACCENTS, 'accent') }
}
const TRAIT_LABELS = Object.freeze({ coat: '毛色', ear: '耳朵', tail: '尾巴',
  marking: '花纹', accent: '点缀色' })
function inheritAppearance(a, b, seed) {
  const lookA = a.appearance || defaultAppearance(a.rosterId)
  const lookB = b.appearance || defaultAppearance(b.rosterId)
  const appearance = {}, inheritance = []
  for (const trait of ['coat', 'ear', 'tail', 'accent']) {
    const fromA = hash(seed + '|look|' + trait) % 2 === 0
    appearance[trait] = fromA ? lookA[trait] : lookB[trait]
    inheritance.push({ trait, label: TRAIT_LABELS[trait],
      from: fromA ? 'parentA' : 'parentB', detail: appearance[trait] })
  }
  // 花纹走相融：两边一样就照承，不一样就两边都带一点。
  if (lookA.marking === lookB.marking) {
    appearance.marking = lookA.marking
    inheritance.push({ trait: 'marking', label: TRAIT_LABELS.marking,
      from: 'both', detail: lookA.marking })
  } else {
    appearance.marking = lookA.marking + '，又带着' + lookB.marking + '的影子'
    inheritance.push({ trait: 'marking', label: TRAIT_LABELS.marking,
      from: 'blend', detail: appearance.marking })
  }
  const ownMark = OWN_MARKS[hash(seed + '|own') % OWN_MARKS.length]
  appearance.ownMark = ownMark
  inheritance.push({ trait: 'ownMark', label: '它自己的记号',
    from: 'own', detail: ownMark })
  const formFrom = hash(seed + '|form') % 2 === 0 ? a.rosterId : b.rosterId
  return { appearance, inheritance, formFrom }
}

// —— 后代话术：按它自己的风格现造三句（迎接/日常/安慰），句子里
//    带双亲的名字与它自己的小习惯——不抄双亲任何一句原话。 ——
const LINE_TEMPLATES = {
  '共情型': {
    greet: (c, a, b) => c.nameHint + '从' + a + '和' + b + '中间探出头，小声说：我来啦。以后难过的时候，先坐我旁边，咱们慢慢待一会儿。',
    daily: (c, a, b) => '今天' + c.nameHint + c.quirkHabit + '，还替' + a + '把晒太阳的位置留好了。',
    comfort: (c, a, b) => '你不用急着好起来。' + c.nameHint + '陪你坐着，云走得慢，我们也慢。' },
  '鼓励型': {
    greet: (c, a, b) => c.nameHint + '一睁眼就乐了：' + a + '在左边，' + b + '在右边，我在正中间——这日子，肯定有意思！',
    daily: (c, a, b) => '今天' + c.nameHint + c.quirkHabit + '，路过的小伙伴都被它逗笑了两个。',
    comfort: (c, a, b) => '别垂头啦！' + c.nameHint + '把今天的力气分你一半，剩下一半，咱们一起去找好吃的！' },
  '毒舌型': {
    greet: (c, a, b) => c.nameHint + '打量了一圈，点点头：' + a + '的稳重，' + b + '的机灵，我都看见了。放心，我青出于蓝的部分，先保密。',
    daily: (c, a, b) => '今天' + c.nameHint + c.quirkHabit + '。别问，问就是安排得明明白白。',
    comfort: (c, a, b) => '愁眉苦脸最耗电。听' + c.nameHint + '的：先喝水，再睡觉，烦心事排队等着，明天再说。' },
  '黏人型': {
    greet: (c, a, b) => c.nameHint + '左边蹭蹭' + a + '，右边蹭蹭' + b + '，然后宣布：从今天起，我有三倍的家了。',
    daily: (c, a, b) => '今天' + c.nameHint + c.quirkHabit + '，睡前还挨个跟' + a + '和' + b + '说了晚安。',
    comfort: (c, a, b) => '过来，挨着' + c.nameHint + '坐。你在的地方，就是最暖和的地方。' },
  '陪伴型': {
    greet: (c, a, b) => c.nameHint + '不多话，先把小垫子往' + a + '和' + b + '中间挪了挪：以后，我就睡这儿了。',
    daily: (c, a, b) => '今天' + c.nameHint + c.quirkHabit + '，手上忙着，耳朵一直听着家里的动静。',
    comfort: (c, a, b) => '不说漂亮话。' + c.nameHint + '就在旁边待着，你忙你的，我陪着，就是陪着。' },
  '讲理型': {
    greet: (c, a, b) => c.nameHint + '站得端端正正，先报到：我是' + a + '和' + b + '的孩子。规矩我慢慢学，日子咱们一起过。',
    daily: (c, a, b) => '今天' + c.nameHint + c.quirkHabit + '，做完还自己检查了一遍，整整齐齐。',
    comfort: (c, a, b) => '听' + c.nameHint + '的：第一，先坐下；第二，慢慢说；第三，今天的事，今天就放到这儿。' }
}
function linesFor(childBits, a, b) {
  const tpl = LINE_TEMPLATES[childBits.style] || LINE_TEMPLATES['陪伴型']
  const ctx = { nameHint: childBits.nameHint, quirkHabit: childBits.quirk.habit }
  return { greet: tpl.greet(ctx, a.petName, b.petName),
    daily: tpl.daily(ctx, a.petName, b.petName),
    comfort: tpl.comfort(ctx, a.petName, b.petName) }
}

function assertClean(text, what) {
  const hits = neverDisappoint.findForbidden(text)
  if (hits.length) throw new Error(what + '命中禁词：' + hits.join(','))
}

// —— 诞生：门槛过了才有这一步；返回后代＋诞生事件＋可入 memory
//    的事件记录（petlinkEntries 口径：{date, title, text}，经
//    memory.eventsFrom 沉淀为 type='link' 的共同经历）。 ——
function birth({ parentA, parentB, events = [], date } = {}) {
  dayNumber(date)
  const a = parentProfile(parentA), b = parentProfile(parentB)
  if (a.petKey === b.petKey) throw new Error('双亲不能是同一只宠物')
  const gate = eligibilityFor({ events })
  if (!gate.eligible) {
    const err = new Error('共同经历还没攒够：' + gate.missing.join('；'))
    err.missing = gate.missing
    throw err
  }
  const parentKeys = [a.petKey, b.petKey].sort()
  const seed = parentKeys.join('|') + '|' + eventsFingerprint(events)
  const cubId = 'cub_' + hash(seed).toString(36)
  const nameHint = a.petName.slice(0, 1) + b.petName.slice(0, 1) + '崽'
  const mixed = mixPersona(a, b, seed)
  const look = inheritAppearance(a, b, seed)
  const byKindText = '一起结伴 ' + gate.byKind.companion_outing + ' 回' +
    (gate.byKind.treasure ? '、一起收着宝物 ' + gate.byKind.treasure + ' 件' : '') +
    (gate.byKind.travel_return ? '、一起带回游历见闻 ' + gate.byKind.travel_return + ' 段' : '')
  const bornReason = a.petName + '和' + b.petName + byKindText +
    '——日子一起过得多了，家里就添了新成员'
  const lines = linesFor({ nameHint, style: mixed.style, quirk: mixed.quirk },
    a, b)
  const memoryEntry = { date, title: '家里添了新成员' + nameHint,
    text: a.petName + '和' + b.petName + '一起迎来了' + nameHint + '。' +
      bornReason + '。' + nameHint + '说：「' + lines.greet + '」' }
  const birthEvent = { id: 'birth_' + hash(seed + '|event').toString(36),
    date, kind: 'birth', cubId, parentKeys,
    parentNames: [a.petName, b.petName], reason: bornReason,
    summary: memoryEntry.text }
  const child = { cubId, petKey: 'pet_' + cubId, nameHint,
    parentKeys, parentNames: [a.petName, b.petName],
    rosterFrom: [a.rosterId, b.rosterId], formFrom: look.formFrom,
    type: mixed.type, subType: null, style: mixed.style,
    secondaryStyle: mixed.secondaryStyle, temper: mixed.temper,
    quirk: mixed.quirk, axes: mixed.axes, appearance: look.appearance,
    inheritance: look.inheritance, bornDate: date, bornReason,
    lines, memoryEntryId: birthEvent.id }
  // 出句前全量过禁词扫描：诞生文案、来历、后代三句话，命中不出。
  assertClean(bornReason, '诞生缘由')
  assertClean(memoryEntry.text, '诞生记录')
  for (const k of Object.keys(lines)) assertClean(lines[k], '后代话术')
  return { child, birthEvent, memoryEntry }
}

// —— 效果关小样：给一对双亲与一份够格的经历，跑出后代全貌。 ——
function runSample({ parentA, parentB, events, date } = {}) {
  const out = birth({ parentA, parentB, events, date })
  return { ...out, gate: eligibilityFor({ events }) }
}

const api = { CHILD_FIELDS, FORBIDDEN_CHILD_FIELDS, RULE,
  kindOf, countSharedEvents, eventsFingerprint, eligibilityFor,
  eligibilityAfterAbsence, mixPersona, inheritAppearance,
  defaultAppearance, birth, runSample }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).birth = api
})()
