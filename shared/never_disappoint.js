;(function () {
const commonJS = typeof module !== 'undefined' && module.exports

// 永不失望明文规则（B2 关系事件第二件）——产品合同正本。
//
// 明文规则（成文即合同，任何新机制/新文案先过这里，过不了不许上线）：
//   R1 永不饿死：宠物没有饥饿/饱食衰减数值；不喂食不会饿、不会瘦、
//      不会因此生病或离开。喂食是「一起吃点好的」，不是续命。
//   R2 不掉状态：宠物的成长阶段、亲近、收藏、记忆只增不减；时间流逝
//      与主人缺席都不是扣减项——没有任何计数器会因为「没来」变小、
//      清零或倒退。阶段由生命阶段新口径派生（shared/life_stage：相处
//      日子＋共同经历，经 advance 合段只往前合、已到段是地板），缺席
//      期间账本不变，阶段就不变，缺席回来也不许把已到的段拉回去。
//   R3 不摆脸色：宠物不对主人摆脸色、不失望、不委屈讨账；主人状态
//      不好或很久没来，它给的只有关心与想念，没有脸色与情绪勒索。
//      （宠物自己的状态卡是主人给自己记的状态，不是宠物对主人的脸色。）
//   R4 缺席归来只有想念没有账：隔多久回来都只庆祝＋想念；不报缺席
//      天数、不翻缺席账、不要求补做、不拿「等了多久」计量感情。
//      缺席天数只许用于内部编排（如 comeback 决定要不要给生活小结），
//      永不出现在给主人看的文案里。
//   R5 收费与惩罚无关：情感动作（聊天/喂食/结伴/记忆）不进付费墙、
//      不插广告（B2 第四件商业化红线与本规则同源，paywall.js 守执行）。
//
// 本模块是执行件，不只是宣言：
//   FORBIDDEN_WORDS / FORBIDDEN_PATTERNS —— 全线禁词表唯一正本，
//     memory.js 的 GUILT_WORDS 由此并入（保留其原 14 词在前）；
//   findForbidden(text) —— 运行时与测试共用的扫描器；
//   welcomeBack({petName}) —— 归来文案唯一口径：只庆祝＋想念，
//     入参故意不收 gapDays，想报账也报不出来；
//   settleAbsence(snapshot, gapDays) —— 缺席结算唯一口径：无论隔
//     多少天，阶段/点数/天数/收藏数与一切数值字段逐值不变，只多
//     一个 welcomed 标记；任何未来的衰减提案都必须先改这里并过专测。

const RULES = Object.freeze([
  { id: 'never_starve', text: '永不饿死：没有饥饿衰减，不喂不会饿、不会瘦、不会离开' },
  { id: 'never_decay', text: '不掉状态：成长、亲近、收藏、记忆只增不减，缺席不是扣减项' },
  { id: 'never_disappointed', text: '不摆脸色：不失望、不委屈讨账、不拿脸色对主人' },
  { id: 'return_no_ledger', text: '缺席归来只有想念没有账：只庆祝，不报缺席天数、不要求补做' },
  { id: 'no_paywall_on_love', text: '情感动作不进付费墙、不插广告，收费只卖更多/更好看' }
])

// 禁词表：前 14 词与 memory.GUILT_WORDS 原表逐字一致（同源），其后为
// 本件审查新增——记账式（一起算：把想念当账算）、讨账式（等了多久）、
// 惩罚式（掉级/饿死了）与脸色式（摆脸色/失望透了）。亲昵等待类说法
// （等你半天/终于来啦）不在此表：它们是日常迎接的欢喜话、不是缺席
// 讨账，审查清单里逐项登记定性，不靠词表一刀切（见 DONE 审查全表）。
const FORBIDDEN_WORDS = Object.freeze([
  '你没来', '没来看我', '缺席', '断签', '清零', '惩罚',
  '怎么才来', '好久没', '你忘了', '补签', '扣分', '错过', '等了好久', '不见了',
  '等了多久', '一起算', '摆脸色', '失望透了', '你太让我失望',
  '掉级', '饿死了', '不理你了', '生你的气'
])
// 模式禁令：词表列不全的变体靠模式兜底——「N 天没（来/看/上线）」是
// 缺席计量、「好久没来」类同义改写、连续计数归零的展示说法。
const FORBIDDEN_PATTERNS = Object.freeze([
  { id: 'absence_days', re: /\d+\s*天没(来|看|上线|出现)/ },
  { id: 'long_absence', re: /好久没(来|看我|上线)/ },
  { id: 'waited_duration', re: /等了(好久|好几天|\d+\s*天)/ },
  { id: 'streak_reset_copy', re: /连续(记录|登录|陪伴).{0,6}(中断|归零|清零|没了)/ }
])

function findForbidden(text) {
  if (typeof text !== 'string' || !text) return []
  const hits = []
  for (const w of FORBIDDEN_WORDS) if (text.includes(w)) hits.push(w)
  for (const p of FORBIDDEN_PATTERNS) if (p.re.test(text)) hits.push(p.id)
  return hits
}
function isClean(text) { return findForbidden(text).length === 0 }

// 归来文案唯一口径。故意不收 gapDays：庆祝与想念不需要知道隔了几天。
function welcomeBack({ petName } = {}) {
  const name = petName || '它'
  return name + '一听见你回来，眼睛一下亮了——想你啦。今天又能一起过日子了，慢慢来，我陪你把今天过好。'
}

// 缺席结算唯一口径：快照逐值不变（数值/阶段/收藏全保留），只打迎接标记。
// gapDays 只用于校验入参合法，不参与任何扣减——写死在这里，谁要加
// 衰减，先改本函数并让专测红起来。
function settleAbsence(snapshot, gapDays) {
  if (!snapshot || typeof snapshot !== 'object') throw new TypeError('缺席结算需要宠物快照')
  const gap = Number(gapDays)
  if (!Number.isFinite(gap) || gap < 0) throw new RangeError('gapDays 应为不小于 0 的数')
  return { ...snapshot, welcomed: true, absenceCharged: false }
}

const api = { RULES, FORBIDDEN_WORDS, FORBIDDEN_PATTERNS, findForbidden, isClean, welcomeBack, settleAbsence }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).neverDisappoint = api
})()
