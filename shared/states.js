;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
function state(id, zh, en, actionId, background, symbol, texts, textsEn) {
  return { id, zh, en, actionId, background, symbol, texts, textsEn }
}

const states = [
  state('energetic', '元气', 'Energized', 'flag', '#FFE99C', '✦',
    ['今天电量满格', '风往哪吹，我往哪跑'],
    ['Fully charged today', 'Wherever the wind goes, I follow']),
  state('calm', '平静', 'Calm', 'cup', '#CEF0DE', '≈',
    ['心里没事，慢慢晃', '喝口水，慢慢来'],
    ['Nothing on my mind, taking it easy', 'Sip some water and take it slow']),
  state('happy', '开心', 'Happy', 'wave', '#FFD8DD', '♡',
    ['嘴角有点压不住', '好心情分你一半'],
    ["Can't stop grinning today", 'Half of my good mood is yours']),
  state('tired', '有点累', 'A Bit Tired', 'desk', '#DEDFF4', '…',
    ['我先缓缓', '靠一会儿再出发'],
    ['Let me catch my breath first', 'Resting a bit before I head out again']),
  state('quiet', '不想说话', 'Not Up for Talking', 'headphones', '#D4EAFB', '♫',
    ['让我安静一会儿', '耳机里的小世界'],
    ['Just need some quiet for a while', 'In my own little world, headphones on']),
  state('lieflat', '想躺平', 'Lying Flat', 'blanket', '#FFE1BD', '～',
    ['今天想躺平', '被窝不让我走'],
    ["Today I'm lying flat and loving it", 'My blanket refuses to let me go']),
  state('annoyed', '烦躁', 'Frazzled', 'steam', '#FFC4B0', '！',
    ['有点烦，去吹吹风', '给我一分钟放空'],
    ['Bit frazzled — going out for some fresh air', 'Give me a minute to zone out']),
  state('goodnight', '晚安', 'Goodnight', 'pillow', '#C8C9F4', 'Zzz',
    ['晚安啦', '梦里见，明天聊'],
    ['Night night', 'See you in my dreams — talk tomorrow'])
]

function getState(id) {
  const result = states.find(s => s.id === id)
  if (!result) throw new RangeError('未知状态')
  return result
}

// 按语言取状态文案：lang='en' 取 textsEn，其余（含未知语言）一律回落 zh texts。
// state 可传状态对象或状态 id；index 越界时回落该语言的第一条文案。
function getStateText(state, lang, index = 0) {
  const item = typeof state === 'string' ? getState(state) : state
  if (!item) throw new RangeError('未知状态')
  if (lang === 'en' && Array.isArray(item.textsEn) && item.textsEn[index]) return item.textsEn[index]
  return item.texts[index] || item.texts[0]
}

// 按语言取状态名：lang='en' 取 en，其余（含未知语言）回落 zh。
function getStateName(state, lang) {
  const item = typeof state === 'string' ? getState(state) : state
  if (!item) throw new RangeError('未知状态')
  return lang === 'en' && item.en ? item.en : item.zh
}

const api = { states, getState, getStateText, getStateName }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).states = api
})()
