;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const { getState } = commonJS ? require('./states') : globalThis.DailyAvatar.states

function persona(id, name, line, stateId) {
  const { symbol, background } = getState(stateId)
  return { id, name, line, stateId, symbol, background }
}

// 已知取舍：专注中与暂不定义复用 calm 姿势，不能由姿势反推认领项。
const personas = [
  persona('energy', '今天有电', '想出门，想凑个热闹', 'energetic'),
  persona('low', '低电充电', '电量不多，轻轻来', 'tired'),
  persona('focus', '专注中', '正在专注，晚点找我', 'calm'),
  persona('chat', '想聊聊天', '有空，来聊两句', 'happy'),
  persona('solo', '安静独处', '今天先陪自己', 'quiet'),
  persona('undefined', '说不上来', '形容不出来，就先这样', 'calm')
]

function getPersona(id) {
  const item = personas.find(p => p.id === id)
  if (!item) throw new RangeError('未知状态人格')
  return item
}

function groupWords(group, pairs) {
  return pairs.map(([word, stateId, en]) => ({ word, en, group, stateId }))
}

// 排除版本名「微信8.0」和自写短句入口「其他（自定义）」。
const LEXICON = [
  ...groupWords('感受', [
    ['美滋滋', 'happy', 'feeling pretty great'],
    ['郁闷', 'annoyed', 'feeling down'],
    ['发呆', 'calm', 'zoning out'],
    ['裂开', 'annoyed', 'falling apart'],
    ['胡思乱想', 'calm', 'mind will not stop spinning'],
    ['emo了', 'annoyed', 'in my feels'],
    ['破防了', 'annoyed', 'got hit right in the feels'],
    ['松弛感', 'calm', 'totally unbothered'],
    ['元气', 'energetic', 'full of energy'],
    ['平静', 'calm', 'at peace'],
    ['开心', 'happy', 'happy'],
    ['有点累', 'tired', 'a bit tired'],
    ['不想说话', 'quiet', 'not up for talking'],
    ['想躺平', 'lieflat', 'want to lie flat'],
    ['烦躁', 'annoyed', 'frazzled'],
    ['晚安', 'goodnight', 'goodnight']
  ]),
  ...groupWords('日常', [
    ['喝咖啡', 'calm', 'coffee time'],
    ['喝酒', 'happy', 'having a drink'],
    ['运动', 'energetic', 'working out'],
    ['买买买', 'happy', 'on a shopping spree'],
    ['打卡', 'energetic', 'checking in'],
    ['聚餐', 'happy', 'out eating with friends'],
    ['吃饭', 'calm', 'having a meal'],
    ['喝奶茶', 'happy', 'on a bubble tea run'],
    ['逛街', 'happy', 'out shopping'],
    ['带娃', 'tired', 'on kid duty'],
    ['浪', 'happy', 'out on the town'],
    ['宅', 'quiet', 'staying in'],
    ['等天晴', 'calm', 'waiting for clear skies']
  ]),
  ...groupWords('工作学习', [
    ['忙', 'tired', 'busy'],
    ['摸鱼', 'lieflat', 'slacking off'],
    ['搬砖', 'tired', 'on the daily grind'],
    ['出差', 'tired', 'on a work trip'],
    ['沉迷学习', 'calm', 'deep in study mode'],
    ['开会', 'tired', 'in a meeting'],
    ['内卷', 'tired', 'caught in the rat race'],
    ['班味', 'tired', 'running on work fumes'],
    ['糊弄学', 'lieflat', 'mastering the art of winging it']
  ]),
  ...groupWords('休息', [
    ['追剧', 'calm', 'binge-watching a show'],
    ['听歌', 'calm', 'listening to music'],
    ['吃瓜', 'happy', 'watching the drama unfold'],
    ['玩游戏', 'happy', 'gaming'],
    ['看直播', 'calm', 'watching a livestream'],
    ['睡觉', 'goodnight', 'sleeping'],
    ['数羊', 'goodnight', 'counting sheep']
  ]),
  ...groupWords('在线联系', [
    ['我在线上', 'energetic', "I'm online"],
    ['Q我吧', 'happy', 'ping me'],
    ['离开', 'quiet', 'away'],
    ['忙碌', 'tired', 'swamped'],
    ['请勿打扰', 'quiet', 'do not disturb'],
    ['隐身', 'quiet', 'invisible'],
    ['离线', 'quiet', 'offline'],
    ['静音', 'quiet', 'on mute']
  ]),
  ...groupWords('口语', [
    ['摆烂', 'lieflat', 'letting it all go'],
    ['躺平', 'lieflat', 'lying flat'],
    ['上头', 'happy', 'totally hooked'],
    ['下头', 'annoyed', 'total buzzkill'],
    ['发疯文学', 'annoyed', 'posting unhinged rants'],
    ['鼠鼠我呀', 'tired', 'just a little mouse, me'],
    ['i了i了', 'quiet', 'loved it, loved it']
  ]),
  ...groupWords('节日', [
    ['赏月', 'calm', 'moon-gazing'],
    ['吃粽子', 'happy', 'eating zongzi'],
    ['七夕快乐', 'happy', 'Happy Qixi Festival'],
    ['祝福祖国', 'happy', 'sending love to my homeland']
  ]),
]
const LEXICON_COMMON = '美滋滋 忙 摸鱼 发呆 吃饭 喝奶茶 追剧 玩游戏 睡觉 emo了 Q我吧 请勿打扰'.split(' ')
function getLexiconWord(word) {
  return LEXICON.find(item => item.word === word) || null
}
function lexiconGroups() {
  return [...new Set(LEXICON.map(item => item.group))].map(group => ({
    group, words: LEXICON.filter(item => item.group === group)
  }))
}

const api = { personas, getPersona, LEXICON, LEXICON_COMMON, lexiconGroups, getLexiconWord }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).personas = api
})()
