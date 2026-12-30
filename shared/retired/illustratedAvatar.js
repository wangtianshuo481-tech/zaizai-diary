// 退役归档，仅供离线核对旧快照与磁盘素材。应用不加载此模块。
;(function () {
  // 插画级图层库（通用组装模型）：两类库共用同一套数据结构与组装口径——
  // 锚点整图为底、所选发型整图为画布、服装/配饰以「变体 vs 锚点」差分掩膜移植，
  // 全程零平移缩放（口径来自 docs/parts_proof 与 assets/parts_library/_pipeline/assemble.py）。
  //
  // 入口定位（Wang 2026-12-26 20:02 定版）：创建页双入口并行、同级呈现、用户自选——
  // 「领养一只萌崽」(cubs) 与「捏真人造型」(humans)，不分第一第二。
  // 两边共用同一条画质门（视频设定图正本档位）：素材达不到画质门的基准不许注册进
  // 本文件的 bases 数组（不上架），注册即代表已过画质门。
  //
  // 两库在数据层是两种口径，不许混用（LIBRARIES[].mode 区分）：
  // - humans（mode:'layers'，掩膜分层口径）：素材在 assets/parts_library/<baseId>/
  //   （anchor.png / hair_XX.png / outfit_XX.png / acc_XX.png + masks_alpha/），
  //   配置 {libraryId, baseId, hairId, outfitId, accIds[]}，组装走 layerPlan 图层合成。
  // - cubs（mode:'whole'，整图切换口径）：素材在 assets/cub_library/<baseId>/
  //   （base.webp 基准整图 + color_XX.webp 配色整图 + acc_XX.webp 装扮整图，
  //   状态样板图在 assets/cub_library/states/<baseId>_<stateId>.webp）。
  //   每张变体都是完整整图、没有掩膜，显示永远只取一张整图（见 wholePlan 优先级），
  //   不做图层合成；配置 {libraryId, baseId, colorId, accId, cubName}——
  //   配色与装扮各单选（整图互斥），cubName 是用户领养时起的名字（默认名可改）。
  //
  // 配饰规则：每件配饰带 slot（head/eyes/neck/body/wrist）；不同 slot 可叠戴，
  // 同 slot 互斥（后选替换先选）。依据：库内每件配饰均以「锚点+单加一件」生成并逐件核对齐，
  // 改动区域互不重叠是叠戴成立的前提（见各基准 NOTES.md 的掩膜覆盖率）。
  const part = (id, name, slot) => slot ? { id, name, slot } : { id, name }
  const HUMANS = [
    {
      id: 'base_01_sweet', name: '甜美圆脸', desc: '圆脸 · 浅肤 · 甜美',
      hairs: ['蜂蜜金长卷发', '粉色双马尾', '黑色长直发', '棕色双丸子头', '红棕高马尾', '奶茶色波波头']
        .map((name, i) => part('hair_0' + (i + 1), name)),
      outfits: ['粉色连衣裙', '蓝色卫衣+短裙', '白针织毛衣+格子长裙', '黄色背带裤套装', '水手制服风套装', '薄荷绿运动套装']
        .map((name, i) => part('outfit_0' + (i + 1), name)),
      accessories: [part('acc_01', '粉色蝴蝶结发卡', 'head'), part('acc_02', '白色贝雷帽', 'head'),
        part('acc_03', '圆框眼镜', 'eyes'), part('acc_04', '兔子斜挎包', 'body')]
    },
    {
      id: 'base_02_cool', name: '酷飒鹅蛋', desc: '鹅蛋脸 · 中肤 · 酷飒',
      hairs: ['紫色不对称短发', '银灰长直发', '黑色高马尾', '酒红大波浪卷发', '粉色双丸子头', '深棕利落短碎发']
        .map((name, i) => part('hair_0' + (i + 1), name)),
      outfits: ['黄色连帽外套', '黑色皮夹克套装', '白色连衣裙', '牛仔外套套装', '红黑格子衬衫套装', '紫色运动套装']
        .map((name, i) => part('outfit_0' + (i + 1), name)),
      accessories: [part('acc_01', '黑色棒球帽', 'head'), part('acc_02', '头戴耳机挂脖', 'neck'),
        part('acc_03', '星星发卡', 'head'), part('acc_04', '黑色链条斜挎包', 'body')]
    },
    {
      id: 'base_03_sport', name: '运动中性', desc: '方圆脸 · 小麦肤 · 运动',
      hairs: ['黑色高马尾', '深棕短碎发', '黑色丸子头', '栗色侧分中长发', '深蓝双辫子', '浅棕蓬松短卷发']
        .map((name, i) => part('hair_0' + (i + 1), name)),
      outfits: ['橙色运动套装', '蓝白篮球运动服', '灰色卫衣套装', '绿色户外冲锋衣套装', '白衬衫+卡其休闲裤', '红色棒球外套套装']
        .map((name, i) => part('outfit_0' + (i + 1), name)),
      accessories: [part('acc_01', '红色运动发带', 'head'), part('acc_02', '黑色棒球帽', 'head'),
        part('acc_03', '运动手表', 'wrist'), part('acc_04', '双肩背包', 'body')]
    },
    {
      id: 'base_04_quiet', name: '文静鹅蛋', desc: '鹅蛋脸 · 浅肤 · 文静',
      hairs: ['黑色长直发', '深棕法式波波头', '蜂蜜金双辫子', '浅粉长卷发', '黑色低马尾', '栗色丸子头']
        .map((name, i) => part('hair_0' + (i + 1), name)),
      outfits: ['蓝卫衣+百褶裙', '米白针织开衫+碎花长裙', '粉色洛丽塔连衣裙', '藏青制服风套装', '浅黄卫衣+牛仔裤', '墨绿毛衣+黑长裤']
        .map((name, i) => part('outfit_0' + (i + 1), name)),
      accessories: [part('acc_01', '细框圆眼镜', 'eyes'), part('acc_02', '珍珠发卡', 'head'),
        part('acc_03', '米色帆布托特包', 'body'), part('acc_04', '格纹围巾', 'neck')]
    },
    {
      id: 'base_05_boy', name: '清爽少年', desc: '圆脸 · 中肤 · 少年',
      hairs: ['深棕蓬松短碎发', '黑色侧分短发', '栗色小卷毛短发', '深蓝中分中短发', '浅金利落短发', '黑色狼尾发']
        .map((name, i) => part('hair_0' + (i + 1), name)),
      outfits: ['绿毛衣+黑长裤', '蓝色连帽卫衣套装', '白衬衫+学院马甲套装', '橙色运动套装', '牛仔外套套装', '黄色雨衣风外套套装']
        .map((name, i) => part('outfit_0' + (i + 1), name)),
      accessories: [part('acc_01', '黑框眼镜', 'eyes'), part('acc_02', '蓝色棒球帽', 'head'),
        part('acc_03', '头戴耳机挂脖', 'neck'), part('acc_04', '单肩帆布包', 'body')]
    },
    {
      // B6 替代基准「值班店长」（AUDIT 弃用原 B6 成熟西装男，复打 90）：成熟靠职业与举止，
      // 签名是侧分背头 + 标志性侧发大卷；部件按新锚点实产清单登记（6 发型/6 服装/4 配饰），
      // 原 B6 部件全量留在 base_06_mature/legacy_b6/，不注册、不可达。
      id: 'base_06_mature', name: '值班店长', desc: '圆脸 · 中深肤 · 店长',
      hairs: ['侧分背头+侧发大卷', '利落短背头', '蓬松微卷中长发', '清爽短侧分', '棕色短碎发', '深棕侧分油头']
        .map((name, i) => part('hair_0' + (i + 1), name)),
      outfits: ['米白开衫+围裙店长装', '黑马甲白衬衫正装', '棕开衫休闲装', '藏青西装套装', '蓝条纹衬衫+深棕围裙', '深绿毛衣+休闲裤']
        .map((name, i) => part('outfit_0' + (i + 1), name)),
      accessories: [part('acc_01', '圆框眼镜', 'eyes'), part('acc_02', '藏青领结', 'neck'),
        part('acc_03', '银壳腕表', 'wrist'), part('acc_04', '手持咖啡杯', 'body')]
    }
  ]
  // 萌崽库注册表（整图口径，素材实存 assets/cub_library/，清单与 QC 见该目录 CUBS.md）：
  // colors 首项 id='base' 即基准原色（file=base.webp）；accessories 为单件装扮整图（单选）；
  // states 覆盖全部 8 只萌崽的 happy/tired 共 16 张样板图，其余状态由 wholePlan 回退整图承接。
  const cub = (id, name, desc, persona, colors, accessories, states) => ({
    id, name, desc, persona,
    colors: colors.map(([cid, cname, file]) => ({ id: cid, name: cname, file })),
    accessories: accessories.map(([aid, aname]) => ({ id: aid, name: aname, file: aid + '.webp' })),
    ...(states ? { states } : {})
  })
  const CUBS = [
    cub('cub_01_bear', '团团', '圆滚小熊 · 头顶绿芽', '慢吞吞，但干饭从不迟到。',
      [['base', '蜂蜜焦糖棕', 'base.webp'], ['color_cream', '奶茶米', 'color_cream.webp'], ['color_peach', '桃粉', 'color_peach.webp']],
      [['acc_scarf', '红围巾'], ['acc_beanie', '芥黄毛线帽'], ['acc_honeybag', '蜂蜜罐斜挎包']],
      { happy: 'cub_01_bear_happy.webp', tired: 'cub_01_bear_tired.webp' }),
    cub('cub_02_rabbit', '朵朵', '长耳兔 · 垂耳星星斑', '耳朵竖得高，谁的心事都想听。',
      [['base', '奶白', 'base.webp'], ['color_mint', '薄荷绿', 'color_mint.webp'], ['color_lavender', '葡萄紫', 'color_lavender.webp']],
      [['acc_starclip', '金色星星发夹'], ['acc_carrotbag', '胡萝卜斜挎包'], ['acc_bowtie', '珊瑚粉领结']],
      { happy: 'cub_02_rabbit_happy.webp', tired: 'cub_02_rabbit_tired.webp' }),
    cub('cub_03_cat', '咪仔', '奶猫 · 小虎牙', '嘴上说不要，尾巴已经摇起来了。',
      [['base', '奶油橘', 'base.webp'], ['color_bluegrey', '蓝灰', 'color_bluegrey.webp'], ['color_snow', '雪白银纹', 'color_snow.webp']],
      [['acc_bell', '红绳金铃铛项圈'], ['acc_buckethat', '米色渔夫帽'], ['acc_scarf', '薄荷条纹围巾']],
      { happy: 'cub_03_cat_happy.webp', tired: 'cub_03_cat_tired.webp' }),
    cub('cub_04_chick', '啾啾', '团子鸟 · 螺旋呆毛', '一天不说话就难受的小喇叭。',
      [['base', '奶油黄', 'base.webp'], ['color_sky', '天空蓝', 'color_sky.webp'], ['color_peach', '桃粉', 'color_peach.webp']],
      [['acc_crown', '迷你金皇冠'], ['acc_mailbag', '棕色邮差包'], ['acc_leafumbrella', '叶子伞']],
      { happy: 'cub_04_chick_happy.webp', tired: 'cub_04_chick_tired.webp' }),
    cub('cub_05_otter', '獭獭', '小水獭 · 胸口贝壳斑', '抱着小贝壳，烦恼就沉底了。',
      [['base', '栗棕', 'base.webp'], ['color_cocoa', '深可可', 'color_cocoa.webp'], ['color_grey', '暖灰', 'color_grey.webp']],
      [['acc_shellnecklace', '小贝壳项链'], ['acc_swimring', '红白游泳圈'], ['acc_strawhat', '草编渔夫帽']],
      { happy: 'cub_05_otter_happy.webp', tired: 'cub_05_otter_tired.webp' }),
    cub('cub_06_mushroom', '菇菇', '菇菇精灵 · 红盖白点', '一下雨，就快乐得冒泡。',
      [['base', '红盖白点', 'base.webp'], ['color_blue', '天蓝盖', 'color_blue.webp'], ['color_purple', '紫盖', 'color_purple.webp']],
      [['acc_leafcape', '树叶斗篷'], ['acc_lantern', '萤火虫小灯笼'], ['acc_canteen', '蓝色小水壶包']],
      { happy: 'cub_06_mushroom_happy.webp', tired: 'cub_06_mushroom_tired.webp' }),
    cub('cub_07_sheep', '绵绵', '云朵羊 · 星星云朵毛', '站着也能睡着的一朵云。',
      [['base', '云白薰衣草', 'base.webp'], ['color_pink', '粉云', 'color_pink.webp'], ['color_mint', '薄荷云', 'color_mint.webp']],
      [['acc_moonclip', '金色月亮发夹'], ['acc_scarf', '星星纹浅蓝围巾'], ['acc_bellbow', '紫缎带铃铛蝴蝶结']],
      { happy: 'cub_07_sheep_happy.webp', tired: 'cub_07_sheep_tired.webp' }),
    cub('cub_08_dino', '角角', '小恐龙 · 心形头刺', '吼声像打嗝，气势像台风。',
      [['base', '薄荷绿', 'base.webp'], ['color_lemon', '柠檬黄', 'color_lemon.webp'], ['color_coral', '珊瑚粉', 'color_coral.webp']],
      [['acc_goggles', '飞行员护目镜'], ['acc_backpack', '橘色小背包'], ['acc_cap', '藏青棒球帽']],
      { happy: 'cub_08_dino_happy.webp', tired: 'cub_08_dino_tired.webp' })
  ]
  // 部位动作依次为签名部位、开心、默认、有点累、极端。绵绵与店长不设极端档。
  const poses = {
    cub_01_bear: ['头顶双叶芽', '双叶撑开如伞', '双叶自然张开', '双叶合拢下垂＋抱枕', '双叶全垂贴头皮'],
    cub_02_rabbit: ['双耳（竖耳尖＋垂耳）', '竖耳尖向外卷', '一竖一垂', '双耳全垂遮脸', '双耳全垂＋身体缩团'],
    cub_03_cat: ['条纹袜爪', '摊爪击掌', '伸爪胸前', '袜爪收回抱胸＋眼袋', '袜爪捂脸'],
    cub_04_chick: ['螺旋呆毛＋体态压缩比', '呆毛弹起伸展、卷舒张', '自然站立', '全身压扁、卷收紧', '压至最扁＋高光灭'],
    cub_05_otter: ['胸口贝兜＋双爪', '双爪摊开贝兜', '双爪托贝兜', '双爪合护贝兜', '贝兜合死＋背过身'],
    cub_06_mushroom: ['菌盖檐', '长檐上展如撑伞', '偏檐自然', '盖檐回收下垂、闭眼', '盖檐全垂遮脸'],
    cub_07_sheep: ['星毛＋侧毛蓬松度', '睁大眼、侧毛蓬起', '刚醒半睁', '闭眼＋侧毛塌一档＋鼻尖睡泡'],
    cub_08_dino: ['心刺倾角＋背刺竖立数', '心刺前倾、背刺全竖', '心刺直立', '心刺后垂、背刺伏倒', '心刺全垂＋背刺全伏＋高光灭'],
    base_01_sweet: ['发间心卷', '心卷张开＋捧出点心', '心卷自然', '心卷收窄＋抱臂', '心卷闭合贴头'],
    base_02_cool: ['双阶侧发＋袖口', '下阶外翘＋伸袖口', '双阶贴颊', '双阶全贴颊＋垂目', '双阶贴死＋避视线'],
    base_03_sport: ['双泡马尾', '双泡高举＋原地踏步', '双泡自然', '双泡下垂＋坐姿瘫', '双泡全垂贴肩'],
    base_04_quiet: ['发梢J钩', '钩抬至肩高＋挥手', '钩在腰际', '钩落回腰侧＋托腮', '钩垂至最低＋留白脸'],
    base_05_boy: ['头顶发环＋袖口', '发环变圆＋露手击掌', '发环自然', '发环压扁＋双空袖垂下', '发环压平＋袖捂脸'],
    base_06_mature: ['碗形侧发＋手势', '发梢轻抬＋双手让座', '发梢平托', '发梢下沉＋合掌收店＋松一颗袖扣']
  }
  const cubFixedParts = {
    cub_01_bear: ['圆滚小熊轮廓', '头顶两叶绿芽', '奶油色圆肚皮'],
    cub_02_rabbit: ['长耳兔轮廓', '左耳垂下遮半脸＋耳尖粉色星星斑', '右耳竖起'],
    cub_03_cat: ['奶猫轮廓', '额头三道橘纹', '条纹袜爪', '小虎牙'],
    cub_04_chick: ['团子鸟轮廓', '头顶螺旋呆毛', '超大腮红'],
    cub_05_otter: ['小水獭轮廓', '两颊各三颗胡须点', '胸口白色贝壳斑'],
    cub_06_mushroom: ['红盖白点菇盖（身体一部分）', '奶油色身体', '眼下小雀斑'],
    cub_07_sheep: ['云朵羊轮廓', '头顶星星形云朵毛', '薰衣草紫脸'],
    cub_08_dino: ['小恐龙轮廓', '头顶心形刺', '珊瑚橘背刺一排', '奶油肚皮']
  }
  const personaGrammar = {}
  const anchorSpec = {}
  for (const base of [...CUBS, ...HUMANS]) {
    const { id } = base
    const isCub = CUBS.includes(base)
    const manager = id === 'base_06_mature'
    const [part, happy, normal, tired, extreme = normal] = poses[id]
    const dir = (isCub ? 'cub_library' : 'parts_library') + '/' + id + '/states/grammar_'
    const whole = action => ({ part, action, fallback: 'whole' })
    const image = (action, name) => ({ part, action, grammar: dir + name + '.webp' })
    // 只有想聊聊天和低电充电有专图，其余入口保留动作说明，显示回退整图。
    personaGrammar[id] = {
      energy: whole(happy),
      low: image(tired, manager ? 'closing' : id === 'cub_07_sheep' ? 'asleep' : 'tired'),
      focus: whole(normal),
      chat: image(happy, manager ? 'welcoming' : 'happy'),
      solo: whole(extreme),
      undefined: whole(normal)
    }
    const fixedParts = isCub ? cubFixedParts[id] : base.desc.split(' · ')
    if (manager) fixedParts.push('侧分背头＋标志性侧发大卷')
    const variableParts = isCub
      ? ['配色整图 colorId', '装扮整图 accId（单选）', '状态整图（样板优先）']
      : ['发型 hairId', '服装 outfitId', '配饰 accIds（同 slot 互斥）']
    anchorSpec[id] = { fixedParts, variableParts }
    base.personaGrammar = personaGrammar[id]
    base.anchorSpec = anchorSpec[id]
  }
  function getPersonaGrammar(base) {
    return base?.personaGrammar || null
  }
  function getAnchorSpec(base) {
    return base?.anchorSpec || null
  }
  const LIBRARIES = [
    { id: 'cubs', name: '领养一只萌崽', tagline: '领养一只属于你的萌崽，慢慢养出它自己的特色', root: 'cub_library', mode: 'whole', anchor: 'base.webp', bases: CUBS },
    { id: 'humans', name: '捏真人造型', tagline: '选一个造型，换发型、服装和配饰，搭出你的角色', root: 'parts_library', mode: 'layers', anchor: 'anchor.png', bases: HUMANS }
  ]
  for (const library of LIBRARIES) {
    library.retired = true
    for (const base of library.bases) base.retired = true
  }
  function getLibrary(id) {
    return LIBRARIES.find(l => l.id === id) || null
  }
  function defaultLibrary() {
    return LIBRARIES.find(l => l.bases.length) || LIBRARIES[0]
  }
  function getBase(library, baseId) {
    return library?.bases.find(b => b.id === baseId) || library?.bases[0] || null
  }
  function defaultIllustrated(libraryId) {
    const library = getLibrary(libraryId) || defaultLibrary()
    const base = library.bases[0]
    if (!base) return null
    if (library.mode === 'whole') {
      return { libraryId: library.id, baseId: base.id, colorId: 'base', accId: null, cubName: base.name }
    }
    return { libraryId: library.id, baseId: base.id, hairId: 'hair_01', outfitId: 'outfit_01', accIds: [] }
  }
  // 整图口径（cubs）收敛：配色/装扮只认本基准清单、非法值回退原色/无装扮；
  // cubName 去空白后 1–12 字才保留，否则回退基准默认名。
  function resolveWhole(config) {
    const library = getLibrary(config?.libraryId)
    if (!library || library.mode !== 'whole') return null
    const base = getBase(library, config?.baseId)
    if (!base) return null
    const colorId = base.colors.some(c => c.id === config?.colorId) ? config.colorId : 'base'
    const accId = base.accessories.some(a => a.id === config?.accId) ? config.accId : null
    const raw = typeof config?.cubName === 'string' ? config.cubName.trim() : ''
    const cubName = raw && Array.from(raw).length <= 12 ? raw : base.name
    return { libraryId: library.id, baseId: base.id, colorId, accId, cubName }
  }
  // 整图出图计划（cubs 专用）：显示永远只取一张整图，优先级——
  // 该状态有样板图 > 装扮整图 > 配色整图 > 基准整图（原色且无装扮时即基准图）。
  // src 相对 assets 根（Web 端加 '../assets/' 前缀，小程序端加素材基址）。
  function wholePlan(config, stateId) {
    const resolved = resolveWhole(config)
    if (!resolved) return null
    const library = getLibrary(resolved.libraryId)
    const base = getBase(library, resolved.baseId)
    const dir = library.root + '/' + base.id
    const stateFile = stateId && base.states?.[stateId]
    if (stateFile) {
      return { mode: 'whole', config: resolved, library, base, src: library.root + '/states/' + stateFile, stateSample: true }
    }
    const acc = base.accessories.find(a => a.id === resolved.accId)
    if (acc) return { mode: 'whole', config: resolved, library, base, src: dir + '/' + acc.file, stateSample: false }
    const color = base.colors.find(c => c.id === resolved.colorId) || base.colors[0]
    return { mode: 'whole', config: resolved, library, base, src: dir + '/' + color.file, stateSample: false }
  }
  // 任意输入收敛为合法配置：按库口径分发——whole 库走 resolveWhole；
  // layers 库：基准外/跨基准的部件一律回退该基准默认值；配饰去重且同 slot 只留最后一个。
  function resolveIllustrated(config) {
    const named = getLibrary(config?.libraryId)
    if (named?.mode === 'whole') return resolveWhole(config)
    const library = named?.mode === 'layers' ? named
      : LIBRARIES.find(l => l.mode === 'layers' && l.bases.length) || null
    const base = library && getBase(library, config?.baseId)
    if (!base) return null
    const pick = (list, id, fallback) => list.some(p => p.id === id) ? id : fallback
    const accIds = []
    for (const id of Array.isArray(config?.accIds) ? config.accIds : []) {
      const acc = base.accessories.find(a => a.id === id)
      if (!acc) continue
      const sameSlot = accIds.findIndex(x => base.accessories.find(a => a.id === x)?.slot === acc.slot)
      if (sameSlot >= 0) accIds.splice(sameSlot, 1)
      if (!accIds.includes(id)) accIds.push(id)
    }
    return {
      libraryId: library.id, baseId: base.id,
      hairId: pick(base.hairs, config?.hairId, 'hair_01'),
      outfitId: pick(base.outfits, config?.outfitId, 'outfit_01'),
      accIds
    }
  }
  const fileFor = id => id.endsWith('_01') ? 'anchor.png' : id + '.png'
  // 组装计划：canvas = 发型整图（hair_01 即锚点）；layers 按「服装 → 配饰（按 accIds 顺序）」自下而上，
  // 每层 = 变体整图 + 该变体的 alpha 差分掩膜（masks_alpha/，由 masks/ 灰度图转 alpha 生成）。
  // 路径相对 assets 根（Web 端加 '../assets/' 前缀，小程序端加素材基址）。
  function layerPlan(config) {
    const resolved = resolveIllustrated(config)
    if (!resolved) return null
    const library = getLibrary(resolved.libraryId)
    if (!library || library.mode !== 'layers') return null
    const base = getBase(library, resolved.baseId)
    const dir = library.root + '/' + base.id
    const layer = (kind, id, name) => ({
      kind, id, name,
      src: dir + '/' + id + '.png',
      mask: dir + '/masks_alpha/' + id + '.png'
    })
    const layers = []
    if (resolved.outfitId !== 'outfit_01') {
      layers.push(layer('outfit', resolved.outfitId, base.outfits.find(p => p.id === resolved.outfitId).name))
    }
    for (const id of resolved.accIds) {
      layers.push(layer('acc', id, base.accessories.find(p => p.id === id).name))
    }
    return {
      config: resolved, library, base,
      dir,
      anchor: dir + '/anchor.png',
      canvas: dir + '/' + fileFor(resolved.hairId),
      layers
    }
  }
  const illustratedKey = config => {
    const r = resolveIllustrated(config)
    if (!r) return ''
    if (r.colorId !== undefined) return [r.libraryId, r.baseId, r.colorId, r.accId || '-', r.cubName].join('/')
    return [r.libraryId, r.baseId, r.hairId, r.outfitId, ...r.accIds].join('/')
  }
  const api = { LIBRARIES, getLibrary, defaultLibrary, getBase, defaultIllustrated, resolveIllustrated,
    resolveWhole, wholePlan, layerPlan, illustratedKey, personaGrammar, anchorSpec, getPersonaGrammar, getAnchorSpec }
  module.exports = api
})()
