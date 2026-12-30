;(function () {
  // REBUILD_SPEC §1、assets/rabbit/MANIFEST.json rebuild-1。路径相对兔资产根目录。
  const WEB_ROOT = '../assets/rabbit/'
  const MINI_ROOT = '/assets/rabbit/'
  const webPath = file => WEB_ROOT + file
  // 资源基址开关(性能波):默认 '' 走包内本地路径;小程序包体装不下全量资产,
  // 上线形态由 app.js 从 config.assetBase 注入云存储前缀,miniPath 改走远程按需拉取。
  let ASSET_BASE = ''
  const setAssetBase = base => { ASSET_BASE = String(base || '').replace(/\/+$/, '') }
  const miniPath = file => ASSET_BASE ? ASSET_BASE + '/rabbit/' + file : MINI_ROOT + file
  const full = 'masters/base_full.png'
  const head = 'masters/base_head.png'
  const idle = {
    gif: 'idle/idle.gif', body: 'idle/body_layer.png', blink: 'idle/blink_layer.png', ear: 'idle/ear_layer.png'
  }
  const params = {
    breath_cycle_ms: 4000, breath_jitter_pct: 15, breath_in_out: '40:60', breath_amplitude_pct: 1,
    blink_ms: { close: 110, hold: 30, open: 190 }, blink_interval_ms: [3000, 4000],
    lower_lid_participation_pct: 15, follow_delay_ms: 90, eye_before_head_ms: 50,
    poke_first_feedback_ms_max: 100, squash_ms: 270, squash_sy: 0.98, squash_sx: 1.0204,
    state_transition_ms: 200, micro_pool: 6, micro_interval_s: [6, 20], gravity_interval_s: [3, 8]
  }
  // idle/layers.json 中未重复写入 MANIFEST 的通道参数。
  const follow = { angle_deg_max: 2, overshoot: 'settle 2-3 frames', gaze_hold_ms: [200, 800], saccade_ms: [20, 80] }

  function asset(group, id, name) {
    const dir = group + '/' + id + '/'
    return { id, name, master: 'masters/' + id + '.png', vertex: dir + 'vertex.png', gif: dir + 'anim.gif' }
  }
  // §2 聊天出口。透明边缘的白描边不适用于本批不透明奶油底。
  const whiteOutline = { applicable:false, reason:'不适用，本批为不透明奶油底，没有透明边缘。' }
  const manifest = typeof module !== 'undefined' && module.exports
    ? require('./stickerManifest') : globalThis.DailyAvatar.stickerManifest
  const fxExports = manifest.fx_exports
  function gifCheck(entry) {
    const spec = manifest.gif_spec
    const [width, height] = entry.gif_size
    const loop = entry.gif_loop === 0
    const fits = entry.gif_bytes <= spec.max_bytes
    const passed = width === spec.size[0] && height === spec.size[1] && loop && fits
    return {
      passed, size:entry.gif_size, bytes:entry.gif_bytes, loop, frames:entry.gif_frames,
      dimensions:width + '×' + height + ' · ' + (loop ? '循环' : '未确认循环'),
      weight:(entry.gif_bytes / 1024).toFixed(1) + ' KB ' + (fits ? '≤' : '>') + ' ' + spec.max_bytes / 1024 + ' KB',
      label:passed ? '自检通过' : '自检未通过'
    }
  }
  const expressions = [
    ['agree', '好的/收到'],
    ['greeting', '打招呼/我来了'],
    ['thanks', '合十/谢谢拜托'],
    ['comfort_give', '拥抱/我陪你'],
    ['confused', '疑问/没听懂'],
    ['embarrassed', '尴尬/不好意思'],
    ['dismissive', '敷衍/嗯嗯'],
    ['comfort_seek', '可怜/求抱抱'],
    ['applause', '鼓掌/拍手叫好'],
    ['fist_salute', '抱拳/谢谢失敬'],
    ['celebrate', '庆祝/一起庆祝'],
    ['proud', '得意/夸我'],
    ['cheer_on', '加油/给你打气'],
    ['goodnight', '晚安/我撤了'],
    ['lieflat', '躺平/今天到这'],
    ['spectate', '吃瓜/围观一下'],
    ['refuse', '拒绝/先不要'],
    ['busywait', '忙/稍等一下']
  ].map(([id, name]) => {
    const entry = manifest.expressions[id]
    const { tier, vertex, gif } = entry
    return { id, name, album:id === 'busywait' ? 'sub' : 'main', master:'masters/' + id + '.png', tier, tierName:tier === 'peak' ? '峰值' : '常态',
      vertex, gif, gifCheck:gifCheck(entry), fx:fxExports[id].frames }
  })
  const micro = [
    ['look', '四顾'], ['scratch', '挠头'], ['yawn', '哈欠'], ['stretch', '伸懒腰'],
    ['earcuddle', '收勺耳靠脸'], ['peek', '探头准备回应']
  ].map(([id, name]) => asset('micro', id, name))
  // rebuild-1 的三个循环 GIF 逐帧延时合计均为 1920ms。
  const care = [['feed', '喂食'], ['play', '陪玩'], ['pat', '摸摸头']].map(([id, name]) =>
    ({ ...asset('care', id, name), durationMs: 1920 }))
  // 陪玩三玩法专属反应动画(逐玩法独立帧, GIF 回退面;与 species.js 同构)。
  const playVariantAssets = ['chase', 'catch', 'hide'].map(vid => {
    const a = asset('care', 'play_' + vid, '')
    return { id: vid, vertex: a.vertex, gif: a.gif, durationMs: 3200 }
  })
  const byId = Object.fromEntries([...expressions, ...micro, ...care].map(a => [a.id, a]))

  // 仅给既有阶段的动作和习惯附图，不参与个性、阶段或主人状态判定。
  function petAssets({ stageIndex, habits }) {
    const actions = [byId.look, byId.peek, byId.stretch, byId.earcuddle]
    return { micro: actions[stageIndex], habits: habits.map((text, i) => ({ text, micro: actions[i + 1] })) }
  }
  const api = { WEB_ROOT, MINI_ROOT, webPath, miniPath, setAssetBase, full, head, idle, params, follow,
    expressions, fxExports, whiteOutline, micro, care, playVariantAssets, byId, petAssets }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).rabbit = api
})()
