;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const { states } = commonJS ? require('./states') : globalThis.DailyAvatar.states

function question(id, title, ...choices) {
  return { id, title, options: choices.map(([label, scores]) => ({ label, scores })) }
}

const questions = [
  question('mood', '现在心情怎么样？',
    ['美滋滋', { happy: 5 }], ['很平和', { calm: 3 }],
    ['有点闷', { quiet: 1, tired: 1 }], ['有点烦', { annoyed: 6 }]),
  question('energy', '今天还有多少电？',
    ['满格', { energetic: 5 }], ['刚刚好', { calm: 2 }],
    ['剩一小格', { tired: 3 }], ['只想躺着', { lieflat: 5 }]),
  question('social', '想和人聊天吗？',
    ['想找人分享', { happy: 2, energetic: 1 }], ['聊几句也好', { calm: 1 }],
    ['想自己待会儿', { quiet: 3, lieflat: 1 }], ['先别打扰我', { quiet: 5, annoyed: 1 }]),
  question('sleep', '现在困不困？',
    ['睡饱了，很精神', { energetic: 2 }], ['还好，不困', { calm: 1 }],
    ['想打个盹', { tired: 3, lieflat: 1 }], ['准备睡啦', { goodnight: 7 }])
]

// answers 为按题序排列的零基选项下标，或以题目 id 为键的下标表。同分按状态表顺序。
function scoreAnswers(answers) {
  const scores = {}
  for (const s of states) scores[s.id] = 0
  questions.forEach((q, i) => {
    const index = answers && answers[Array.isArray(answers) ? i : q.id]
    if (!Number.isInteger(index) || !q.options[index]) throw new RangeError('「' + q.title + '」还没有选答案')
    const weights = q.options[index].scores
    for (const id of Object.keys(weights)) scores[id] += weights[id]
  })
  const stateId = Object.keys(scores).reduce((a, b) => scores[b] > scores[a] ? b : a)
  return { stateId, scores }
}

const api = { questions, scoreAnswers }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).questions = api
})()
