;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const { states } = commonJS ? require('./states') : globalThis.DailyAvatar.states

// 照片生成适配层（主创建路径）。真实图像 API 未接入时用 demo 实现跑通全流程；
// 接入真实服务时只替换 provider.generateMaster / generateVariant，接口不变。
const API_CONFIG = {
  provider: '',            // TODO: 真实图像生成服务商（如自建管线），接入时填
  endpoint: '',            // TODO: 服务端生成接口地址（key 只放服务端/云函数，绝不进前端包）
  apiKey: '',              // TODO: 仅服务端环境变量注入，前端恒为空
  configured: false
}

const CONSENT_TEXT = '我同意上传这张照片用于生成我的卡通形象。原图仅用于本次生成，生成完成后立即删除，不用于训练、不转让给第三方。生成结果归我所有。'
const DELETE_NOTICE = '原图已删除：生成完成后即从临时区清除，未保存、未用于训练。'

// demo 实现的产出（早安演示账号同款素材）：master + 已生成的 4 个状态，其余状态回退 master。
const DEMO_DIR = 'photo_demo'
const DEMO_PACK = {
  master: DEMO_DIR + '/master.jpg',
  states: {
    happy: DEMO_DIR + '/happy.jpg',
    tired: DEMO_DIR + '/tired.jpg',
    quiet: DEMO_DIR + '/quiet.jpg',
    goodnight: DEMO_DIR + '/goodnight.jpg'
  }
}

let seq = 0
function createTask(photoRef, { consent } = {}) {
  if (!consent) throw new Error('需要先勾选照片使用同意')
  if (!photoRef) throw new Error('缺少照片')
  return {
    id: 'g' + (++seq) + '-' + Date.now().toString(36),
    status: 'queued',           // queued → master → pack → done / failed
    progress: 0,
    stepLabel: '排队中',
    photoRef,                    // 只进临时区引用，不落持久存储
    master: null,
    pack: null,
    freeRegensLeft: 1,           // 首次生成不像可免费重做 1 次（质量门，VERDICT 裁定1）
    photoDeleted: false,
    deleteReceipt: null,
    createdAt: new Date().toISOString()
  }
}

// 确定性推进一格（Web 用定时器逐格调用并渲染进度；测试直接推进到 done）。
function advanceTask(task) {
  if (task.status === 'done' || task.status === 'failed') return task
  if (task.status === 'queued') {
    task.status = 'master'; task.progress = 30; task.stepLabel = '正在生成你的卡通主形象'
  } else if (task.status === 'master') {
    task.master = DEMO_PACK.master
    task.status = 'pack'; task.progress = 65; task.stepLabel = '正在生成整套状态图（8 种）'
  } else if (task.status === 'pack') {
    task.pack = generateStatePack(task.master)
    task.status = 'done'; task.progress = 100; task.stepLabel = '生成完成'
    // 隐私从严：任务完成即删原图，只留删除回执（时间 + 状态），原图引用清空。
    task.photoDeleted = true
    task.deleteReceipt = { deleted: true, deletedAt: new Date().toISOString(), note: DELETE_NOTICE }
    task.photoRef = null
  }
  return task
}

function runTask(photoRef, opts) {
  const task = createTask(photoRef, opts)
  while (task.status !== 'done') advanceTask(task)
  return task
}

// 以 master 为身份参考生成整套状态包：8 状态全覆盖，demo 缺失状态回退 master 并标 fallback。
function generateStatePack(master) {
  if (!master) throw new Error('缺少主形象')
  const pack = {}
  for (const s of states) {
    pack[s.id] = DEMO_PACK.states[s.id]
      ? { src: DEMO_PACK.states[s.id], fallback: false }
      : { src: master, fallback: true }
  }
  return pack
}

// 免费重做（不像本人时）：额度内重置任务，额度用完走商店「重生成/新风格包」。
function regenTask(task) {
  if (task.freeRegensLeft <= 0) throw new Error('免费重做次数已用完，可在商店购买重生成/新风格包')
  const fresh = createTask('regen', { consent: true })
  fresh.freeRegensLeft = task.freeRegensLeft - 1
  while (fresh.status !== 'done') advanceTask(fresh)
  fresh.freeRegensLeft = task.freeRegensLeft - 1
  return fresh
}

// —— Provider 适配层（2026-12-31 WAVE_DEPLOY）：通道一的生成可切换 provider。
// 默认 demo（同步本地产出，接口不变）；pollinations 为免凭据、免付费的真实
// 远程生成（2026-12-31 实测：image.pollinations.ai 返回真 JPEG 512×512，
// 无需 key）。远程 provider 只产出主图 URL（浏览器 <img> 直载），不改变任务
// 管线与审美门签名；远程失败由调用方如实回退 demo 并标注来源，不冒充。
// 注意：pollinations 为第三方免费公共服务，稳定性与右下角水印不由平台
// 保证，页面口径必须如实标注生成来源（见 web/submit.js 的来源标签）。
const POLLINATIONS_BASE = 'https://image.pollinations.ai/prompt/'
function pollinationsPrompt(idea) {
  const base = 'cute round plush pet toy, soft matte 3d render, cream and warm pastel colors, big glossy eyes, tiny blush, soft studio lighting, plain warm background, no text, no legs, no feet'
  const extra = String(idea || '').trim()
  return extra ? base + ', inspired by: ' + extra.slice(0, 120) : base
}
function pollinationsUrl(idea, seed) {
  const s = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) % 100000 : 7
  return POLLINATIONS_BASE + encodeURIComponent(pollinationsPrompt(idea)) + '?width=512&height=512&seed=' + s + '&nologo=true'
}
const PROVIDERS = {
  demo: { id: 'demo', kind: 'local', credentialFree: true, label: '演示产出（demo）', remote: false },
  pollinations: { id: 'pollinations', kind: 'remote', credentialFree: true, label: '真实生成 · Pollinations（免费公共服务）', remote: true, buildMasterUrl: pollinationsUrl }
}
function activeProvider() {
  return PROVIDERS[API_CONFIG.provider] || PROVIDERS.demo
}
function setProvider(id) {
  if (id && !PROVIDERS[id]) throw new Error('未知生成 provider：' + id)
  API_CONFIG.provider = id || ''
  API_CONFIG.configured = activeProvider().remote === true
  return activeProvider()
}
// 远程生成一张主图：只返回 URL（加载成败由浏览器侧 Image 预载判定）。
function remoteMasterUrl(idea, seed) {
  const p = activeProvider()
  if (!p.remote) throw new Error('当前 provider 不是远程生成：' + p.id)
  return p.buildMasterUrl(idea, seed)
}

const api = { API_CONFIG, CONSENT_TEXT, DELETE_NOTICE, DEMO_PACK, createTask, advanceTask, runTask, generateStatePack, regenTask, PROVIDERS, activeProvider, setProvider, remoteMasterUrl, pollinationsUrl }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).photoGen = api
})()
