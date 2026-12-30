;(function () {
// GENERATED FILE — 由 tools/sync_worn_params_js.py 从 shared/worn_params.json
// 生成（源：tools/worn_real.py --measure 的逐只实测参数），勿手改本文件；
// 改参数先改 worn_params.json 再重跑同步脚本。
// 纯数学模块（无 DOM）：逐只参数表 PARAMS + gradeGains（与 Python grade()
// 同钳制）+ layerPlan（倾角/接触影/Z 序，与 worn_real.py 口径一致）。
// 绘制注意：Python PIL rotate(a) 与 canvas rotate 方向相反——canvas 侧
// 实际旋转角 = -tiltDeg（实测对齐，见 docs/shots_worn_real2/js_compare.json）。
const PARAMS = {
 "juanjuan": {
  "eyes": {
   "L": [
    0.3299728617025634,
    0.5331925403874622
   ],
   "R": [
    0.673225860280022,
    0.533362304582466
   ],
   "tiltDeg": 0.03542128796870106
  },
  "lightTint": [
   252.2,
   244.7,
   239.0
  ],
  "fgLum": 209.2477370166599,
  "view": "front",
  "yawDeg": 0.0
 },
 "doudou": {
  "eyes": {
   "L": [
    0.33153177105697923,
    0.4341459487194416
   ],
   "R": [
    0.590219231074236,
    0.4447237339043031
   ],
   "tiltDeg": 2.9259994427263956
  },
  "lightTint": [
   250.3,
   244.7,
   241.9
  ],
  "fgLum": 209.9828104736593,
  "view": "front",
  "yawDeg": 0.0
 },
 "mitata": {
  "eyes": {
   "L": [
    0.3253147101075586,
    0.5689508742203232
   ],
   "R": [
    0.5809178307473473,
    0.5779764517681223
   ],
   "tiltDeg": 2.527316890918446
  },
  "lightTint": [
   253.0,
   229.9,
   202.4
  ],
  "fgLum": 182.63580444440623,
  "view": "front",
  "yawDeg": 0.0
 },
 "tuanjiu": {
  "eyes": {
   "L": [
    0.3683164995949777,
    0.50905626645403
   ],
   "R": [
    0.6324739746195539,
    0.5105547738169689
   ],
   "tiltDeg": 0.3250228920881648
  },
  "lightTint": [
   253.4,
   234.0,
   179.1
  ],
  "fgLum": 189.06274070609186,
  "view": "front",
  "yawDeg": 0.0
 },
 "mianmian": {
  "eyes": {
   "L": [
    0.4092867502030398,
    0.49343666608655296
   ],
   "R": [
    0.5854502450980392,
    0.4938061274509804
   ],
   "tiltDeg": 0.12016420229831422
  },
  "lightTint": [
   251.0,
   246.5,
   244.6
  ],
  "fgLum": 214.52087374901697,
  "view": "front",
  "yawDeg": 0.0
 },
 "wenwen": {
  "eyes": {
   "L": [
    0.19462784215353449,
    0.5283727687126978
   ],
   "R": [
    0.4428489092776234,
    0.5539897635644441
   ],
   "tiltDeg": 4.425969238311545
  },
  "lightTint": [
   244.4,
   216.1,
   199.9
  ],
  "fgLum": 166.58764800643425,
  "view": "front-left",
  "yawDeg": 26.0
 },
 "pengpeng": {
  "eyes": {
   "L": [
    0.37278307126986837,
    0.610441537771321
   ],
   "R": [
    0.5819745453292918,
    0.6120400334114081
   ],
   "tiltDeg": 0.4378059461858626
  },
  "lightTint": [
   251.7,
   247.0,
   243.3
  ],
  "fgLum": 210.6798363628258,
  "view": "front",
  "yawDeg": 0.0
 },
 "cat": {
  "eyes": {
   "L": [
    0.3940632413997628,
    0.44167848272538557
   ],
   "R": [
    0.599612159212402,
    0.43799698191375624
   ],
   "tiltDeg": -1.026091064923047
  },
  "lightTint": [
   246.1,
   216.7,
   183.9
  ],
  "fgLum": 158.00318061927874,
  "view": "front",
  "yawDeg": 0.0
 },
 "dog": {
  "eyes": {
   "L": [
    0.38652897744417625,
    0.41049571891973446
   ],
   "R": [
    0.6134257758471646,
    0.4092364172717842
   ],
   "tiltDeg": -0.31799447690177984
  },
  "lightTint": [
   251.1,
   221.6,
   172.2
  ],
  "fgLum": 171.00054836261887,
  "view": "front",
  "yawDeg": 0.0
 },
 "spoon_rabbit": {
  "eyes": {
   "L": [
    0.4022561513704319,
    0.5202028394933554
   ],
   "R": [
    0.6065591999540862,
    0.5203652289944903
   ],
   "tiltDeg": 0.04554132284053382
  },
  "lightTint": [
   247.1,
   221.9,
   195.5
  ],
  "fgLum": 185.73889773646968,
  "view": "front",
  "yawDeg": 0.0
 },
 "koala": {
  "eyes": {
   "L": [
    0.38300479609073357,
    0.3853839888996139
   ],
   "R": [
    0.6152791714449541,
    0.3869830490252294
   ],
   "tiltDeg": 0.3944384690371959
  },
  "lightTint": [
   229.1,
   214.1,
   205.2
  ],
  "fgLum": 160.56460575110947,
  "view": "front",
  "yawDeg": 0.0
 },
 "hedgehog": {
  "eyes": {
   "L": [
    0.40077758407194997,
    0.5211911007559958
   ],
   "R": [
    0.6073963994565217,
    0.5212911854619565
   ],
   "tiltDeg": 0.027753671833709335
  },
  "lightTint": [
   246.4,
   226.2,
   204.8
  ],
  "fgLum": 145.5734795387746,
  "view": "front",
  "yawDeg": 0.0
 },
 "elephant": {
  "eyes": {
   "L": [
    0.37834194161115736,
    0.45544728351373853
   ],
   "R": [
    0.6186068408378136,
    0.45542814740143367
   ],
   "tiltDeg": -0.004563373478888055
  },
  "lightTint": [
   220.0,
   201.1,
   182.5
  ],
  "fgLum": 144.03128113677533,
  "view": "front",
  "yawDeg": 0.0
 },
 "owl": {
  "eyes": {
   "L": [
    0.38409088036003236,
    0.4821959066545307
   ],
   "R": [
    0.6100127211210571,
    0.4818124600383632
   ],
   "tiltDeg": -0.09724536417119592
  },
  "lightTint": [
   249.5,
   233.0,
   216.8
  ],
  "fgLum": 174.92422088407966,
  "view": "front",
  "yawDeg": 0.0
 },
 "otter": {
  "eyes": {
   "L": [
    0.3796770587657233,
    0.4525630159198113
   ],
   "R": [
    0.6182151821976534,
    0.4551204309566787
   ],
   "tiltDeg": 0.6142560029185665
  },
  "lightTint": [
   241.1,
   214.3,
   191.7
  ],
  "fgLum": 141.25843046640992,
  "view": "front",
  "yawDeg": 0.0
 },
 "hamster": {
  "eyes": {
   "L": [
    0.3897425043567807,
    0.3687297013624842
   ],
   "R": [
    0.6074554851816444,
    0.3748394180210325
   ],
   "tiltDeg": 1.6074793738512991
  },
  "lightTint": [
   245.2,
   220.3,
   190.3
  ],
  "fgLum": 177.49826910983683,
  "view": "front",
  "yawDeg": 0.0
 },
 "parrot": {
  "eyes": {
   "L": [
    0.40497741370010787,
    0.4761031890507012
   ],
   "R": [
    0.5930729502255154,
    0.47923294539304123
   ],
   "tiltDeg": 0.9532670802301417
  },
  "lightTint": [
   249.4,
   231.8,
   182.8
  ],
  "fgLum": 165.54255087331123,
  "view": "front",
  "yawDeg": 0.0
 }
}
const SHADOW = {
  // slot -> [强度, 下移(相对画布高), 模糊(相对画布宽)]，同 worn_real.SHADOW；
  // chest 为 Python Z_ORDER 外的附加槽，影参取 (0.30, 0.005, 0.004)。
  head: [0.34, 0.006, 0.004], face: [0.30, 0.0035, 0.003],
  neck: [0.34, 0.006, 0.004], body: [0.26, 0.005, 0.004],
  back: [0.30, 0.005, 0.004], hand: [0.30, 0.005, 0.004],
  chest: [0.30, 0.005, 0.004]
}
const Z_ORDER = ['back', 'body', 'chest', 'hand', 'neck', 'head', 'face']
const HAND_EXTRA_TILT = -4.0 // 手持件自然垂倾，同 worn_real.HAND_EXTRA_TILT
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
function charParams(charId) {
  const p = PARAMS[charId]
  if (!p) return null
  return { tiltDeg: p.eyes.tiltDeg, lightTint: [...p.lightTint],
    fgLum: p.fgLum, yawDeg: p.yawDeg || 0 }
}
// 与 Python grade() 定版同口径：入参为件的实心像素（a>200）高光色温
// itemTint（lum≥p70 均值）；返回逐通道色温增益 [r,g,b]，钳 [0.85,1.15]。
// 不再乘明度标量（旧 [0.90,1.05] 半步增益已废除：它把已对齐的色温
// 向量均匀拉偏）；itemSolidLum 参数保留仅为签名兼容，不参与计算。
function gradeGains(itemTint, itemSolidLum, charId) {
  const m = charParams(charId)
  if (!m || !itemTint) return [1, 1, 1]
  return m.lightTint.map((t, i) => clamp(t / Math.max(itemTint[i], 1.0), 0.85, 1.15))
}
// 加性色温回正（grade 第二段）：入参为乘增益后的高光色温 tintAfter，
// 返回 δ = target − tintAfter 逐通道钳 ±12，绘制侧逐像素相加。
function gradeDelta(tintAfter, charId) {
  const m = charParams(charId)
  if (!m || !tintAfter) return [0, 0, 0]
  return m.lightTint.map((t, i) => clamp(t - tintAfter[i], -12, 12))
}
// 单件绘制计划：倾角（hand 另加 -4°）、接触影参数、Z 序。
// fx 无锚点全幅口径：z 最大最后画、无调色无影无倾角（grade:false）。
function layerPlan(charId, slot) {
  const m = charParams(charId)
  const tilt = m ? m.tiltDeg : 0
  if (slot === 'fx') return { slot, tiltDeg: 0, z: 100, fx: true, grade: false, shadow: null }
  const s = SHADOW[slot]
  const z = Z_ORDER.indexOf(slot)
  return { slot, tiltDeg: slot === 'hand' ? tilt + HAND_EXTRA_TILT : tilt,
    z: z < 0 ? 50 : z, fx: false, grade: true,
    shadow: s ? { strength: s[0], dyFrac: s[1], blurFrac: s[2] } : null,
    yawDeg: m ? m.yawDeg : 0 }
}
const api = { PARAMS, SHADOW, Z_ORDER, HAND_EXTRA_TILT, charParams, gradeGains, gradeDelta, layerPlan }
if (typeof module !== 'undefined' && module.exports) module.exports = api
else (globalThis.DailyAvatar ||= {}).wornCanvas = api
})()
