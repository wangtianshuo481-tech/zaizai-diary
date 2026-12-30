;(function () {
  // 物种注册表：折耳兔沿用 rabbit.js，其余物种由 manifest_<id>.js 驱动，
  // 对外提供与 rabbit.js 完全同构的接口（expressions/micro/care/byId/petAssets/路径）。
  const commonJS = typeof module !== 'undefined' && module.exports
  const rabbit = commonJS ? require('./rabbit') : globalThis.DailyAvatar.rabbit

  const EXPRESSIONS = [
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
  ]
  const MICRO_FIXED = [['look', '四顾'], ['scratch', '挠头'], ['yawn', '哈欠'], ['stretch', '伸懒腰']]
  const CARE = [['feed', '喂食'], ['play', '陪玩'], ['pat', '摸摸头']]

  // 签名点落到身体构造；配色只驱动界面主题色，图面以母图为准（够用版口径）。
  const META = {
    jiutuan: { name: '揪团', persona: '头顶那颗揪是它自己捏的，心情全写在揪上',
      anchor: ['头顶正中一颗捏合圆揪', '揪根一圈捏合纹'],
      // 原创家族样板揪团的 6 个变体即领养可选构造（揪形×毛色），走 colors 同一通道：
      // 选哪颗揪、什么毛色是外观层，与人格（脾气）解耦，人格领养时另选。
      colors: [{ id: 'classic', name: '单揪·奶白', band: '#F3E7D3', accent: '#A97F4F', tint: '#FBF3E4' },
        { id: 'twin', name: '双揪·蜜桃', band: '#F6BFA5', accent: '#B06A44', tint: '#FDEEE6' },
        { id: 'tilt', name: '歪揪·奶茶', band: '#D9B98F', accent: '#8F6428', tint: '#FAF0DF' },
        { id: 'ring', name: '环揪·浅杏', band: '#F2D8AE', accent: '#A97F1F', tint: '#FBF3D3' },
        { id: 'flat', name: '包揪·藕粉', band: '#D9B7C4', accent: '#9C5F73', tint: '#FAEEF2' },
        { id: 'horns', name: '双角揪·燕麦', band: '#D8C6A5', accent: '#8A7A5C', tint: '#FAF5EA' }],
      sig: ['pinch', '揪揪弹一弹'], layer: 'pinch_layer.png' },
    cat: { name: '呆毛尖尾猫', persona: '嘴上说随便，呆毛早就出卖了心情',
      anchor: ['头顶固定翘起的一撮呆毛', '尾巴尖的白色尖段'],
      colors: [{ id: 'ginger', name: '橘纹', band: '#E89B4E', accent: '#9A5B1E', tint: '#FBEBD7' },
        { id: 'smoke', name: '烟灰', band: '#9AA7B4', accent: '#57687A', tint: '#EDF1F5' }],
      sig: ['tuft', '呆毛抖一抖'], layer: 'tuft_layer.png' },
    dog: { name: '垂耳眉点狗', persona: '你还没开口，它已经跑到门口等你了',
      anchor: ['固定下垂的长耳（双侧）', '双眉上方的浅色圆眉点'],
      colors: [{ id: 'wheat', name: '麦黄', band: '#EAC27E', accent: '#9C742F', tint: '#FAF0DA' },
        { id: 'cocoa', name: '可可', band: '#A97A54', accent: '#6E4A2C', tint: '#F5EADD' }],
      sig: ['flop', '垂耳晃一晃'], layer: 'ear_layer.png' },
    koala: { name: '圆耳大鼻考拉', persona: '话不多，但你累了它就张开手等你抱',
      anchor: ['头两侧一对大圆绒耳', '脸正中一颗大椭圆鼻'],
      colors: [{ id: 'ash', name: '灰蓝', band: '#A8B8C4', accent: '#5F7484', tint: '#EDF2F5' },
        { id: 'mocha', name: '摩卡灰', band: '#B09A88', accent: '#77614E', tint: '#F5EFE8' }],
      sig: ['ears', '圆耳抖一抖'], layer: 'ear_layer.png' },
    hedgehog: { name: '圆丘背刺猬', persona: '嘴上说我自己来，被摸一下就软',
      anchor: ['连体圆丘背（无尖刺）', '靠头一侧偏心大圆丘'],
      colors: [{ id: 'chestnut', name: '栗棕', band: '#B0703C', accent: '#7C4A21', tint: '#F9EBDD' },
        { id: 'hazel', name: '榛子', band: '#C99B62', accent: '#8F6428', tint: '#FAF0DF' }],
      sig: ['soften', '背丘软下来'], layer: 'dome_layer.png' },
    elephant: { name: '短勺鼻小象', persona: '什么都想先舀一口，慢慢来，不着急',
      anchor: ['短鼻梁', '鼻尖上卷的勺形凹面'],
      colors: [{ id: 'fogblue', name: '雾蓝', band: '#A8C3D4', accent: '#56798F', tint: '#EBF3F8' },
        { id: 'lotus', name: '藕粉', band: '#E3B7C4', accent: '#9C5F73', tint: '#FAEEF2' }],
      sig: ['spoon', '勺鼻舀一舀'], layer: 'spoon_layer.png' },
    owl: { name: '眉月羽冠猫头鹰', persona: '白天眯着眼，夜里替你守晚安',
      anchor: ['眉月形羽冠（双弧上扬）', '心形脸盘'],
      colors: [{ id: 'caramel', name: '焦糖', band: '#C08552', accent: '#7E5228', tint: '#F8EDDF' },
        { id: 'dusk', name: '雾紫', band: '#A79BC4', accent: '#5F5484', tint: '#F0EDF8' }],
      sig: ['crest', '月冠晃一晃'], layer: 'crest_layer.png' },
    otter: { name: '抱石腮托水獭', persona: '心爱的小石头不离手，开心就托着腮',
      anchor: ['双爪抱圆石贴腮', '长尾贴地卷曲'],
      colors: [{ id: 'umber', name: '栗棕', band: '#A9713F', accent: '#6E4520', tint: '#F7EBDC' },
        { id: 'milktea', name: '奶茶', band: '#D3AC7E', accent: '#96703C', tint: '#FAF1E3' }],
      sig: ['pebble', '托腮想一想'], layer: 'pebble_layer.png' },
    hamster: { name: '满兜颊仓鼠', persona: '什么都想先藏进腮帮，安全感是囤出来的',
      anchor: ['双侧塞满鼓起的腮兜', '腮兜下沿的固定小凹线'],
      colors: [{ id: 'cream', name: '奶油', band: '#EFD3A8', accent: '#A67B3F', tint: '#FBF2DF' },
        { id: 'mocha', name: '摩卡', band: '#B08A5F', accent: '#75552F', tint: '#F6ECDD' }],
      sig: ['stuff', '腮兜鼓一鼓'], layer: 'cheek_layer.png' },
    parrot: { name: '扇冠羽鹦鹉', persona: '你说过的话它都记得，还会学给你听',
      anchor: ['头顶可开合的扇形冠羽', '冠羽中央固定翘起的卷尖羽'],
      colors: [{ id: 'pearl', name: '珍珠灰', band: '#B9BEC6', accent: '#6B7280', tint: '#EFF1F4' },
        { id: 'sunny', name: '奶黄', band: '#F2D06B', accent: '#A97F1F', tint: '#FBF3D3' }],
      sig: ['fan', '冠羽开开扇'], layer: 'fan_layer.png' },
  }
  const ORDER = ['cat', 'dog', 'spoon_rabbit', 'koala', 'hedgehog', 'elephant', 'owl', 'otter', 'hamster', 'parrot', 'jiutuan']

  // 退役物种 id 迁移：饭兜颊海豹（seal）于 2026-12-28 换角为圆耳大鼻考拉（koala），
  // 继承 ISFJ 人格槽位与原领养位。老存档里的 seal 一律在读入时映射为 koala，
  // 宠物本体、名字、照料史、收藏、装扮全部原样保留，只换物种 id（见 store /
  // illustratedAvatar 的读入迁移）。新数据不许再写入 seal。
  const ID_MIGRATIONS = { seal: 'koala', angler: 'cat', onigiri: 'cat', jelly: 'cat' }
  const migrateSpeciesId = libraryId => ID_MIGRATIONS[libraryId] || libraryId
  // 换角连带配色映射：旧物种的专属配色 id 在新物种不存在，按最接近的现行
  // 配色落位（雪白→灰蓝、雾蓝→摩卡灰；星云限定为全物种共用 id，不映射）。
  const COLOR_ID_MIGRATIONS = { seal: { snow: 'ash', mist: 'mocha' } }

  // 限定配色 (限定角色包 pack_character 的权益落点, GAP #22): 全部物种共用一款
  // 星云限定色, colors 列表统一在构建时追加, 不逐物种手写以免漂移。
  // 兔的 colors 在 cache 与 illustratedAvatar.rabbitColors 两处同源, 追加同一对象。
  const LIMITED_COLOR = { id: 'nebula', name: '星云限定', band: '#B7A6E8', accent: '#5F5484', tint: '#F0EDF8', limited: true }
  const withLimited = colors => colors.some(c => c.id === LIMITED_COLOR.id) ? colors : [...colors, { ...LIMITED_COLOR }]

  // 资源基址开关(与 rabbit.js 同口径):默认 '' 本地;setAssetBase 同时转发兔。
  let ASSET_BASE = ''
  const setAssetBase = base => { ASSET_BASE = String(base || '').replace(/\/+$/, ''); rabbit.setAssetBase?.(ASSET_BASE) }

  function loadManifest(id) {
    if (commonJS) return require('./manifest_' + id)
    return globalThis.DailyAvatar['manifest_' + id]
  }

  function build(id) {
    const meta = META[id]
    const manifest = loadManifest(id)
    const WEB_ROOT = '../assets/' + id + '/'
    const MINI_ROOT = '/assets/' + id + '/'
    const webPath = file => WEB_ROOT + file
    const miniPath = file => ASSET_BASE ? ASSET_BASE + '/' + id + '/' + file : MINI_ROOT + file
    const full = 'masters/base_full.png'
    const head = 'masters/base_head.png'
    const idle = { gif: 'idle/idle.gif', body: 'idle/body_layer.png', blink: 'idle/blink_layer.png', ear: 'idle/' + meta.layer }
    const fxExports = manifest.fx_exports
    function gifCheck(entry) {
      const spec = manifest.gif_spec
      const [width, height] = entry.gif_size
      const loop = entry.gif_loop === 0
      const fits = entry.gif_bytes <= spec.max_bytes
      const passed = width === spec.size[0] && height === spec.size[1] && loop && fits
      return { passed, size: entry.gif_size, bytes: entry.gif_bytes, loop, frames: entry.gif_frames,
        dimensions: width + '×' + height + ' · ' + (loop ? '循环' : '未确认循环'),
        weight: (entry.gif_bytes / 1024).toFixed(1) + ' KB ' + (fits ? '≤' : '>') + ' ' + spec.max_bytes / 1024 + ' KB',
        label: passed ? '自检通过' : '自检未通过' }
    }
    const expressions = EXPRESSIONS.map(([eid, name]) => {
      const entry = manifest.expressions[eid]
      const { tier, vertex, gif } = entry
      return { id: eid, name, album: eid === 'busywait' ? 'sub' : 'main', master: 'masters/' + eid + '.png', tier, tierName: tier === 'peak' ? '峰值' : '常态',
        vertex, gif, gifCheck: gifCheck(entry), fx: fxExports[eid].frames }
    })
    function asset(group, aid, name) {
      const dir = group + '/' + aid + '/'
      return { id: aid, name, master: 'masters/' + aid + '.png', vertex: dir + 'vertex.png', gif: dir + 'anim.gif' }
    }
    const micro = [...MICRO_FIXED, meta.sig, ['peek', '探头准备回应']].map(([aid, name]) => asset('micro', aid, name))
    const care = CARE.map(([aid, name]) => ({ ...asset('care', aid, name), durationMs: 1920 }))
    // 陪玩三玩法专属反应动画(逐玩法独立帧, GIF 回退面; canvas 舞台走
    // lively 引擎的 chase/catch/hide 反应通道,不经此表)。
    const playVariantAssets = ['chase', 'catch', 'hide'].map(vid => {
      const a = asset('care', 'play_' + vid, '')
      return { id: vid, vertex: a.vertex, gif: a.gif, durationMs: 3200 }
    })
    const byId = Object.fromEntries([...expressions, ...micro, ...care].map(a => [a.id, a]))
    function petAssets({ stageIndex, habits }) {
      const actions = [byId.look, byId.peek, byId.stretch, byId[meta.sig[0]]]
      return { micro: actions[stageIndex], habits: habits.map((text, i) => ({ text, micro: actions[i + 1] })) }
    }
    return { id, name: meta.name, persona: meta.persona, colors: withLimited(meta.colors), anchor: meta.anchor,
      WEB_ROOT, MINI_ROOT, webPath, miniPath, full, head, idle,
      params: rabbit.params, follow: rabbit.follow, expressions, fxExports,
      whiteOutline: rabbit.whiteOutline, micro, care, playVariantAssets, byId, petAssets }
  }

  const cache = { spoon_rabbit: { ...rabbit, id: 'spoon_rabbit', name: '折耳兔',
    persona: '耳朵会替你把话听完，慢半拍也算数',
    // 与其余物种同一合同：colors 为 [{id,name,band,accent,tint}]，取值与
    // illustratedAvatar.rabbitColors 逐字一致（广场/串门/共养页按 sp.colors[0] 取主题，
    // 缺此字段曾使兔主人开串门时三页渲染抛 TypeError，收尾波修复）。
    colors: [{ id: 'apricot', name: '奶杏', band: '#F5C899', accent: '#925225', tint: '#FFF1DC' },
      { id: 'ochre', name: '暖赭', band: '#BB603A', accent: '#A23E20', tint: '#FCE0D1' },
      { ...LIMITED_COLOR }] } }
  function get(libraryId) {
    if (!libraryId) return cache.spoon_rabbit
    if (cache[libraryId]) return cache[libraryId]
    if (!META[libraryId]) return cache.spoon_rabbit
    cache[libraryId] = build(libraryId)
    return cache[libraryId]
  }
  const isSpecies = libraryId => libraryId === 'spoon_rabbit' || !!META[libraryId]
  function isLimitedColor(libraryId, colorId) {
    if (!colorId) return false
    return !!get(libraryId).colors.find(c => c.id === colorId && c.limited)
  }
  const api = { ORDER, META, get, isSpecies, EXPRESSIONS, LIMITED_COLOR, isLimitedColor, setAssetBase,
    ID_MIGRATIONS, migrateSpeciesId, COLOR_ID_MIGRATIONS }
  if (commonJS) module.exports = api
  else (globalThis.DailyAvatar ||= {}).species = api
})()
