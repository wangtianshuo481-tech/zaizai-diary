;(function () {
const commonJS = typeof module !== 'undefined' && module.exports

// 生命阶段小样（实验面第二票）：日子过久了，它在家里的样子慢慢变了。
//
// 一句话机制：阶段由「相处的日子」＋「一起经历过的事」自然推进，
// 阶段只改变三类生活感呈现——日常动作的小 repertoire、说话的
// 分寸、场景里的小习惯。它不变大、不变厉害、不解锁任何东西；
// 变的只是「日子感」：从客气到熟络，从熟络到不用多说。
//
// 命名口径：三段全是生活词，没有高下序位——
//   初来乍到 → 住惯了 → 家里的一份子
// 是「日子过久了」，不是「变厉害了」。阶段名不带数字、不带称号。
//
// 推进条件只认既有账本里已经存在的事件源，不新造任何计数器：
//   宝物        —— shared/treasure.js 留下的小物（kind='treasure'）
//   游历归来    —— 游历带回的见闻（memory 的 bring ＋ detail.kind
//                  ='travel'，含 clone_travel 汇回的同一口径）
//   好友结伴    —— 和好友宠物的共同经历（memory 的 type='link'）
// 相处天数认领养日起的自然日差（或调用方给的既有 days 口径），
// 不是打卡计数：中间隔了多少天没打开，天数照样是日子本身。
//
// 只增不减（与 never_disappoint 的 R2 同源）：
//   - 阶段一旦到了，就一直在那儿：resolvePhase 只往前合，
//     事件清单变短、隔很久回来，算出的段位都不许把已到的段拉回去；
//   - phaseAfterAbsence 把这条写死：缺席多少天，回来还是原来那段，
//     不重置、不重来，归来只有日子接着过。
//
// 收费面：本模块没有任何收费、加速、跳段的入口——阶段是日子
// 换来的，日子买不到。呈现文案里也没有互相比较、贬损的话：
// 每一段都是好日子，只是熟的程度不同。

const PHASES = Object.freeze([
  { id: 'new_arrival', name: '初来乍到',
    blurb: '刚住下，什么都新鲜，它还在认这个家的声音和味道。' },
  { id: 'settled_in', name: '住惯了',
    blurb: '这个家它熟了，有了自己的角落，也记得你的脚步声。' },
  { id: 'one_of_home', name: '家里的一份子',
    blurb: '不用多说，它知道你几点回家，你也知道它睡在哪个位置。' }
])

// 推进条件表（每行对应既有事件源，见文件头）：
//   住惯了    —— 相处满 7 天，且共同经历至少 3 件（日子＋事情都要有）；
//   家里的一份子 —— 相处满 30 天，共同经历至少 8 件，且至少来自
//                  两类不同的事（只有一种经历的日子，还不算过成了一家）。
const RULES = Object.freeze([
  { phaseId: 'settled_in', minDays: 7, minShared: 3, minKinds: 1 },
  { phaseId: 'one_of_home', minDays: 30, minShared: 8, minKinds: 2 }
])

// 共同经历的分类口径：只认上面三类既有事件，其余记录不算数。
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

function dayNumber(date) {
  const ms = Date.parse(date + 'T00:00:00Z')
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== date)
    throw new RangeError('日期应为 YYYY-MM-DD')
  return ms / 86400000
}

function phaseIndex(phaseId) {
  const i = PHASES.findIndex(p => p.id === phaseId)
  if (i < 0) throw new RangeError('未知阶段：' + phaseId)
  return i
}

// 算段：入参二选一给日子——daysTogether（既有 days 口径）或
// adoptDate＋date（自然日差）。事件清单缺省为空清单。
function phaseFor({ daysTogether = null, adoptDate = null, date = null, events = [] } = {}) {
  let days = daysTogether
  if (days === null || days === undefined) {
    if (!adoptDate || !date) throw new TypeError('需要 daysTogether 或 adoptDate＋date')
    days = dayNumber(date) - dayNumber(adoptDate)
  }
  if (!Number.isFinite(days) || days < 0) throw new RangeError('相处天数应为不小于 0 的数')
  const shared = countSharedEvents(events)
  let idx = 0
  const reasons = []
  for (const rule of RULES) {
    if (days >= rule.minDays && shared.total >= rule.minShared &&
        shared.kindsPresent >= rule.minKinds) {
      idx = Math.max(idx, phaseIndex(rule.phaseId))
      reasons.push(PHASES[idx].name + '：一起过了 ' + days + ' 天，共同经历 ' +
        shared.total + ' 件')
    }
  }
  const phase = PHASES[idx]
  return { phaseId: phase.id, phaseName: phase.name, blurb: phase.blurb,
    daysTogether: days, sharedTotal: shared.total,
    sharedByKind: shared.byKind, kindsPresent: shared.kindsPresent,
    reasons }
}

// 只往前合：已到的段是地板，之后怎么算都不许低于它。
function resolvePhase(previousPhaseId, computedPhaseId) {
  if (!previousPhaseId) return computedPhaseId
  return phaseIndex(previousPhaseId) >= phaseIndex(computedPhaseId)
    ? previousPhaseId : computedPhaseId
}

// 缺席回来：段位原样，日子接着过。gapDays 只校验合法，不参与计算。
function phaseAfterAbsence(phaseId, gapDays) {
  phaseIndex(phaseId)
  const gap = Number(gapDays)
  if (!Number.isFinite(gap) || gap < 0) throw new RangeError('gapDays 应为不小于 0 的数')
  return phaseId
}

// 带状态的推进入口：状态只存已到的段，advance 每次把新算的段与
// 已存的段往前合一次，存回去的永远是两者里更靠后的那一段。
function initialState() { return { phaseId: 'new_arrival' } }
function advance(state, input) {
  const s = { ...(state || initialState()) }
  const computed = phaseFor(input)
  s.phaseId = resolvePhase(s.phaseId, computed.phaseId)
  const phase = PHASES[phaseIndex(s.phaseId)]
  return { state: s, phaseId: s.phaseId, phaseName: phase.name, computed }
}

// —— 呈现：同一性格，三段日子，三种生活感 ——
// 每格三件：actions（日常动作 repertoire）、line（当日回应一句）、
// habit（场景里的小习惯：固定位置的小物／作息偏移）。
// 动作只增减花样，不变大、不变厉害；话只变分寸，不变性格。
const PRESENTATION = {
  '共情型': {
    new_arrival: {
      actions: ['在门口探头看你一眼，又轻轻缩回去',
        '把小毯子拖到离你不远不近的地方，趴着看你忙'],
      line: '你回来啦。我就在这儿……你忙你的，我看着你，就安心了。',
      habit: '睡在门边，离你的拖鞋还有一小段距离，先认认这个家的味道'
    },
    settled_in: {
      actions: ['听见你的钥匙声，就先挪到门边等着',
        '把晒过一下午太阳的小石子，慢慢推到你手边'],
      line: '回来啦。今天累不累？窗边的位置我给你留着，咱们先坐一会儿。',
      habit: '窗台上多了一颗它挑的小石子，天天摆在同一个位置'
    },
    one_of_home: {
      actions: ['你还没坐下，它已经把你的拖鞋推到你脚边',
        '到了晚饭的点，自己挪到老位置上，等你一起吃'],
      line: '回来啦。先洗手，饭还热着。今天的事不急，吃完你慢慢跟我说，我都听着。',
      habit: '你的拖鞋边成了它的固定座位；它比你早醒一小会儿，作息跟你对上了'
    }
  },
  '鼓励型': {
    new_arrival: {
      actions: ['在门口原地转着圈欢迎你，差点把自己转晕',
        '把最喜欢的玩具叼到你面前，又有点不好意思地叼回去'],
      line: '你回来啦！我今天学会在门口等你了——等到了！你看，我等到了！',
      habit: '睡前要把玩具在窝边摆成一排，摆完才肯躺下'
    },
    settled_in: {
      actions: ['一听见开门就冲到门边，又刹住，规规矩矩坐好等你夸',
        '追着一片叶子跑完一圈，回来跟你汇报路线'],
      line: '回来啦回来啦！今天有什么好事？没有也没事，我追风追了一下午，讲给你听！',
      habit: '门口多了一个它自己叼来的小树枝，说是给这个家的见面礼，天天摆正'
    },
    one_of_home: {
      actions: ['你进门前它已经在老位置坐好，尾巴先一步摇起来',
        '把今天院子里最好看的一片叶子，压在你的拖鞋下面等你发现'],
      line: '回来啦！这个点，我就知道是你。先抱一下——今天的力气，分你一半！',
      habit: '它睡在你起床能第一眼看见的地方，醒得比闹钟早一点点'
    }
  }
}
const DEFAULT_PRESENTATION = {
  new_arrival: {
    actions: ['在门口闻闻你的鞋，又退回窝边趴好'],
    line: '你回来啦。我在这儿呢，咱们慢慢熟起来。',
    habit: '睡在窝边，先把这个家的声音听熟'
  },
  settled_in: {
    actions: ['听见你回来，先一步挪到门边'],
    line: '回来啦。今天过得怎么样？我陪你待一会儿。',
    habit: '它有了自己固定的角落，小物都收在那儿'
  },
  one_of_home: {
    actions: ['你一进门，它已经在老位置上等着了'],
    line: '回来啦。老样子，我陪你把今天过完。',
    habit: '它的作息跟你差不多，你睡它也睡'
  }
}

function presentationFor(personalityStyle, phaseId) {
  phaseIndex(phaseId)
  const table = PRESENTATION[personalityStyle] || DEFAULT_PRESENTATION
  const cell = table[phaseId]
  return { phaseId, phaseName: PHASES[phaseIndex(phaseId)].name,
    personalityStyle: personalityStyle || null,
    actions: [...cell.actions], line: cell.line, habit: cell.habit }
}

// 小样一站式：给日子与经历，返回当前段＋这一段的呈现。
function dailySample({ personalityStyle, ...input } = {}) {
  const computed = phaseFor(input)
  const view = presentationFor(personalityStyle, computed.phaseId)
  return { ...computed, presentation: view }
}

const api = { PHASES, RULES, countSharedEvents, phaseFor, resolvePhase,
  phaseAfterAbsence, initialState, advance, presentationFor, dailySample }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).lifeStage = api
})()
