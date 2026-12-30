;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const { resolveParts } = commonJS ? require('./avatarParts') : globalThis.DailyAvatar.avatarParts
const { getState } = commonJS ? require('./states') : globalThis.DailyAvatar.states
const { localDate } = commonJS ? require('./date') : globalThis.DailyAvatar.date

// 精画分层 SVG（照 docs/design_refs 部件设计稿）：后发→身体→脸→前发→五官→配饰→状态道具。
const ink = '#46334A', white = '#FFFCF3'
const P = (d, fill = 'none', extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`
const C = (x, y, r, fill = ink, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${extra}/>`
const E = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`
const R = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`
const pair = (draw, a = 120, b = 180) => draw(a) + draw(b)
const escapeXml = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16)
  const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)))
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}

const facePaths = {
  round: 'M150 56C198 56 216 92 212 128C208 168 184 192 150 192C116 192 92 168 88 128C84 92 102 56 150 56Z',
  oval: 'M150 52C192 52 204 88 202 124C200 164 178 198 150 198C122 198 100 164 98 124C96 88 108 52 150 52Z',
  square: 'M150 58C194 58 210 86 208 120C207 150 202 176 188 188C176 196 124 196 112 188C98 176 93 150 92 120C90 86 106 58 150 58Z',
  mochi: 'M150 60C202 60 220 92 216 124C213 158 198 186 150 186C102 186 87 158 84 124C80 92 98 60 150 60Z',
  heart: 'M150 56C198 56 215 90 211 124C207 160 186 184 150 202C114 184 93 160 89 124C85 90 102 56 150 56Z',
  pear: 'M150 60C188 60 202 86 204 118C206 152 208 176 188 188C172 196 128 196 112 188C92 176 94 152 96 118C98 86 112 60 150 60Z'
}

function backHair(shape, color) {
  const dark = shade(color, 0.82)
  switch (shape) {
    case 'longstraight':
      return P('M150 32C202 32 226 70 221 126L228 262C228 274 210 276 208 262L203 196L97 196L92 262C90 276 72 274 72 262L79 126C74 70 98 32 150 32Z', color) +
        P('M92 130L94 250M208 130L206 250', 'none', `stroke="${dark}" stroke-width="3"`)
    case 'longcurl': {
      let scallop = ''
      for (let i = 0; i < 4; i++) {
        scallop += C(80, 168 + i * 26, 13, color) + C(220, 168 + i * 26, 13, color)
      }
      return P('M150 32C202 32 226 70 221 126L224 190L76 190L79 126C74 70 98 32 150 32Z', color) + scallop +
        C(84, 262, 13, color) + C(216, 262, 13, color)
    }
    case 'twintails':
      return P('M88 92C66 130 62 190 74 244C77 258 94 258 97 244C104 200 102 140 96 100Z', color) +
        P('M212 92C234 130 238 190 226 244C223 258 206 258 203 244C196 200 198 140 204 100Z', color) +
        P('M80 210q10 8 20 0M200 210q10 8 20 0', 'none', `stroke="${dark}" stroke-width="3"`)
    case 'highpony':
      return P('M168 36C214 44 240 84 234 140C230 178 214 204 196 216C206 184 204 140 188 108C178 84 168 58 168 36Z', color) +
        P('M196 120q14 30 4 66', 'none', `stroke="${dark}" stroke-width="3"`)
    case 'sidepony':
      return P('M206 80C232 118 238 176 228 232C224 254 202 250 200 228C196 180 198 120 206 80Z', color) +
        P('M214 140q8 30 2 62', 'none', `stroke="${dark}" stroke-width="3"`)
    case 'bob':
      return P('M150 34C204 34 224 76 219 132L216 208C215 220 198 220 197 206L196 160L104 160L103 206C102 220 85 220 84 208L81 132C76 76 96 34 150 34Z', color)
    case 'buns':
      return C(93, 54, 26, color) + C(207, 54, 26, color) +
        P('M80 46q13 -12 26 0M194 46q13 -12 26 0', 'none', `stroke="${dark}" stroke-width="3"`)
    case 'hime':
      return P('M150 32C202 32 226 70 221 126L226 258C226 270 208 272 206 258L202 196L98 196L94 258C92 272 74 270 74 258L79 126C74 70 98 32 150 32Z', color)
    case 'wolf':
      return P('M150 32C202 32 226 70 221 126L230 236L214 226L222 268L200 244L196 196L104 196L100 244L78 268L88 226L70 236L79 126C74 70 98 32 150 32Z', color)
    default: return ''
  }
}

function fringe(shape, color) {
  const dark = shade(color, 0.85)
  const cap = edge => P(`M84 122C78 54 108 34 150 34C192 34 222 54 216 122${edge}Z`, color)
  let main = ''
  switch (shape) {
    case 'longstraight':
      main = cap('C206 96 190 82 174 78C188 92 194 102 196 114C182 84 166 72 150 72C134 72 118 84 104 114C106 102 112 92 126 78C110 82 94 96 84 122')
      break
    case 'longcurl':
      main = cap('C208 100 198 88 188 96C184 82 168 80 162 92C154 78 138 80 134 94C124 82 108 88 106 102C96 92 88 104 84 122') +
        C(92, 128, 11, color) + C(208, 128, 11, color) + C(100, 152, 10, color) + C(200, 152, 10, color)
      break
    case 'twintails':
      main = cap('C200 92 176 84 150 84C124 84 100 92 84 122') +
        R(82, 78, 12, 16, 6, '#FF7D9C') + R(206, 78, 12, 16, 6, '#FF7D9C')
      break
    case 'highpony':
      main = cap('C196 84 176 66 150 66C124 66 104 84 84 122') + E(168, 38, 10, 7, '#FF7D9C')
      break
    case 'sidepony':
      main = cap('C214 108 190 74 148 70C116 68 92 88 84 122') + R(198, 66, 14, 12, 6, '#FFC94D')
      break
    case 'bob':
      main = cap('C196 100 172 94 150 94C128 94 104 100 84 122') +
        P('M84 118L82 178C82 190 98 190 99 178L100 128Z', color) + P('M216 118L218 178C218 190 202 190 201 178L200 128Z', color)
      break
    case 'crop':
      main = P('M84 108C80 50 110 32 150 32C190 32 220 50 216 108L200 84L186 100L168 78L152 96L134 76L120 96L102 82L92 100Z', color)
      break
    case 'buns':
      main = cap('C198 96 178 82 158 84C166 74 162 62 150 62C138 62 134 74 142 84C122 82 102 96 84 122')
      break
    case 'curl': {
      let bumps = ''
      for (const [x, y, r] of [[96, 74, 17], [124, 58, 19], [152, 54, 19], [180, 58, 18], [204, 76, 16], [88, 102, 14], [212, 102, 14]])
        bumps += C(x, y, r, color)
      main = bumps + P('M88 116C110 96 132 106 150 100C168 106 190 96 212 116L210 84C190 58 110 58 90 84Z', color)
      break
    }
    case 'hime':
      main = cap('C198 98 174 92 150 92C126 92 102 98 84 122') +
        P('M84 112C79 158 79 190 83 216C85 229 99 229 100 216L101 126Z', color) + P('M216 112C221 158 221 190 217 216C215 229 201 229 200 216L199 126Z', color) +
        P('M89 140v58M211 140v58', 'none', 'stroke="' + shade(color, 0.8) + '" stroke-width="2.2" stroke-linecap="round" opacity="0.7"')
      break
    case 'braid':
      main = cap('C200 94 176 84 150 84C124 84 100 94 84 122')
      break
    case 'twinbraids':
      main = cap('C200 94 176 84 150 84C124 84 100 94 84 122')
      break
    case 'wolf':
      main = P('M84 120C78 52 108 32 150 32C192 32 222 52 216 120L202 88L190 106L172 80L156 100L138 78L122 100L104 84L94 106Z', color)
      break
    case 'shaggy':
      main = P('M82 116C74 46 108 28 150 28C192 28 226 46 218 116C210 92 202 96 196 84C188 100 176 88 172 74C162 92 148 84 144 70C134 90 120 84 112 72C102 88 90 96 82 116Z', color)
      break
    case 'mushroom':
      main = P('M78 122C70 44 104 26 150 26C196 26 230 44 222 122C200 104 176 98 150 98C124 98 100 104 78 122Z', color)
      break
    case 'spiky':
      main = P('M84 104L92 62L108 82L118 44L136 70L150 36L164 70L182 44L192 82L208 62L216 104C190 84 110 84 84 104Z', color)
      break
    default: main = cap('C200 96 176 86 150 86C124 86 100 96 84 122')
  }
  const shine = P('M104 62C118 46 140 40 156 42', 'none', 'stroke="#FFFFFF" stroke-width="5" opacity="0.35" stroke-linecap="round"')
  const strands = P('M118 44q-6 22 -2 40M182 44q6 22 2 40', 'none', `stroke="${dark}" stroke-width="2.5" opacity="0.6"`)
  return main + shine + strands
}

function eyeBall(x, ry = 10) {
  // 渐变虹膜（上深下暖棕）+ 大高光 + 小高光 + 上睫线：眼睛有神的核心画法（对标设计稿）
  return `<ellipse cx="${x}" cy="140" rx="7.4" ry="${ry}" fill="url(#iris)"/>` +
    C(x - 2.6, 136, 2.7, white) + C(x + 2.8, 144.5, 1.5, 'rgba(255,255,255,0.9)') +
    P(`M${x - 8.5} 134Q${x} 127.5 ${x + 8.5} 134`, 'none', 'stroke="' + ink + '" stroke-width="3.2" stroke-linecap="round"') +
    P(`M${x - 6} 148.5Q${x} 151 ${x + 6} 148.5`, 'none', 'stroke="' + ink + '" stroke-width="1.6" stroke-linecap="round" opacity="0.55"')
}

function eyeOpen(style, x) {
  switch (style) {
    case 'sparkle':
      return eyeBall(x, 10.5) +
        P(`M${x} 133l1.7 3.4 3.4 1.7 -3.4 1.7 -1.7 3.4 -1.7 -3.4 -3.4 -1.7 3.4 -1.7Z`, '#FFF6C9')
    case 'almond':
      return P(`M${x - 10} 140Q${x} 130 ${x + 10} 140Q${x} 147 ${x - 10} 140Z`, ink) +
        C(x + 2, 137, 2, white) + P(`M${x + (x < 150 ? -11 : 7)} 136l${x < 150 ? -4 : 4} -3`, 'none', 'stroke="' + ink + '" stroke-width="2.5" stroke-linecap="round"')
    case 'tsurime': {
      const dir = x < 150 ? -1 : 1
      return `<g transform="rotate(${-dir * 7} ${x} 140)">${eyeBall(x, 9.5)}</g>`
    }
    case 'tareme': {
      const dir = x < 150 ? -1 : 1
      return `<g transform="rotate(${dir * 6} ${x} 140)">${eyeBall(x, 9.5)}</g>`
    }
    case 'heart':
      return eyeBall(x, 10.2) +
        P(`M${x} 145C${x - 7} 139 ${x - 4} 133.5 ${x} 137.5C${x + 4} 133.5 ${x + 7} 139 ${x} 145Z`, '#FF8FA8')
    case 'longlash': {
      const dir = x < 150 ? -1 : 1
      return eyeBall(x, 10) +
        P(`M${x + dir * 6} 132l${dir * 5} -4M${x + dir * 8} 137l${dir * 5} -2M${x + dir * 5} 131l${dir * 3} -5`, 'none', 'stroke="' + ink + '" stroke-width="2.4" stroke-linecap="round"')
    }
    case 'dot':
      return E(x, 140, 4.2, 5.6, ink) + C(x + 1.5, 137.5, 1.2, white)
    default:
      return eyeBall(x)
  }
}
function eyes(style, stateId) {
  const closedDown = `stroke="${ink}" stroke-width="3" stroke-linecap="round"`
  if (stateId === 'happy' || stateId === 'energetic')
    return pair(x => P(`M${x - 9} 142Q${x} 132 ${x + 9} 142`, 'none', closedDown))
  if (['tired', 'lieflat', 'goodnight'].includes(stateId))
    return pair(x => P(`M${x - 9} 138Q${x} 145 ${x + 9} 138`, 'none', closedDown)) +
      (stateId === 'tired' ? pair(x => P(`M${x - 7} 150q7 3 14 0`, 'none', 'stroke="#C9A189" stroke-width="2" stroke-linecap="round"')) : '')
  if (stateId === 'annoyed')
    return pair(x => P(`M${x - 9} 139a9 8 0 0 0 18 0Z`, ink) + P(`M${x - 10} 136h20`, 'none', `stroke="${ink}" stroke-width="3" stroke-linecap="round"`))
  if (stateId === 'quiet')
    return pair(x => `<g transform="translate(0 2) scale(1 0.82) translate(0 31)">${eyeOpen(style, x)}</g>`)
  return pair(x => eyeOpen(style, x))
}

function brows(style, stateId) {
  const w = style === 'thick' ? 4.6 : style === 'thin' ? 2 : 3
  const s = `stroke="${ink}" stroke-width="${w}" stroke-linecap="round"`
  const base = {
    soft: x => `M${x - 11} 118Q${x} 111 ${x + 11} 117`,
    straight: x => `M${x - 11} 116L${x + 11} 115`,
    arched: x => `M${x - 11} 119Q${x} 108 ${x + 11} 114`,
    thick: x => `M${x - 11} 118Q${x} 111 ${x + 11} 117`,
    thin: x => `M${x - 11} 118Q${x} 112 ${x + 11} 117`,
    worried: x => `M${x - 11} 121Q${x} 112 ${x + 11} 115`
  }[style] || (x => `M${x - 11} 118Q${x} 111 ${x + 11} 117`)
  if (stateId === 'annoyed')
    return P('M109 114L131 122', 'none', s) + P('M191 114L169 122', 'none', s)
  if (stateId === 'tired' || stateId === 'lieflat')
    return P('M109 120Q120 114 131 121', 'none', s) + P('M169 121Q180 114 191 120', 'none', s)
  if (stateId === 'happy' || stateId === 'energetic')
    return `<g transform="translate(0 -3)">${pair(x => P(base(x), 'none', s))}</g>`
  return pair(x => P(base(x), 'none', s))
}

function mouth(style, stateId) {
  const s = `stroke="${ink}" stroke-width="3" stroke-linecap="round"`
  switch (stateId) {
    case 'goodnight': return E(150, 162, 5.5, 7.5, '#B44A52')
    case 'annoyed': return P('M141 166q9 -9 18 0', 'none', s)
    case 'quiet': return P('M145 160h10', 'none', s)
    case 'tired': return P('M142 162q4 -3 8 0q4 3 8 0', 'none', s)
    case 'lieflat': return P('M143 161h14', 'none', s)
  }
  if (stateId === 'happy' || stateId === 'energetic') {
    if (style === 'cat') return P('M138 156q6 8 12 2q6 6 12 -2', 'none', s)
    if (style === 'smallo') return E(150, 160, 6, 8, '#B44A52')
    return P('M136 154h28q-14 26 -28 0Z', '#B44A52') + P('M138 154h24', 'none', 'stroke="#FFFFFF" stroke-width="4"') + P('M144 170q6 4 12 0q-6 5 -12 0Z', '#FF9D91')
  }
  switch (style) {
    case 'grin': return P('M138 155h24q-12 18 -24 0Z', '#B44A52') + P('M140 155h20', 'none', 'stroke="#FFFFFF" stroke-width="4"')
    case 'cat': return P('M139 157q5.5 7 11 1q5.5 6 11 -1', 'none', s)
    case 'smallo': return E(150, 159, 4.5, 6, '#B44A52')
    case 'flat': return P('M141 159q9 4 18 0', 'none', s)
    case 'pout': return C(150, 162, 4.2, '#E87A85')
    default: return P('M140 156q10 11 20 0', 'none', s)
  }
}

function outfitDetail(shape, color) {
  const dark = shade(color, 0.8), light = shade(color, 1.18)
  switch (shape) {
    case 'tee':
      return P('M103 216h94M103 234h94M103 252h94', 'none', 'stroke="#FFFFFF" stroke-width="7" opacity="0.75"') +
        P('M132 192q18 12 36 0', 'none', `stroke="${dark}" stroke-width="4"`)
    case 'hood':
      return P('M122 196q28 -16 56 0l-8 14q-20 -10 -40 0Z', light) +
        R(126, 232, 48, 26, 9, 'none', `stroke="${dark}" stroke-width="3"`) +
        P('M142 208v14M158 208v14', 'none', 'stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round"')
    case 'sweater':
      return P('M103 250h94M107 240h86', 'none', `stroke="${dark}" stroke-width="3" opacity="0.6"`) +
        P('M150 226c-10 -12 -28 2 0 16c28 -14 10 -28 0 -16Z', '#FF8FA8')
    case 'shirt':
      return P('M132 190l18 18 18 -18 6 10 -24 14 -24 -14Z', white) +
        P('M150 214v44', 'none', `stroke="${dark}" stroke-width="2.5"`) + C(150, 224, 2.2, dark) + C(150, 238, 2.2, dark) +
        R(168, 232, 16, 13, 3, 'none', `stroke="${dark}" stroke-width="2.5"`)
    case 'bib':
      return R(124, 206, 52, 58, 6, '#5B74A8') + R(128, 192, 10, 22, 4, '#5B74A8') + R(162, 192, 10, 22, 4, '#5B74A8') +
        C(133, 216, 3, '#FFD759') + C(167, 216, 3, '#FFD759') +
        P('M138 232q12 8 24 0', 'none', 'stroke="#FFFFFF" stroke-width="2.5" opacity="0.7"')
    case 'sailor':
      return P('M118 192l32 26 32 -26 8 12 -40 20 -40 -20Z', white) +
        P('M150 218l-11 22h22Z', '#FF7D9C') + C(150, 216, 4, '#FF7D9C')
    case 'jacket':
      return P('M150 192v70', 'none', 'stroke="#FFFFFF" stroke-width="4"') +
        P('M118 206l-8 44M182 206l8 44', 'none', 'stroke="#FFFFFF" stroke-width="7" opacity="0.8"') +
        R(140, 186, 20, 10, 5, dark)
    case 'cape':
      return P('M104 200C92 226 88 246 90 264h120c2 -18 -2 -38 -14 -64l-24 -12q-22 10 -44 0Z', shade(color, 0.92)) +
        P('M150 196l4.5 9.5 10.5 1.5 -7.5 7.3 1.8 10.4 -9.3 -4.9 -9.3 4.9 1.8 -10.4 -7.5 -7.3 10.5 -1.5Z', '#FFD759')
    case 'dress':
      return P('M112 196C100 224 94 246 92 264h116c-2 -18 -8 -40 -20 -68l-16 -8q-22 9 -44 0Z', color) +
        P('M92 258q10 -8 19 0q10 -8 19 0q10 -8 19 0q10 -8 19 0q10 -8 19 0q10 -8 21 0', 'none', 'stroke="#FFFFFF" stroke-width="4"') +
        R(118, 200, 64, 9, 4.5, white)
    case 'maid':
      return P('M118 200h64l6 62h-76Z', white) + P('M118 200q32 12 64 0', 'none', `stroke="${dark}" stroke-width="2.5"`) +
        P('M112 256q9 -7 19 0q9 -7 19 0q9 -7 19 0q9 -7 19 0q9 -7 12 0', 'none', 'stroke="#FFFFFF" stroke-width="4"') +
        P('M150 214c-8 -10 -24 0 0 12c24 -12 8 -22 0 -12Z', '#FF7D9C') + R(134, 190, 32, 9, 4.5, white)
    case 'school':
      return P('M126 190l24 20 24 -20 -6 34h-36Z', shade(color, 0.78)) +
        P('M138 192l12 12 12 -12 -3 20h-18Z', white) + P('M150 208l-6 16h12Z', '#D94F5C') +
        C(150, 232, 2.4, '#FFD759') + C(150, 246, 2.4, '#FFD759')
    case 'hanfu':
      return P('M124 192l26 22 26 -22 6 10 -32 18 -32 -18Z', 'none', `stroke="${dark}" stroke-width="3.5"`) +
        P('M150 214l-30 34M150 214l30 34', 'none', `stroke="${dark}" stroke-width="3" opacity="0.7"`) +
        R(112, 240, 76, 11, 5, '#D94F5C') + C(150, 245, 4, '#FFD759')
    case 'sport':
      return P('M150 190v72', 'none', 'stroke="#FFFFFF" stroke-width="4"') +
        P('M108 200l-4 52M192 200l4 52', 'none', `stroke="${dark}" stroke-width="6" opacity="0.55"`) +
        C(172, 226, 11, 'none', 'stroke="#FFFFFF" stroke-width="3"')
    case 'pajama':
      return P('M132 192q18 12 36 0l-6 12h-24Z', light) +
        P('M150 206v56', 'none', `stroke="${dark}" stroke-width="2.5"`) + C(150, 218, 2.2, dark) + C(150, 232, 2.2, dark) + C(150, 246, 2.2, dark) +
        P('M106 226h88', 'none', 'stroke="#FFFFFF" stroke-width="3" opacity="0.5"')
    default: return ''
  }
}

function accessoryDraw(shape, hairColor, clothColor) {
  switch (shape) {
    case 'bow':
      return P('M196 62C172 40 158 58 178 76L196 66C220 56 216 34 196 62Z', '#FF7D9C') +
        P('M196 62C220 40 234 58 214 76L196 66C172 56 176 34 196 62Z', '#FF7D9C') + C(196, 64, 7, '#F25C7E')
    case 'bunny':
      return P('M112 44C100 6 118 -6 130 8C140 20 134 44 124 52Z', white) + P('M188 44C200 6 182 -6 170 8C160 20 166 44 176 52Z', white) +
        P('M118 40C112 18 122 8 128 14C134 20 130 38 124 44Z', '#FFB7C9') + P('M182 40C188 18 178 8 172 14C166 20 170 38 176 44Z', '#FFB7C9') +
        P('M96 66C110 40 190 40 204 66L196 76C176 56 124 56 104 76Z', white)
    case 'glasses':
      return C(120, 140, 18, 'none', `stroke="${ink}" stroke-width="3"`) + C(180, 140, 18, 'none', `stroke="${ink}" stroke-width="3"`) +
        P('M138 138q12 -5 24 0M102 136l-14 -5M198 136l14 -5', 'none', `stroke="${ink}" stroke-width="3" stroke-linecap="round"`)
    case 'headphones':
      return P('M84 138C76 40 224 40 216 138', 'none', 'stroke="#8B7CF0" stroke-width="9" stroke-linecap="round"') +
        R(72, 122, 24, 46, 11, '#8B7CF0') + R(204, 122, 24, 46, 11, '#8B7CF0') + C(84, 145, 5, '#C9BFFF') + C(216, 145, 5, '#C9BFFF')
    case 'star':
      return P('M196 58l3.4 7 7.6 1 -5.5 5.3 1.3 7.5 -6.8 -3.6 -6.8 3.6 1.3 -7.5 -5.5 -5.3 7.6 -1Z', '#FFC94D') + R(206, 66, 14, 5, 2.5, '#E8A93D')
    case 'pin':
      return R(196, 74, 26, 8, 4, '#FF7D9C') + C(203, 78, 2.4, white)
    case 'crown':
      return `<g transform="rotate(8 150 34)">${P('M124 46L118 16L140 28L150 8L160 28L182 16L176 46Z', '#FFD449')}${C(150, 34, 4.5, '#FF7D9C')}</g>`
    case 'flower': {
      let petals = ''
      for (let i = 0; i < 5; i++) {
        const a = i * 72 * Math.PI / 180
        petals += E(200 + 11 * Math.cos(a), 62 + 11 * Math.sin(a), 7.5, 7.5, white)
      }
      return petals + C(200, 62, 6, '#FFC94D')
    }
    case 'beret':
      return `<g transform="rotate(-8 138 40)">${E(138, 40, 52, 16, clothColor || hairColor)}${R(146, 20, 7, 10, 3.5, shade(clothColor || hairColor, 0.8))}</g>`
    case 'scarf':
      return P('M112 186q38 -14 76 0l4 18q-42 12 -84 0Z', '#FF8A7A') +
        P('M168 200l6 44 -20 4 -2 -42Z', '#FF8A7A') + P('M114 192q36 -11 72 0', 'none', 'stroke="#E56A58" stroke-width="3"')
    case 'halo':
      return E(150, 22, 30, 8, 'none', 'stroke="#FFD94D" stroke-width="5" opacity="0.95"') + E(150, 22, 30, 8, 'none', 'stroke="#FFF3B0" stroke-width="10" opacity="0.3"')
    default: return ''
  }
}

function braidDraw(shape, color) {
  const dark = shade(color, 0.82)
  const seg = (cx, y0) => [0, 1, 2, 3].map(i => E(cx + (i % 2 ? 3 : -3), y0 + i * 17, 11, 13, color)).join('') +
    P(`M${cx - 6} ${y0 + 62}l6 12 6 -12Z`, color) + R(cx - 7, y0 + 58, 14, 6, 3, '#FF7D9C')
  if (shape === 'braid') return seg(214, 128)
  if (shape === 'twinbraids') return seg(86, 128) + seg(214, 128)
  return ''
}

const skinHand = skin => skin
function actions(stateId, p) {
  const skin = p.skin.color, cloth = p.mainColor.color
  switch (stateId) {
    case 'energetic':
      return P('M196 210q34 -18 44 -44l14 8q-12 34 -40 52Z', cloth) + C(248, 168, 11, skin) +
        P('M252 168V66', 'none', `stroke="${ink}" stroke-width="4" stroke-linecap="round"`) +
        P('M252 66l40 13 -40 13Z', '#FF7474') + P('M60 84l6 -12M48 96l-11 -6M72 72l11 -9', 'none', 'stroke="#FFC94D" stroke-width="3.5" stroke-linecap="round"')
    case 'calm':
      return R(124, 208, 52, 38, 11, white) + P('M176 216q16 4 0 18', 'none', `stroke="${ink}" stroke-width="3.5"`) +
        C(118, 228, 11, skin) + C(182, 228, 11, skin) +
        P('M138 196q-6 -10 0 -18M154 196q-6 -10 0 -18', 'none', 'stroke="#B9C8D8" stroke-width="3.5" stroke-linecap="round"')
    case 'happy':
      return P('M196 214q40 -8 52 -40l13 9q-16 38 -52 50Z', cloth) + C(256, 178, 11, skin) +
        P('M252 148l-4 -12M268 152l4 -12M276 166l12 -5', 'none', 'stroke="#FF9D91" stroke-width="3.5" stroke-linecap="round"')
    case 'tired':
      return R(46, 224, 208, 30, 10, '#D9A066') + R(46, 218, 208, 10, 5, '#EBC08D') +
        P('M96 226q54 -14 108 0l-6 16q-48 -10 -96 0Z', white) + C(112, 228, 10, skin) + C(188, 228, 10, skin)
    case 'quiet':
      return P('M84 138C76 40 224 40 216 138', 'none', 'stroke="#7766DA" stroke-width="10" stroke-linecap="round"') +
        R(70, 120, 26, 50, 12, '#7766DA') + R(204, 120, 26, 50, 12, '#7766DA') +
        `<text x="238" y="96" font-size="24" fill="#7766DA" stroke="none">♪</text><text x="52" y="84" font-size="17" fill="#7766DA" stroke="none">♫</text>`
    case 'lieflat':
      return P('M52 264C46 218 84 202 150 202C216 202 254 218 248 264Z', '#8FB4F5') +
        P('M52 236q24 -12 49 0q24 12 49 0q24 -12 49 0q24 12 49 0', 'none', 'stroke="#FFFFFF" stroke-width="4" opacity="0.8"') +
        C(88, 214, 10, skin) + C(212, 214, 10, skin)
    case 'annoyed':
      return P('M64 84q-14 -4 -10 -18q10 2 12 -8q2 12 12 12q-12 2 -14 14Z', '#FF8A5C') +
        P('M236 84q14 -4 10 -18q-10 2 -12 -8q-2 12 -12 12q12 2 14 14Z', '#FF8A5C') +
        P('M52 130q-12 10 0 20M248 130q12 10 0 20', 'none', 'stroke="#C9CEDA" stroke-width="4" stroke-linecap="round"')
    case 'goodnight':
      return R(182, 190, 66, 44, 16, white, 'transform="rotate(14 215 212)"') + C(196, 222, 10, skin) +
        `<text x="222" y="70" font-size="26" font-weight="bold" fill="#8B7CF0" stroke="none">Z</text><text x="240" y="52" font-size="19" font-weight="bold" fill="#8B7CF0" stroke="none">z</text><text x="254" y="38" font-size="14" font-weight="bold" fill="#8B7CF0" stroke="none">z</text>`
    default: return ''
  }
}

// 有背景时默认生成状态卡。透明表情仍可用 text 指定短句，date 可用于重绘历史卡。
function buildAvatarSvg(config, stateId, opts = {}) {
  const state = getState(stateId)
  const p = resolveParts(config)
  const { size = 512, showBackground = true, text = showBackground ? state.texts[0] : '', date = localDate() } = opts
  if (!Number.isFinite(size) || size <= 0) throw new RangeError('尺寸无效')
  const caption = Array.from(String(text)).slice(0, 15).join('')
  const skin = p.skin.color, hairColor = p.hairColor.color
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 300 300" fill="${ink}" font-family="sans-serif">
    ${showBackground ? `<rect x="0" y="0" width="300" height="300" rx="24" fill="${state.background}"/>` : ''}
    <g transform="translate(0 -8)" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
      ${backHair(p.hair.shape, hairColor)}
      ${E(150, 268, 62, 10, '#000000', 'opacity="0.08" stroke="none"')}
      ${P('M102 264C102 216 122 188 150 188C178 188 198 216 198 264Z', p.mainColor.color)}
      ${outfitDetail(p.outfit.shape, p.mainColor.color)}
      ${R(139, 176, 22, 22, 8, skin)}
      ${E(90, 128, 10, 14, skin)}${E(210, 128, 10, 14, skin)}
      ${P(facePaths[p.face.shape] || facePaths.round, skin)}
      ${E(104, 158, 11, 6.5, '#FF9D91', `stroke="none" opacity="${p.temperament.blush}"`)}
      ${E(196, 158, 11, 6.5, '#FF9D91', `stroke="none" opacity="${p.temperament.blush}"`)}
      ${fringe(p.hair.shape, hairColor)}
      ${brows(p.brows.shape, stateId)}
      ${eyes(p.eyes.shape, stateId)}
      ${mouth(p.mouth.shape, stateId)}
      ${braidDraw(p.hair.shape, hairColor)}
      ${accessoryDraw(p.accessory.shape, hairColor, p.mainColor.color)}
      <g id="action-${state.actionId}">${actions(stateId, p)}</g>
    </g>
    <g text-anchor="middle">
      ${caption ? `<text x="150" y="276" font-size="${Math.min(19, 270 / (caption.length || 1))}" font-weight="bold">${escapeXml(caption)}</text>` : ''}
      ${showBackground ? `<text x="150" y="295" font-size="11">${state.zh} · ${escapeXml(date)} · 仅供娱乐</text>` : ''}
    </g>
  </svg>`
}
const api = { buildAvatarSvg }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).avatarSvg = api
})()
