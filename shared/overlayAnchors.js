;(function () {
// 叠穿锚点正本（B 波修复：配饰按 slot 通用百分比贴片会把主体带歪——
// 星星墨镜盖满头就是实证）。改为逐只定稿角色标定头部/眼部/身体锚点：
// 帽子按头锚缩放对齐、眼镜按眼锚对齐，其余 slot 同理；缩放上限写死在
// CAPS，任何配饰不许超过上限喧宾夺主。
//
// 坐标口径：全部为母图画布的归一化分数（x 向右、y 向下，0..1），
// 母图 = assets/masters_alpha/<stem>_base.png（带 alpha 正本）。
// head.width = 头宽占画布宽的分数；eyes.span = 双眼外缘跨度（侧脸为
// 眼心向鼻尖方向的可戴跨度）；其余锚点为该部位的贴合中心。
// JSON 副本 shared/overlayAnchors.json 由本文件生成（tools 同步脚本），
// Python 合成链读 JSON、双端前端读本文件，tests/overlay_anchors.test.js
// 断言两份逐字一致，防漂移。
const CAPS = {
  // 单件配饰宽度上限（占画布宽分数）：防配饰喧宾夺主，写死不许运行时放宽。
  head: 0.60, face: 0.50, neck: 0.45, chest: 0.30,
  body: 0.55, hand: 0.30, back: 0.38, fx: 1.00
}
const RULES = {
  // 帽宽 = 头宽 × headWidthFactor（再受 CAPS.head 钳制）；
  // 帽底压进头顶的深度 = 帽宽 × sitDepthFactor（坐稳，不浮在头顶）。
  head: { widthFactor: 0.95, sitDepthFactor: 0.18 },
  // 眼镜宽 = 眼跨 × spanFactor（再受 CAPS.face 钳制），中心对眼锚。
  face: { widthFactor: 1.12 },
  neck: { widthFactor: 0.72 },   // 围巾/领结宽 = 头宽 × 此值
  chest: { widthFactor: 0.34 },  // 胸标宽 = 头宽 × 此值
  body: { widthFactor: 1.00, base: 'body' },  // 服装宽 = 体宽 × 此值（2026-12-28 收尾波改：不再由头宽驱动，小头宽物种服装不再被头宽压小）
  hand: { widthFactor: 0.55, base: 'body' },  // 手持宽 = 体宽 × 此值（同上）
  back: { widthFactor: 0.55 }    // 背饰宽 = 头宽 × 此值
}
const CHARACTERS = {
  // 2026-12-28 打磨波重标定：母图换 v5 品红键控版（造型转正脸），
  // 眼锚由母图暗色连通域实测（双眼 blob 中心），其余锚点按新母图
  // 逐只目测标定＋overlay_render 对照图复核。旧锚点对旧侧脸母图，不再适用。
  juanjuan: { name: '卷卷', master: 'assets/masters_alpha/01_juanjuan_base.png', size: [1408, 1760], view: 'front',
    note: '正脸双眼：发旋在头顶正中，帽心对发旋；眼锚实测双眼中心',
    anchors: {
      head: { cx: 0.502, topY: 0.120, width: 0.780, sit: 0.40 },
      eyes: { cx: 0.502, cy: 0.533, span: 0.434 },
      neck: { cx: 0.502, cy: 0.695 }, chest: { cx: 0.502, cy: 0.745 },
      body: { cx: 0.502, cy: 0.780, width: 0.689 }, hand: { cx: 0.095, cy: 0.640 },
      back: { cx: 0.900, cy: 0.450 } } },
  doudou: { name: '豆豆', master: 'assets/masters_alpha/02_doudou_base.png', size: [1408, 1760], view: 'front',
    note: '正脸略偏左：脸盘在身体左上，眼锚实测；手锚在前鳍',
    anchors: {
      head: { cx: 0.460, topY: 0.214, width: 0.600, sit: 0.34 },
      eyes: { cx: 0.460, cy: 0.440, span: 0.365 },
      neck: { cx: 0.460, cy: 0.625 }, chest: { cx: 0.465, cy: 0.665 },
      body: { cx: 0.500, cy: 0.700, width: 0.773 }, hand: { cx: 0.735, cy: 0.615 },
      back: { cx: 0.850, cy: 0.400 } } },
  mitata: { name: '蜜塌塌', master: 'assets/masters_alpha/03_mitata_base.png', size: [1408, 1760], view: 'front',
    note: '头顶正中是签名蜜滴：帽子压在蜜滴基部两侧，帽宽不得吞掉蜜滴',
    anchors: {
      head: { cx: 0.470, topY: 0.270, width: 0.740, sit: 0.34 },
      eyes: { cx: 0.454, cy: 0.573, span: 0.352 },
      neck: { cx: 0.465, cy: 0.705 }, chest: { cx: 0.470, cy: 0.760 },
      body: { cx: 0.490, cy: 0.750, width: 0.741 }, hand: { cx: 0.220, cy: 0.740 },
      back: { cx: 0.880, cy: 0.500 } } },
  tuanjiu: { name: '团啾', master: 'assets/masters_alpha/04_tuanjiu_base.png', size: [1600, 1600], view: 'front',
    note: '头顶双叶芽是签名点：帽沿落在芽基之下，不许盖住芽叶',
    anchors: {
      head: { cx: 0.500, topY: 0.270, width: 0.620, sit: 0.30 },
      eyes: { cx: 0.501, cy: 0.507, span: 0.379 },
      neck: { cx: 0.500, cy: 0.675 }, chest: { cx: 0.500, cy: 0.715 },
      body: { cx: 0.500, cy: 0.740, width: 0.678 }, hand: { cx: 0.175, cy: 0.560 },
      back: { cx: 0.810, cy: 0.450 } } },
  mianmian: { name: '棉棉', master: 'assets/masters_alpha/05_mianmian_base.png', size: [1600, 1600], view: 'front',
    note: '双圆耳占头顶两角：帽宽按两耳间距钳制（head.width 已按耳间净宽标定）',
    anchors: {
      head: { cx: 0.500, topY: 0.202, width: 0.420, sit: 0.24 },
      eyes: { cx: 0.498, cy: 0.494, span: 0.243 },
      neck: { cx: 0.500, cy: 0.625 }, chest: { cx: 0.500, cy: 0.695 },
      body: { cx: 0.500, cy: 0.720, width: 0.438 }, hand: { cx: 0.235, cy: 0.660 },
      back: { cx: 0.770, cy: 0.440 } } },
  wenwen: { name: '温温', master: 'assets/masters_alpha/06_wenwen_base.png', size: [1792, 1344], view: 'front-left',
    note: '长身趴姿、头在画布左侧四分之三脸：一切锚点跟头走，禁止按画布中心定位；头顶白巾为底图自带元素，帽子压巾基部；body.width 为横长体手动定值 0.400（行宽量法测的是身长、不适用）',
    anchors: {
      head: { cx: 0.330, topY: 0.146, width: 0.500, sit: 0.22 },
      eyes: { cx: 0.318, cy: 0.540, span: 0.325 },
      neck: { cx: 0.335, cy: 0.790 }, chest: { cx: 0.350, cy: 0.845 },
      body: { cx: 0.550, cy: 0.600, width: 0.400 }, hand: { cx: 0.300, cy: 0.885 },
      back: { cx: 0.630, cy: 0.185 } } },
  pengpeng: { name: '蓬蓬', master: 'assets/masters_alpha/07_pengpeng_base.png', size: [1600, 1600], view: 'front',
    note: '爆炸头占上半画布：帽子坐进绒毛里（topY 取绒毛顶），眼镜按脸盘眼锚、不按绒毛外缘；手锚在左侧小臂（2026-12-28 收口波按母图实测修正：旧值 0.185/0.790 落在轮廓外空处，手持件整件悬空）',
    anchors: {
      head: { cx: 0.505, topY: 0.096, width: 0.740 },
      eyes: { cx: 0.477, cy: 0.612, span: 0.294 },
      neck: { cx: 0.480, cy: 0.765 }, chest: { cx: 0.480, cy: 0.830 },
      body: { cx: 0.500, cy: 0.800, width: 0.501 }, hand: { cx: 0.235, cy: 0.705 },
      back: { cx: 0.840, cy: 0.380 } } },
  // —— 物种 10 只（2026-12-28 配饰实拍核验波标定）：此前物种无锚点，
  // 佩戴只保存不渲染（Wang 点名「配饰到底做好没有」即此缺口）。母图 =
  // assets/<id>/masters/base_full.png（512×512 奶油底全身图，spoon_rabbit
  // 在 assets/rabbit/）；眼锚由暗色连通域实测＋逐只目测校准，头宽取
  // 眼行颊宽（耳/冠羽不计入帽宽），标定法与定稿 7 只同口径。
  cat: { name: '呆毛尖尾猫', master: 'assets/cat/masters/base_full.png', size: [512, 512], view: 'front',
    note: '双耳立起、头顶呆毛：帽坐两耳之间（sit 深压），眼锚实测双眼中心',
    anchors: {
      head: { cx: 0.475, topY: 0.150, width: 0.550, sit: 0.34 },
      eyes: { cx: 0.475, cy: 0.435, span: 0.290 },
      neck: { cx: 0.475, cy: 0.630 }, chest: { cx: 0.475, cy: 0.680 },
      body: { cx: 0.480, cy: 0.720, width: 0.436 }, hand: { cx: 0.335, cy: 0.800 },
      back: { cx: 0.790, cy: 0.470 } } },
  dog: { name: '垂耳眉点狗', master: 'assets/dog/masters/base_full.png', size: [512, 512], view: 'front',
    note: '长耳垂在头两侧：帽宽只取颅顶（不含垂耳），眉点在眼上方不许被镜框压住',
    anchors: {
      head: { cx: 0.465, topY: 0.150, width: 0.480, sit: 0.34 },
      eyes: { cx: 0.500, cy: 0.405, span: 0.230 },
      neck: { cx: 0.465, cy: 0.610 }, chest: { cx: 0.465, cy: 0.680 },
      body: { cx: 0.470, cy: 0.730, width: 0.445 }, hand: { cx: 0.350, cy: 0.845 },
      back: { cx: 0.875, cy: 0.520 } } },
  spoon_rabbit: { name: '折耳兔', master: 'assets/rabbit/masters/base_full.png', size: [512, 512], view: 'front',
    note: '一耳垂一耳立：帽坐颅顶、避开立耳根；头宽只取脸盘（不含垂耳）',
    anchors: {
      head: { cx: 0.490, topY: 0.235, width: 0.380, sit: 0.22 },
      eyes: { cx: 0.505, cy: 0.520, span: 0.205 },
      neck: { cx: 0.490, cy: 0.645 }, chest: { cx: 0.490, cy: 0.680 },
      body: { cx: 0.490, cy: 0.740, width: 0.404 }, hand: { cx: 0.360, cy: 0.820 },
      back: { cx: 0.780, cy: 0.580 } } },
  koala: { name: '圆耳大鼻考拉', master: 'assets/koala/masters/base_full.png', size: [512, 512], view: 'front',
    note: '双耳横张、巨鼻居中：帽坐两耳之间（sit 深压进耳根），眼锚实测双眼中心；颈锚在下巴之下，不许压鼻',
    anchors: {
      head: { cx: 0.495, topY: 0.117, width: 0.520, sit: 0.300 },
      eyes: { cx: 0.500, cy: 0.381, span: 0.236 },
      neck: { cx: 0.490, cy: 0.600 }, chest: { cx: 0.490, cy: 0.670 },
      body: { cx: 0.470, cy: 0.740, width: 0.740 }, hand: { cx: 0.235, cy: 0.600 },
      back: { cx: 0.720, cy: 0.450 } } },
  hedgehog: { name: '圆丘背刺猬', master: 'assets/hedgehog/masters/base_full.png', size: [512, 512], view: 'front',
    note: '圆丘背占满上半：帽坐丘顶（topY 取丘顶），脸盘居中、眼锚按脸盘标',
    anchors: {
      head: { cx: 0.510, topY: 0.115, width: 0.560, sit: 0.25 },
      eyes: { cx: 0.505, cy: 0.520, span: 0.210 },
      neck: { cx: 0.505, cy: 0.640 }, chest: { cx: 0.505, cy: 0.680 },
      body: { cx: 0.505, cy: 0.750, width: 0.641 }, hand: { cx: 0.260, cy: 0.660 },
      back: { cx: 0.860, cy: 0.420 } } },
  elephant: { name: '短勺鼻小象', master: 'assets/elephant/masters/base_full.png', size: [512, 512], view: 'front',
    note: '大耳张在头两侧：帽宽只取颅顶圆顶（不含耳），鼻梁在眼锚正下方、镜桥避鼻',
    anchors: {
      head: { cx: 0.475, topY: 0.210, width: 0.400, sit: 0.22 },
      eyes: { cx: 0.500, cy: 0.454, span: 0.240 },
      neck: { cx: 0.470, cy: 0.600 }, chest: { cx: 0.470, cy: 0.670 },
      body: { cx: 0.475, cy: 0.740, width: 0.537 }, hand: { cx: 0.315, cy: 0.820 },
      back: { cx: 0.845, cy: 0.560 } } },
  owl: { name: '眉月羽冠猫头鹰', master: 'assets/owl/masters/base_full.png', size: [512, 512], view: 'front',
    note: '眉月双角立在头顶两侧：帽坐双角之间（topY 取角根），脸盘心形、眼大而近',
    anchors: {
      head: { cx: 0.475, topY: 0.115, width: 0.440, sit: 0.45 },
      eyes: { cx: 0.490, cy: 0.480, span: 0.235 },
      neck: { cx: 0.485, cy: 0.585 }, chest: { cx: 0.485, cy: 0.660 },
      body: { cx: 0.480, cy: 0.740, width: 0.615 }, hand: { cx: 0.245, cy: 0.660 },
      back: { cx: 0.755, cy: 0.440 } } },
  otter: { name: '抱石腮托水獭', master: 'assets/otter/masters/base_full.png', size: [512, 512], view: 'front',
    note: '右爪抱石贴腮（签名点）：手持锚避开抱石爪、取左爪；颈锚在抱石下缘之下',
    anchors: {
      head: { cx: 0.465, topY: 0.215, width: 0.460 },
      eyes: { cx: 0.485, cy: 0.440, span: 0.260 },
      neck: { cx: 0.470, cy: 0.570 }, chest: { cx: 0.470, cy: 0.640 },
      body: { cx: 0.470, cy: 0.720, width: 0.480 }, hand: { cx: 0.335, cy: 0.600 },
      back: { cx: 0.725, cy: 0.420 } } },
  hamster: { name: '满兜颊仓鼠', master: 'assets/hamster/masters/base_full.png', size: [512, 512], view: 'front',
    note: '腮兜鼓满占脸宽：帽宽只取颅顶（不含腮），双爪合在胸前——手持锚取合爪位',
    anchors: {
      head: { cx: 0.475, topY: 0.160, width: 0.420, sit: 0.25 },
      eyes: { cx: 0.495, cy: 0.370, span: 0.240 },
      neck: { cx: 0.480, cy: 0.575 }, chest: { cx: 0.480, cy: 0.640 },
      body: { cx: 0.480, cy: 0.720, width: 0.584 }, hand: { cx: 0.475, cy: 0.620 },
      back: { cx: 0.775, cy: 0.420 } } },
  parrot: { name: '扇冠羽鹦鹉', master: 'assets/parrot/masters/base_full.png', size: [512, 512], view: 'front',
    note: '扇冠立在头顶：帽坐冠根（sit 深压、帽宽只取头宽），头窄身圆、锚点按头标',
    anchors: {
      head: { cx: 0.475, topY: 0.115, width: 0.300, sit: 0.65 },
      eyes: { cx: 0.500, cy: 0.476, span: 0.190 },
      neck: { cx: 0.490, cy: 0.575 }, chest: { cx: 0.490, cy: 0.640 },
      body: { cx: 0.485, cy: 0.720, width: 0.480 }, hand: { cx: 0.315, cy: 0.620 },
      back: { cx: 0.660, cy: 0.450 } } },
  jiutuan: { name: '揪团', master: 'assets/jiutuan/masters/base_full.png', size: [512, 512], view: 'front',
    note: '头顶正中一颗捏合圆揪是签名：帽只许坐颅顶后侧、揪零遮挡（sit 浅）；圆头圆身一体无颈，颈锚取下巴下缘',
    anchors: {
      head: { cx: 0.500, topY: 0.195, width: 0.620, sit: 0.18 },
      eyes: { cx: 0.500, cy: 0.518, span: 0.316 },
      neck: { cx: 0.500, cy: 0.660 }, chest: { cx: 0.500, cy: 0.700 },
      body: { cx: 0.500, cy: 0.760, width: 0.730 }, hand: { cx: 0.160, cy: 0.660 },
      back: { cx: 0.840, cy: 0.550 } } }
}
const ORDER = ['juanjuan', 'doudou', 'mitata', 'tuanjiu', 'mianmian', 'wenwen', 'pengpeng']
const ANCHOR_SLOTS = ['head', 'eyes', 'neck', 'chest', 'body', 'hand', 'back']
// slot（renderedDress 的 slot 名）→ 锚点名
const SLOT_ANCHOR = { head: 'head', face: 'eyes', neck: 'neck', chest: 'chest',
  body: 'body', hand: 'hand', back: 'back', fx: null, room: null, pose: null }

function getCharacter(id) {
  const c = CHARACTERS[id]
  if (!c) throw new Error('未知定稿角色：' + id)
  return c
}
// 计算一件配饰在某角色身上的贴合框（归一化分数）：
// 返回 {cx, cy, width} —— 成品图中心与宽度，调用方按自身画布换算像素。
// fx/room/pose 无身体锚点，返回 null（全幅/地面/整图替换口径，不走锚点叠穿）。
function placementFor(charId, slot) {
  const anchorName = SLOT_ANCHOR[slot]
  if (anchorName === undefined) throw new Error('未知 slot：' + slot)
  if (anchorName === null) return null
  const { anchors } = getCharacter(charId)
  const headW = anchors.head.width
  const cap = CAPS[slot]
  if (slot === 'head') {
    const width = Math.min(headW * RULES.head.widthFactor, cap)
    // 帽底 = 头顶 + 压入深度；深度以帽宽（X 分数）计，按画布宽高比换算成 Y 分数。
    const aspect = (getCharacter(charId).size || [1, 1])
    const depthY = width * (anchors.head.sit ?? RULES.head.sitDepthFactor) * (aspect[0] / aspect[1])
    return { cx: anchors.head.cx, bottomY: anchors.head.topY + depthY,
      width, kind: 'bottomAligned' }
  }
  if (slot === 'face') {
    const width = Math.min(anchors.eyes.span * RULES.face.widthFactor, cap)
    return { cx: anchors.eyes.cx, cy: anchors.eyes.cy, width, kind: 'centered' }
  }
  const a = anchors[anchorName]
  // 尺寸来源：RULES[slot].base === 'body' 的 slot（body/hand）按体宽计，
  // 其余按头宽计。体宽 = body 锚点行处的躯干横宽（母图实测，温温为
  // 横长体、行宽量法不适用，手动定值并在锚点 note 注明）。
  const baseW = RULES[slot].base === 'body' ? anchors.body.width : headW
  const width = Math.min(baseW * RULES[slot].widthFactor, cap)
  return { cx: a.cx, cy: a.cy, width, kind: 'centered' }
}

const api = { CAPS, RULES, CHARACTERS, ORDER, ANCHOR_SLOTS, SLOT_ANCHOR, getCharacter, placementFor }
if (typeof module !== 'undefined' && module.exports) module.exports = api
else (globalThis.DailyAvatar ||= {}).overlayAnchors = api
})()
