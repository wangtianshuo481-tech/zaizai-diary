;(function () {
  const MARKS = [
    { id:'star', glyph:'★', name:'小星星' }, { id:'moon', glyph:'☾', name:'小月亮' },
    { id:'flower', glyph:'✿', name:'小花' }, { id:'note', glyph:'♪', name:'音符' },
    { id:'heart', glyph:'♡', name:'小爱心' }, { id:'spark', glyph:'✦', name:'闪光' },
    { id:'diamond', glyph:'◆', name:'小菱形' }, { id:'dot', glyph:'●', name:'圆点' }
  ]
  const TRIMS = [{ id:'none', name:'无' }, { id:'ring', name:'外圈' }, { id:'dot', name:'点缀' }]
  const POSITIONS = [
    { id:'forehead', name:'额头', x:50, y:15 }, { id:'cheekL', name:'左腮', x:33, y:40 },
    { id:'cheekR', name:'右腮', x:67, y:40 }, { id:'earL', name:'左耳', x:24, y:10 },
    { id:'earR', name:'右耳勺', x:76, y:9 }, { id:'chest', name:'胸口', x:50, y:74 }
  ]

  function resolveImprint(input) {
    if (!input) return null
    const { markId, trimId, positionId } = input
    const mark = MARKS.find(m => m.id === markId)
    const pos = POSITIONS.find(p => p.id === positionId)
    if (!mark || !pos || !TRIMS.some(t => t.id === trimId)) return null
    return { markId, trimId, positionId, glyph:mark.glyph + (trimId === 'dot' ? '·' : ''), x:pos.x, y:pos.y }
  }

  function imprintKey(input) {
    const mark = resolveImprint(input)
    return mark ? [mark.markId, mark.trimId, mark.positionId].join('/') : ''
  }

  const api = { MARKS, TRIMS, POSITIONS, resolveImprint, imprintKey }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).imprint = api
})()
