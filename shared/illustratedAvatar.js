;(function () {
  const species = typeof module !== 'undefined' && module.exports ? require('./species') : globalThis.DailyAvatar.species
  const identity = typeof module !== 'undefined' && module.exports ? require('./identity') : globalThis.DailyAvatar.identity
  const renderedDress = typeof module !== 'undefined' && module.exports ? require('./renderedDress') : globalThis.DailyAvatar.renderedDress
  const rabbit = species.get('spoon_rabbit')
  const id = 'spoon_rabbit'
  // 折耳兔的开放色与颈部装扮沿用 rebuild-1 口径；其余物种配色见 species.META。
  const rabbitColors = [
    { id: 'apricot', name: '奶杏', band: '#F5C899', accent: '#925225', tint: '#FFF1DC' },
    { id: 'ochre', name: '暖赭', band: '#BB603A', accent: '#A23E20', tint: '#FCE0D1' },
    // 星云限定色与 species.js LIMITED_COLOR 逐字一致 (限定角色包权益, GAP #22)。
    { id: 'nebula', name: '星云限定', band: '#B7A6E8', accent: '#5F5484', tint: '#F0EDF8', limited: true }
  ]
  const accessories = [
    { id: 'acc_scarf', name: '红围巾', slot: 'neck', mark: '🧣' },
    { id: 'acc_bowtie', name: '珊瑚粉领结', slot: 'neck', mark: '🎀' },
    { id: 'acc_bell', name: '红绳金铃铛项圈', slot: 'neck', mark: '🔔' }
  ]
  // 仅按本人已选的状态查图。未选或没有对应姿势时显示中性全身图。
  function statesOf(api) {
    return { happy: api.byId.celebrate.vertex, tired: api.byId.yawn.master,
      lieflat: api.byId.lieflat.vertex, goodnight: api.byId.goodnight.vertex }
  }
  const neutral = { part: '签名构造', action: '自然待着', fallback: 'whole' }
  const rabbitNeutral = { part: '右勺耳', action: '自然外折', fallback: 'whole' }
  function grammarOf(api, root) {
    const states = statesOf(api)
    if (api.id === id) return {
      energy: rabbitNeutral, focus: rabbitNeutral, solo: rabbitNeutral, undefined: rabbitNeutral,
      low: { part: '眼睑与前肢', action: '打个哈欠', grammar: root + '/' + states.tired },
      chat: { part: '前肢与勺耳', action: '展开前肢', grammar: root + '/' + states.happy }
    }
    return {
      energy: neutral, focus: neutral, solo: neutral, undefined: neutral,
      low: { part: '眼睑与前肢', action: '打个哈欠', grammar: root + '/' + states.tired },
      chat: { part: '前肢与签名构造', action: '展开前肢', grammar: root + '/' + states.happy }
    }
  }
  function baseOf(libraryId) {
    const api = species.get(libraryId)
    const root = libraryId === id ? 'rabbit' : libraryId
    const states = statesOf(api)
    return { id: libraryId, name: api.name, colors: libraryId === id ? rabbitColors : api.colors,
      accessories, states, personaGrammar: grammarOf(api, root), full: api.full, head: api.head,
      anchorSpec: libraryId === id
        ? { fixedParts: ['左耳完整圆弧', '右耳向外折成厚圆勺'], variableParts: ['开放色', '颈部装扮'] }
        : { fixedParts: api.anchor, variableParts: ['开放色', '颈部装扮'] } }
  }
  function libraryOf(libraryId) {
    const api = species.get(libraryId)
    const base = baseOf(libraryId)
    return { id: libraryId, name: api.name, mode: 'whole', root: libraryId === id ? 'rabbit' : libraryId,
      anchor: api.full, head: api.head, bases: [base] }
  }
  const LIBRARIES = species.ORDER.map(libraryOf)
  const library = LIBRARIES[0]
  const base = library.bases[0]
  // 可选列表与退役索引分离。旧整图、掩膜的离线核对逻辑留在 shared/retired。
  const retiredNames = {
    cub_01_bear: '团团', cub_02_rabbit: '朵朵', cub_03_cat: '咪仔', cub_04_chick: '啾啾',
    cub_05_otter: '獭獭', cub_06_mushroom: '菇菇', cub_07_sheep: '绵绵', cub_08_dino: '角角'
  }
  const RETIRED_LIBRARIES = [
    { id: 'cubs', retired: true, bases: Object.keys(retiredNames).map(bid => ({ id: bid, retired: true })) },
    { id: 'humans', retired: true, bases: [] }, { id: 'parts', retired: true, bases: [] },
    { id: 'photo', retired: true, bases: [] }
  ]
  const defaultLibrary = () => library
  const getLibrary = key => [...LIBRARIES, ...RETIRED_LIBRARIES].find(l => l.id === key) || null
  const getBase = lib => LIBRARIES.find(l => l.id === lib?.id)?.bases[0] || null
  function resolveIllustrated(config) {
    const libraryId = species.isSpecies(config?.libraryId) ? config.libraryId : id
    const libBase = baseOf(libraryId)
    const color = libBase.colors.find(c => c.id === config?.colorId) || libBase.colors[0]
    const acc = accessories.find(a => a.id === config?.accId)
    const name = typeof config?.cubName === 'string' ? config.cubName.trim() : ''
    const oldDefault = config?.libraryId !== libraryId && name === retiredNames[config?.baseId]
    const cubName = name && !oldDefault && Array.from(name).length <= 12 ? name : libBase.name
    return { libraryId, baseId: libraryId, colorId: color.id, accId: acc?.id || null, cubName }
  }
  const defaultIllustrated = libraryId => resolveIllustrated(libraryId ? { libraryId } : undefined)
  function wholePlan(input, stateId) {
    const config = resolveIllustrated(input)
    const lib = getLibrary(config.libraryId)
    const libBase = lib.bases[0]
    const api = species.get(config.libraryId)
    const sample = Object.prototype.hasOwnProperty.call(libBase.states, stateId) && libBase.states[stateId]
    const file = sample || api.full
    return { mode: 'whole', config, library: lib, base: libBase, file, src: lib.root + '/' + file,
      head: lib.root + '/' + api.head, headFile: api.head, stateSample: !!sample,
      color: libBase.colors.find(c => c.id === config.colorId), accessory: accessories.find(a => a.id === config.accId) || null }
  }
  function illustratedKey(input) {
    const c = resolveIllustrated(input)
    return [c.libraryId, c.baseId, c.colorId, c.accId || '-', c.cubName].join('/')
  }
  // 迁移账号和每张独立快照：退役物种先按 species.ID_MIGRATIONS 换角映射
  // （seal→koala，只换 id、其余原样），仍未知的退役库与未知库才回落折耳兔。
  // 覆盖账号本体、records 快照与多养 pets 条目三处 illustrated。
  function migrateAccount(account) {
    let changed = false
    for (const row of [account, ...(account.records || []), ...(account.pets || [])]) {
      if (row.illustrated && row.illustrated.libraryId) {
        const mapped = species.migrateSpeciesId(row.illustrated.libraryId)
        if (mapped !== row.illustrated.libraryId) {
          const colorMap = species.COLOR_ID_MIGRATIONS[row.illustrated.libraryId] || {}
          row.illustrated = { ...row.illustrated, libraryId: mapped,
            colorId: colorMap[row.illustrated.colorId] || row.illustrated.colorId }
          changed = true
        }
      }
      if (row.illustrated && !species.isSpecies(row.illustrated.libraryId)) {
        row.illustrated = resolveIllustrated(row.illustrated)
        changed = true
      }
      if (row.illustratedImage) {
        row.illustratedImage = ''
        changed = true
      }
    }
    return changed
  }
  // 统一装扮目录：经典颈部装扮（category:'classic'）＋身份套装（category:'identity'）
  // ＋目录转正单品（category:'rendered'，真渲染成品图，见 shared/renderedDress.js）。
  const dressCatalog = [...accessories.map(a => ({ ...a, category: 'classic' })), ...identity.ITEMS, ...renderedDress.ITEMS]
  // 配饰墙：全部配饰按佩戴位置（slot）分组的总览口径，Web 与小程序换装页
  // 共用同一分组，件数与 dressCatalog 逐件对账（每件恰好出现一次）。
  const DRESS_SLOT_NAMES = { head: '头部', face: '面部', neck: '颈部', chest: '胸前',
    body: '身体', back: '背部', hand: '手持', pendant: '挂件', room: '小屋陈设',
    fx: '特效', pose: '姿势' }
  const DRESS_SLOT_ORDER = ['head', 'face', 'neck', 'chest', 'body', 'back', 'hand', 'pendant', 'room', 'fx', 'pose']
  function dressWall() {
    const groups = DRESS_SLOT_ORDER
      .map(slot => ({ slot, name: DRESS_SLOT_NAMES[slot], items: dressCatalog.filter(i => i.slot === slot) }))
      .filter(g => g.items.length)
    return { total: dressCatalog.length, groups }
  }
  const personaGrammar = Object.fromEntries(LIBRARIES.map(l => [l.id, l.bases[0].personaGrammar]))
  const anchorSpec = Object.fromEntries(LIBRARIES.map(l => [l.id, l.bases[0].anchorSpec]))
  const api = { LIBRARIES, RETIRED_LIBRARIES, dressCatalog, dressWall, DRESS_SLOT_NAMES, getLibrary, defaultLibrary, getBase,
    defaultIllustrated, resolveIllustrated, resolveWhole: resolveIllustrated, wholePlan,
    layerPlan: () => null, illustratedKey, migrateAccount,
    personaGrammar, anchorSpec,
    getPersonaGrammar: b => b?.personaGrammar || null, getAnchorSpec: b => b?.anchorSpec || null }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).illustratedAvatar = api
})()
