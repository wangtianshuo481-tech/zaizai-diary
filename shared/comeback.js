;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const autolife = commonJS ? require('./autolife') : globalThis.DailyAvatar.autolife

  // 回归仪式（深研 D-08 落地）：隔了几天回来的主人，首屏不该看缺席账、
  // 也不该和日常首屏一模一样——先看「它这段时间怎么过的」。素材全是
  // 现成的：错过那些天的生活由 autolife 按（宠物种子×日期）确定性重演
  // （与它真过完的日程逐格一致，不是新编的），带回物只认收藏里真实
  // 记着日期的那几件。零惩罚口径：本模块不产出任何「你缺席了几天」
  // 的审判文案，只产出它过日子的内容；缺席天数只用于决定要不要编排。
  const HIGHLIGHT_KINDS = ['discover', 'roam', 'hobby', 'play']

  function dayNum(date) { return Date.parse(date + 'T00:00:00Z') / 86400000 }
  function dateOf(num) { return new Date(num * 86400000).toISOString().slice(0, 10) }

  // gapDays < 2（昨天来过）返回 null：日常首屏即可，不必仪式化。
  // 摘要最多回看 7 天，再久的日子进手帐慢慢翻，不堆在首屏。
  function summaryFor({ rosterId, petKey, petName, personaType, lastVisitDate,
      today, collection = [] } = {}) {
    if (!lastVisitDate || !today) return null
    const gap = dayNum(today) - dayNum(lastVisitDate)
    if (!Number.isFinite(gap) || gap < 2) return null
    const days = []
    const from = Math.max(dayNum(lastVisitDate) + 1, dayNum(today) - 7)
    for (let n = from; n < dayNum(today); n++) {
      const date = dateOf(n)
      const schedule = autolife.scheduleFor({ rosterId, petKey, petName, date,
        personaType: personaType || null })
      const picks = []
      for (const kind of HIGHLIGHT_KINDS) {
        const block = schedule.blocks.find(b => b.kind === kind)
        if (block) picks.push({ time: block.start, kind, kindName: block.kindName,
          sceneName: block.sceneName, text: block.text })
        if (picks.length >= 2) break
      }
      const bring = (collection || []).find(e => e && e.date === date &&
        e.source !== 'gift' && e.kind !== 'letter' && e.kind !== 'milestone')
      days.push({ date, picks, bringName: bring ? bring.name : null })
    }
    if (!days.length) return null
    return { gapDays: gap, days,
      headline: `${petName || '它'}这段时间也好好过着日子——去了些地方，练着自己的小爱好，还攒了东西等你回来看。` }
  }

  const api = { summaryFor }
  if (commonJS) module.exports = api
  else (globalThis.DailyAvatar ||= {}).comeback = api
})()
