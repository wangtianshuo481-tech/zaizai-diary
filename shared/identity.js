;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
// 身份套装：MBTI 16 型标志配件＋标志手势、星座 12 件符号挂件。
// 与 illustratedAvatar.accessories 同属 dress 装扮体系：每件带 category:'identity'、
// kind 与 slot；佩戴规则＝同一 slot 只许一件、手势单选、配件至多 3 件。
// 身份全自选：不做测试、不做判定、不作吉凶预测；套装只按用户已自选的名片标签推荐，不强制。
// 16 型昵称全部来自中文互联网社区公认叫法，逐型出处见 docs/shots_identity/DONE.md 查证表。

const GROUPS = {
  analyst: { name: '分析家', color: '#8B7CF0' },
  diplomat: { name: '外交家', color: '#4CAF7D' },
  guardian: { name: '守护者', color: '#5B8DEF' },
  explorer: { name: '探索者', color: '#E3A008' }
}

// [type, 昵称, 分组, 配件名, 配件 mark, 配件 slot, 手势名, 手势姿势]
const TYPE_ROWS = [
  ['INTJ', '紫老头', 'analyst', '紫老头长胡子', '🧔', 'face', '托腮沉思', { tilt: -4, armL: 'chin', armR: 'down', hop: 0 }],
  ['INTP', '瓶子姐', 'analyst', '瓶子姐的药水瓶', '🧪', 'hand', '举瓶看一看', { tilt: 2, armL: 'up', armR: 'down', hop: 0 }],
  ['ENTJ', '大姐头', 'analyst', '大姐头指挥肩章', '🎖️', 'chest', '叉腰号令', { tilt: 0, armL: 'akimbo', armR: 'akimbo', hop: 0 }],
  ['ENTP', '骨折眉毛', 'analyst', '骨折眉毛贴', '🩹', 'face', '挑眉坏笑', { tilt: 4, armL: 'down', armR: 'point', hop: 2 }],
  ['INFJ', '绿老头', 'diplomat', '绿老头茶杯', '🍵', 'hand', '抱杯静坐', { tilt: 0, armL: 'hold', armR: 'hold', hop: 0 }],
  ['INFP', '小蝴蝶', 'diplomat', '小蝴蝶翅膀', '🦋', 'back', '蝶舞轻旋', { tilt: 3, armL: 'spread', armR: 'spread', hop: 6 }],
  ['ENFJ', '宝剑哥', 'diplomat', '宝剑哥的小宝剑', '🗡️', 'hand', '举剑向前', { tilt: 0, armL: 'down', armR: 'up', hop: 0 }],
  ['ENFP', '快乐小狗', 'diplomat', '快乐小狗耳朵', '🐶', 'head', '开心蹦跳', { tilt: 0, armL: 'up', armR: 'up', hop: 12 }],
  ['ISTJ', '蓝老头', 'guardian', '蓝老头圆眼镜', '👓', 'face', '端正敬礼', { tilt: 0, armL: 'down', armR: 'salute', hop: 0 }],
  ['ISFJ', '小护士', 'guardian', '小护士十字帽', '✚', 'head', '双手比心', { tilt: 0, armL: 'heart', armR: 'heart', hop: 0 }],
  ['ESTJ', '尺子姐', 'guardian', '尺子姐的直尺', '📏', 'hand', '举尺量一量', { tilt: -2, armL: 'up', armR: 'down', hop: 0 }],
  ['ESFJ', '男妈妈', 'guardian', '小蛋糕围裙', '🧁', 'body', '双手端蛋糕', { tilt: 0, armL: 'hold', armR: 'hold', hop: 2 }],
  ['ISTP', '电钻哥', 'explorer', '电钻哥的螺丝刀', '🪛', 'hand', '转一转工具', { tilt: -3, armL: 'down', armR: 'wave', hop: 0 }],
  ['ISFP', '小画家', 'explorer', '小画家调色盘', '🎨', 'hand', '挥笔作画', { tilt: 3, armL: 'down', armR: 'wave', hop: 0 }],
  ['ESTP', '墨镜哥', 'explorer', '墨镜哥的墨镜', '🕶️', 'face', '推镜耍酷', { tilt: 5, armL: 'akimbo', armR: 'salute', hop: 0 }],
  ['ESFP', '锤子姐', 'explorer', '锤子姐的小锤子', '🔨', 'hand', '挥锤定格', { tilt: 0, armL: 'down', armR: 'up', hop: 4 }]
]
// ESFJ 昵称另有「小蛋糕」一说并行流传，配件取蛋糕意象，出处见查证表。
const NICKNAME_VARIANTS = { ESFJ: '小蛋糕', INTP: '药水姐', ENFJ: '大宝剑', ENTP: '骨折眉' }

const MBTI_TYPES = TYPE_ROWS.map(([type, nickname, group]) => ({
  type, nickname, variant: NICKNAME_VARIANTS[type] || null, group, color: GROUPS[group].color
}))
const ACCESSORIES = TYPE_ROWS.map(([type, nickname, group, name, mark, slot]) => ({
  id: 'idacc_' + type.toLowerCase(), category: 'identity', kind: 'mbti', type,
  name, mark, slot, nickname, color: GROUPS[group].color
}))
const GESTURES = TYPE_ROWS.map(([type, nickname, group, , , , name, pose]) => ({
  id: 'idpose_' + type.toLowerCase(), category: 'identity', kind: 'mbti', type,
  name, nickname, color: GROUPS[group].color, pose
}))

const ZODIAC_ROWS = [
  ['aries', '白羊座', '♈'], ['taurus', '金牛座', '♉'], ['gemini', '双子座', '♊'],
  ['cancer', '巨蟹座', '♋'], ['leo', '狮子座', '♌'], ['virgo', '处女座', '♍'],
  ['libra', '天秤座', '♎'], ['scorpio', '天蝎座', '♏'], ['sagittarius', '射手座', '♐'],
  ['capricorn', '摩羯座', '♑'], ['aquarius', '水瓶座', '♒'], ['pisces', '双鱼座', '♓']
]
const ZODIAC_ITEMS = ZODIAC_ROWS.map(([slug, label, symbol]) => ({
  id: 'idzodiac_' + slug, category: 'identity', kind: 'zodiac', slug,
  name: label + '符号挂件', mark: symbol, slot: 'pendant'
}))

const ITEMS = [...ACCESSORIES, ...ZODIAC_ITEMS]
const MAX_ACCESSORIES = 3
const getItem = id => ITEMS.find(i => i.id === id) || null
const getGesture = id => GESTURES.find(g => g.id === id) || null
const getType = type => MBTI_TYPES.find(t => t.type === type) || null
const accessoryForType = type => ACCESSORIES.find(a => a.type === type) || null
const gestureForType = type => GESTURES.find(g => g.type === type) || null
const zodiacItem = slug => ZODIAC_ITEMS.find(i => i.slug === slug) || null

// 佩戴解析：未知 id 抛错；同 slot 两件抛错；手势必须是手势 id。
// 返回归一化结果（accIds 按目录顺序去重）＋已解析的件与手势，供各展示面直接用。
function resolveIdentityWorn(input) {
  const empty = { accIds: [], gestureId: null, items: [], gesture: null }
  if (input == null) return empty
  if (typeof input !== 'object' || Array.isArray(input)) throw new TypeError('身份装扮须为对象')
  const rawIds = input.accIds == null ? [] : input.accIds
  if (!Array.isArray(rawIds)) throw new TypeError('身份配件须为数组')
  const ids = [...new Set(rawIds)]
  const items = ids.map(id => {
    const item = getItem(id)
    if (!item) throw new Error('未知身份配件：' + id)
    return item
  })
  if (items.length > MAX_ACCESSORIES) throw new Error('身份配件最多戴 ' + MAX_ACCESSORIES + ' 件')
  const slots = new Set()
  for (const item of items) {
    if (slots.has(item.slot)) throw new Error('同一位置只能戴一件：' + item.slot)
    slots.add(item.slot)
  }
  let gesture = null
  if (input.gestureId != null) {
    gesture = getGesture(input.gestureId)
    if (!gesture) throw new Error('未知身份手势：' + input.gestureId)
  }
  const order = new Map(ITEMS.map((item, i) => [item.id, i]))
  const accIds = items.map(i => i.id).sort((a, b) => order.get(a) - order.get(b))
  return { accIds, gestureId: gesture ? gesture.id : null, items: accIds.map(getItem), gesture }
}

// 切换一件：已戴则摘下；未戴则戴上，同 slot 的旧件自动让位（混搭不打架）。
function toggleIdentityWorn(input, id) {
  const current = resolveIdentityWorn(input)
  if (getGesture(id)) {
    return { accIds: current.accIds, gestureId: current.gestureId === id ? null : id }
  }
  const item = getItem(id)
  if (!item) throw new Error('未知身份配件：' + id)
  if (current.accIds.includes(id)) {
    return { accIds: current.accIds.filter(x => x !== id), gestureId: current.gestureId }
  }
  const kept = current.items.filter(i => i.slot !== item.slot).map(i => i.id)
  if (kept.length + 1 > MAX_ACCESSORIES) throw new Error('身份配件最多戴 ' + MAX_ACCESSORIES + ' 件，先摘下一件')
  return { accIds: [...kept, id], gestureId: current.gestureId }
}

// 推荐只吃用户已自选的标签：mbti 可传 'INFP' 或 'mbti:INFP'，zodiac 可传 slug 或 'zodiac:aries'。
// 只推荐不强制：返回建议佩戴集与逐条理由，戴不戴由用户在定制页决定。
function recommendFor(input = {}) {
  const mbtiRaw = typeof input.mbti === 'string' ? input.mbti.replace(/^mbti:/, '').toUpperCase() : null
  const zodiacRaw = typeof input.zodiac === 'string' ? input.zodiac.replace(/^zodiac:/, '') : null
  const accIds = []
  const reasons = []
  let gestureId = null
  const type = mbtiRaw && getType(mbtiRaw)
  if (type) {
    const acc = accessoryForType(type.type)
    const gesture = gestureForType(type.type)
    accIds.push(acc.id)
    gestureId = gesture.id
    reasons.push(`你自选了 ${type.type}（${type.nickname}），推荐它的标志配件「${acc.name}」和手势「${gesture.name}」`)
  }
  const zItem = zodiacRaw && zodiacItem(zodiacRaw)
  if (zItem) {
    accIds.push(zItem.id)
    reasons.push(`你自选了${zItem.name.slice(0, 3)}，推荐「${zItem.name}」挂在胸前`)
  }
  return { accIds, gestureId, reasons }
}

// 手势姿势帧：程序化合成的 SVG 帧——圆团身＋签名耳＋按 pose 参数摆出的双臂/倾斜/弹跳，
// 同一手势同参数永远同帧（确定性），不同手势帧必然不同。配色缺省用折耳兔奶杏色带。
const ARM_POINTS = {
  down: [58, 152], up: [54, 82], spread: [44, 102], akimbo: [74, 148],
  chin: [93, 94], hold: [100, 140], heart: [100, 106], salute: [130, 70],
  wave: [152, 86], point: [158, 114]
}
function gestureFrameSvg(gestureId, palette = {}) {
  const gesture = getGesture(gestureId)
  if (!gesture) throw new Error('未知身份手势：' + gestureId)
  const band = palette.band || '#F5C899'
  const accent = palette.accent || '#925225'
  const tint = palette.tint || '#FFF1DC'
  const { tilt, armL, armR, hop } = gesture.pose
  const acc = accessoryForType(gesture.type)
  const [lx, ly] = ARM_POINTS[armL]
  const [rx, ry] = ARM_POINTS[armR]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" data-gesture="${gesture.id}" data-type="${gesture.type}" role="img" aria-label="${gesture.name}">
<rect width="200" height="200" fill="${tint}"/>
<ellipse cx="100" cy="182" rx="52" ry="8" fill="${accent}" opacity="0.18"/>
<g transform="translate(0 ${-hop}) rotate(${tilt} 100 120)">
<path d="M74 44 Q62 8 82 22 Q92 30 88 52 Z" fill="${band}" stroke="${accent}" stroke-width="3"/>
<path d="M126 44 Q138 8 118 22 Q108 30 112 52 Z" fill="${band}" stroke="${accent}" stroke-width="3"/>
<path d="M64 118 L${lx} ${ly}" stroke="${accent}" stroke-width="7" stroke-linecap="round"/>
<path d="M136 118 L${rx} ${ry}" stroke="${accent}" stroke-width="7" stroke-linecap="round"/>
<circle cx="100" cy="112" r="58" fill="${band}" stroke="${accent}" stroke-width="3"/>
<circle cx="80" cy="104" r="5" fill="${accent}"/><circle cx="120" cy="104" r="5" fill="${accent}"/>
<path d="M90 124 Q100 132 110 124" fill="none" stroke="${accent}" stroke-width="3" stroke-linecap="round"/>
<text x="100" y="166" font-size="26" text-anchor="middle">${acc.mark}</text>
</g>
<text x="100" y="194" font-size="11" text-anchor="middle" fill="${accent}">${gesture.type} · ${gesture.name}</text>
</svg>`
}

const api = { GROUPS, MBTI_TYPES, ACCESSORIES, GESTURES, ZODIAC_ITEMS, ITEMS, MAX_ACCESSORIES,
  getItem, getGesture, getType, accessoryForType, gestureForType, zodiacItem,
  resolveIdentityWorn, toggleIdentityWorn, recommendFor, gestureFrameSvg }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).identity = api
})()
