;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const MAX_CARD_TAGS = 2
const CATEGORIES = [
  ['mbti', 'MBTI'], ['zodiac', '星座'], ['persona', '性格自称'], ['hobby', '爱好'], ['feature', '特色身份']
].map(([id, label]) => ({ id, label }))

function types(group, color, codes) {
  return codes.split(' ').map(label => ({ id:'mbti:' + label, label, category:'mbti', group, color }))
}
function labels(category, names) {
  return names.split(' ').map(label => ({ id:category + ':' + label, category, label }))
}
const TAGS = [
  ...types('analyst', '#8B7CF0', 'INTJ INTP ENTJ ENTP'),
  ...types('diplomat', '#4CAF7D', 'INFJ INFP ENFJ ENFP'),
  ...types('guardian', '#5B8DEF', 'ISTJ ISFJ ESTJ ESFJ'),
  ...types('explorer', '#E3A008', 'ISTP ISFP ESTP ESFP'),
  ...Array.from('iePJ', axis => ({ id:'mbti:' + axis, label:axis + '人', category:'mbti', group:null, color:null })),
  ...[
    ['aries','白羊座'], ['taurus','金牛座'], ['gemini','双子座'], ['cancer','巨蟹座'],
    ['leo','狮子座'], ['virgo','处女座'], ['libra','天秤座'], ['scorpio','天蝎座'],
    ['sagittarius','射手座'], ['capricorn','摩羯座'], ['aquarius','水瓶座'], ['pisces','双鱼座']
  ].map(([slug,label]) => ({ id:'zodiac:' + slug, label, category:'zodiac' })),
  ...labels('persona', '淡人 浓人 社恐 社牛 社冷 高敏感 缺爱'),
  ...[
    ['game','游戏','🎮'], ['music','音乐','🎵'], ['film','影视','🎬'], ['sport','运动','🏃'],
    ['food','吃喝','🍵'], ['anime','二次元','✨'], ['craft','手作','✂'], ['reading','阅读','📖']
  ].map(([slug,label,symbol]) => ({ id:'hobby:' + slug, label, symbol, category:'hobby' })),
  ...labels('hobby', '王者荣耀 唱见 手冲咖啡'),
  ...labels('feature', '大学生 研究生 搭子 舞见 程序猿 产品狗 银行数钱师')
]

// MBTI 徽章：16 型是可佩戴的一组（自选、自换、可摘），与单字母轴标签区分。
// 徽章只作用户自选的身份标签：不做测试、不做判定、不作吉凶预测文案。
const MBTI_TYPES = TAGS.filter(t => t.category === 'mbti' && t.group)
function getMbtiType(value) {
  if (!value) return null
  const raw = typeof value === 'string' ? value : value.id || value.label
  if (typeof raw !== 'string') return null
  const id = raw.startsWith('mbti:') ? raw : 'mbti:' + raw
  return MBTI_TYPES.find(t => t.id === id) || null
}
function resolveMbtiType(value) {
  if (value === null || value === undefined || value === '') return null
  const tag = getMbtiType(value)
  if (!tag) throw new Error('请选择一枚 MBTI 徽章')
  return tag
}

const getTag = id => TAGS.find(t => t.id === id) || null
const tagsByCategory = id => TAGS.filter(t => t.category === id)
const searchTags = q => q ? TAGS.filter(t => t.label.includes(q)) : []

function resolveCardTags(ids) {
  if (!Array.isArray(ids)) throw new TypeError('标签须为数组')
  const tags = [...new Set(ids)].map(getTag)
  if (tags.includes(null)) throw new Error('未知标签')
  if (tags.length > MAX_CARD_TAGS) throw new Error('名片最多放 2 条身份标签')
  return tags
}
function commonTags(mineIds, otherIds) {
  return [...new Set(mineIds)].filter(id => otherIds.includes(id)).map(getTag).filter(Boolean)
}

const api = { TAGS, CATEGORIES, getTag, tagsByCategory, searchTags, resolveCardTags, commonTags, MAX_CARD_TAGS,
  MBTI_TYPES, getMbtiType, resolveMbtiType }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).tags = api
})()
