;(function () {
const commonJS = typeof module !== 'undefined' && module.exports

// 状态卡卡面固定要素的唯一口径正本 (GAP #11)。
// 娱乐提示沿用结果页/法律页现行免责原文 (web/app.js disclaimer), 一字不改;
// web/cards.js 与 tools/compose_scene_card.py 各自内嵌同一字符串, 由
// tests/card_privacy_funstats.test.js 逐字断言三处一致, 不许单边改文案。
const ENTERTAINMENT_NOTICE = '本产品仅用于娱乐、情绪表达和状态记录，不构成医疗诊断、治疗建议或健康风险评估；如持续不适请咨询专业医生。'

// 小程序码位: 固定位置预留。配置里有码图时渲染码图; 无码图时只渲染占位
// (宠物小图 + 引导字样), 不许伪造真码。
const QR_PLACEHOLDER_TEXT = '扫码看 TA 今天的状态'
const CARD_CONFIG = { miniProgramCodeImage: '' }

function codeSlot(config = {}) {
  const src = typeof config.miniProgramCodeImage === 'string' && config.miniProgramCodeImage
    ? config.miniProgramCodeImage
    : (typeof CARD_CONFIG.miniProgramCodeImage === 'string' ? CARD_CONFIG.miniProgramCodeImage : '')
  return src ? { mode: 'image', src } : { mode: 'placeholder', text: QR_PLACEHOLDER_TEXT }
}

const api = { ENTERTAINMENT_NOTICE, QR_PLACEHOLDER_TEXT, CARD_CONFIG, codeSlot }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).cardMeta = api
})()
