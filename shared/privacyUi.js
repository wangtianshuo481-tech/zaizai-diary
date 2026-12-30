;(function () {
const commonJS = typeof module !== 'undefined' && module.exports

// 隐私开关 UI 与数据层 privacy 字段的一一对应正本 (GAP #20/#13/#15)。
// 数据层字段以 shared/store.js createUser 的 privacy 为准:
//   visibility / friendIds / showOnWall / allowInteraction / joinRanking / savePhoto
// 本模块新增同层字段 (store.setPrivacy 为通用合并, 无需改数据层):
//   joinFunStats (参与趣味统计) / allowPat / allowGift / allowMessage (互动子项)
// 口径红线: joinRanking 恒 false — normalize/applyPatch 强制写回 false, UI 不提供开关。
const VISIBILITIES = ['private', 'friends', 'partial']
const VISIBILITY_LABELS = ['仅自己', '全部好友', '部分好友']

function normalizePrivacy(privacy = {}) {
  const p = privacy && typeof privacy === 'object' ? privacy : {}
  return {
    visibility: VISIBILITIES.includes(p.visibility) ? p.visibility : 'private',
    friendIds: Array.isArray(p.friendIds) ? [...p.friendIds] : [],
    showOnWall: p.showOnWall === true,
    allowInteraction: p.allowInteraction === true,
    allowPat: p.allowPat === true,
    allowGift: p.allowGift === true,
    allowMessage: p.allowMessage === true,
    joinFunStats: p.joinFunStats === true,
    joinRanking: false,
    savePhoto: p.savePhoto === true
  }
}

// 每一项 UI 控件 <-> 一个 patch 来源。field 为数据层字段名;
// 无 field 的复合项 (public) 用 get/patch 在 visibility 上读写, 不另造字段。
const CONTROLS = [
  { id: 'public', label: '公开我的状态', kind: 'switch',
    get: p => p.visibility !== 'private',
    patch: value => ({ visibility: value ? 'friends' : 'private' }) },
  { id: 'visibility', label: '可见范围', kind: 'picker', field: 'visibility',
    options: VISIBILITIES, labels: VISIBILITY_LABELS },
  { id: 'friendIds', label: '部分好友名单', kind: 'checkboxes', field: 'friendIds',
    visibleWhen: p => p.visibility === 'partial' },
  { id: 'showOnWall', label: '参与好友墙', kind: 'switch', field: 'showOnWall' },
  { id: 'joinFunStats', label: '参与趣味统计', kind: 'switch', field: 'joinFunStats',
    note: '只统计状态分布, 永不排名' },
  { id: 'allowInteraction', label: '允许互动', kind: 'switch', field: 'allowInteraction' },
  { id: 'allowPat', label: '允许拍一拍', kind: 'switch', field: 'allowPat', group: 'allowInteraction' },
  { id: 'allowGift', label: '允许赠礼', kind: 'switch', field: 'allowGift', group: 'allowInteraction' },
  { id: 'allowMessage', label: '允许留言', kind: 'switch', field: 'allowMessage', group: 'allowInteraction' },
  { id: 'savePhoto', label: '照片保存', kind: 'switch', field: 'savePhoto',
    disabled: true, note: '照片功能停放中, 暂不可用' },
  { id: 'deleteHistory', label: '删除历史记录', kind: 'link', href: '/pages/history/history' }
]

function controlById(id) {
  const control = CONTROLS.find(c => c.id === id)
  if (!control) throw new RangeError('未知隐私控件: ' + id)
  return control
}

// UI 事件 -> 数据层 patch。改完即由调用端 store.setPrivacy(patch) 生效。
function patchFor(id, value) {
  const control = controlById(id)
  if (control.disabled) throw new Error(control.label + '暂不可用')
  if (control.kind === 'link') return null
  if (control.patch) return control.patch(value === true)
  if (control.kind === 'picker') {
    const next = control.options[value]
    if (!next) throw new RangeError('无效的可见范围')
    return { [control.field]: next }
  }
  if (control.kind === 'checkboxes') {
    if (!Array.isArray(value)) throw new TypeError('好友名单须为数组')
    return { [control.field]: [...value] }
  }
  return { [control.field]: value === true }
}

function valueFor(id, privacy) {
  const control = controlById(id)
  const p = normalizePrivacy(privacy)
  if (control.get) return control.get(p)
  if (control.kind === 'picker') return control.options.indexOf(p[control.field])
  if (control.field) return p[control.field]
  return null
}

function applyPatch(privacy, patch) {
  return normalizePrivacy({ ...normalizePrivacy(privacy), ...(patch || {}) })
}

// 互动总开关关掉时子项一律不生效; 子项未单独开时也不生效。
function interactionAllowed(privacy, kind) {
  const p = normalizePrivacy(privacy)
  if (!p.allowInteraction) return false
  if (kind === 'pat') return p.allowPat
  if (kind === 'gift') return p.allowGift
  if (kind === 'message') return p.allowMessage
  return true
}

const api = { VISIBILITIES, VISIBILITY_LABELS, CONTROLS, normalizePrivacy, patchFor, valueFor, applyPatch, interactionAllowed }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).privacyUi = api
})()
