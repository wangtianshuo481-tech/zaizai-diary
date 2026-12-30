;(function () {
const commonJS = typeof module !== 'undefined' && module.exports

// 商业化红线（B2 关系事件第四件）——执行正本。
// 成文正本：docs/SPEC_V3.md §9.4《商业化红线》；与 shared/never_disappoint.js
// R5（no_paywall_on_love）同源互引：R5 是宠物侧合同，本模块是付费墙侧执行。
//
// 红线一句话：收费只卖「更多 / 更好看」——更多角色、更多外观与配色、
// 更多场景、做好的成品内容；情感动作永不进付费墙。
const REDLINE = Object.freeze({
  sellOnly: Object.freeze(['更多角色', '更多外观', '更多场景', '成品内容']),
  text: '收费只卖更多/更好看；情感动作永不进付费墙、不许限额换收费、不插广告'
})

// 情感动作清单（逐项对应一个付费墙禁区 zone）：
//   chat 聊天 / feed 喂食 / play 陪玩 / companion 结伴（共养与好友宠物结伴）/
//   memory 记忆容量 / treasure 宝物 / comeback 回归欢迎。
// 这七项不许收费、不许设「免费额度用完再收费」式限额、不许插广告。
const EMOTIONAL_ACTIONS = Object.freeze([
  { id: 'chat', zone: 'chat', name: '聊天' },
  { id: 'feed', zone: 'feed', name: '喂食' },
  { id: 'play', zone: 'play', name: '陪玩' },
  { id: 'companion', zone: 'companion', name: '结伴' },
  { id: 'memory', zone: 'memory', name: '记忆容量' },
  { id: 'treasure', zone: 'treasure', name: '宝物' },
  { id: 'comeback', zone: 'comeback', name: '回归欢迎' }
])

const ZONES = Object.freeze({
  allowed: Object.freeze(['avatar', 'shop']),
  forbidden: Object.freeze(['record', 'save', 'responses', 'library',
    ...EMOTIONAL_ACTIONS.map(a => a.zone)])
})

function canShowPaywall(zone) {
  if (ZONES.allowed.includes(zone)) return true
  if (ZONES.forbidden.includes(zone)) return false
  throw new Error('未知付费墙区域')
}

function isEmotionalAction(idOrZone) {
  return EMOTIONAL_ACTIONS.some(a => a.id === idOrZone || a.zone === idOrZone)
}

// 记录状态、保存出卡、看回应、表情库四区与七项情感动作区出现付费弹窗、
// 付费拦截或「限额换收费」即违规。guard 是运行时钉子，回归测试另有静态扫描。
function guardPaywall(zone, analytics) {
  if (canShowPaywall(zone)) return true
  if (analytics) analytics.track('paywall_blocked_exposure', { zone })
  return false
}

const api = { ZONES, REDLINE, EMOTIONAL_ACTIONS, canShowPaywall, guardPaywall, isEmotionalAction }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).paywall = api
})()
