;(function () {
'use strict'
// 定制页实时预览的 canvas 近似合成（worn_real JS 版）：替代 <img> 直贴的
// 旧平贴观感。数学口径全部走 shared/wornCanvas.js（由 worn_params.json
// 生成、与 Python tools/worn_real.py 的 grade/SHADOW/倾角/Z 序同源）：
// 逐件按锚点 placementFor 落位（先 alpha 紧裁，同 Python trim_alpha）、
// 高光色温+明度同源调色、接触影（剪影暖暗色下移+模糊）、实测倾角旋转
// （PIL rotate(a) ≡ canvas rotate(-a)，故画布角取 -tiltDeg）。
// fx 槽最后全幅直画（无调色无影无倾角）。任一图加载/绘制失败整链放弃，
// DOM <img> 层原样保留作回退；成功才给容器加 worn-enhanced 隐藏原 img。
const DA = () => globalThis.DailyAvatar || {}
const loadImg = src => new Promise((resolve, reject) => {
  const im = new Image()
  im.onload = () => resolve(im)
  im.onerror = () => reject(new Error('img load failed: ' + src))
  im.src = src
})
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }

// 件像素统计（与 Python grade 的输入同口径）：实心像素 a>200；
// 高光色温 = 实心像素中 lum ≥ p70（线性插值百分位）的均值；
// itemSolidLum = 实心像素平均明度（lum 取 RGB 均值，同 Python）。
function itemStats(data, w, h) {
  const lums = []
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] > 200) lums.push((data[i] + data[i + 1] + data[i + 2]) / 3)
  }
  if (lums.length < 50) return null
  const sorted = [...lums].sort((a, b) => a - b)
  const rank = 0.70 * (sorted.length - 1)
  const lo = Math.floor(rank), hi = Math.ceil(rank)
  const p70 = sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo)
  let sr = 0, sg = 0, sb = 0, n = 0, sl = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] <= 200) continue
    const lum = (data[i] + data[i + 1] + data[i + 2]) / 3
    sl += lum
    if (lum >= p70) { sr += data[i]; sg += data[i + 1]; sb += data[i + 2]; n++ }
  }
  if (!n) return null
  return { tint: [sr / n, sg / n, sb / n], solidLum: sl / lums.length }
}

// 把一件图处理成可绘制的离屏 canvas：紧裁 alpha 包围盒（a>25 近似
// Python 的主连通域保留+trim）→ 缩放到目标宽高 → gradeGains 逐通道增益。
function prepareItemCanvas(img, charId, plan, tw, th) {
  const nw = img.naturalWidth, nh = img.naturalHeight
  if (!nw || !nh) throw new Error('natural size 0')
  const full = mkCanvas(nw, nh)
  full.getContext('2d').drawImage(img, 0, 0)
  const src = full.getContext('2d').getImageData(0, 0, nw, nh)
  let x0 = nw, y0 = nh, x1 = -1, y1 = -1
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    if (src.data[(y * nw + x) * 4 + 3] > 25) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
    }
  }
  if (x1 < 0) throw new Error('item all transparent')
  const sw = x1 - x0 + 1, sh = y1 - y0 + 1
  const out = mkCanvas(Math.max(1, Math.round(tw)), Math.max(1, Math.round(th)))
  const ctx = out.getContext('2d')
  ctx.drawImage(full, x0, y0, sw, sh, 0, 0, out.width, out.height)
  if (plan.grade) {
    const wc = DA().wornCanvas
    const id = ctx.getImageData(0, 0, out.width, out.height)
    const st = itemStats(id.data, out.width, out.height)
    if (st) {
      // 两段式（同 Python grade 定版）：色温乘增益钳 [0.85,1.15]（无明度
      // 乘法）→ 按增益后高光色温逐通道加性回正 δ（钳 ±12）。
      const g = wc.gradeGains(st.tint, st.solidLum, charId)
      const d = id.data
      for (let i = 0; i < d.length; i += 4) {
        d[i] = Math.min(255, d[i] * g[0])
        d[i + 1] = Math.min(255, d[i + 1] * g[1])
        d[i + 2] = Math.min(255, d[i + 2] * g[2])
      }
      const st2 = itemStats(d, out.width, out.height)
      if (st2) {
        const delta = wc.gradeDelta(st2.tint, charId)
        for (let i = 0; i < d.length; i += 4) {
          d[i] += delta[0]; d[i + 1] += delta[1]; d[i + 2] += delta[2]
        }
      }
      ctx.putImageData(id, 0, 0)
    }
  }
  return { canvas: out, aspect: sh / sw }
}

// 合成核心（验收脚本亦复用）：baseSrc 母图 + items=[{slot, src}] → canvas。
// 画布 = 母图 natural 尺寸；件按 placementFor 落位、按 layerPlan 的
// Z 序逐件：先接触影、后旋转本体；fx 最后全幅直画。
async function compose(charId, baseSrc, items) {
  const { overlayAnchors, wornCanvas } = DA()
  if (!overlayAnchors || !wornCanvas) throw new Error('worn deps missing')
  const base = await loadImg(baseSrc)
  const W = base.naturalWidth, H = base.naturalHeight
  if (!W || !H) throw new Error('base size 0')
  const canvas = mkCanvas(W, H)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(base, 0, 0)
  const jobs = []
  for (const it of items) {
    const plan = wornCanvas.layerPlan(charId, it.slot)
    jobs.push({ ...it, plan, img: await loadImg(it.src) })
  }
  jobs.sort((a, b) => a.plan.z - b.plan.z)
  for (const job of jobs) {
    const { plan, img } = job
    if (plan.fx) { ctx.drawImage(img, 0, 0, W, H); continue }
    const p = overlayAnchors.placementFor(charId, job.slot)
    if (!p) continue
    const tw = p.width * W
    // 先以单位高度探 aspect：prepare 需要目标宽高，用源紧裁比先算 th。
    const probe = prepareItemCanvas(img, charId, { grade: false }, 8, 8)
    const th = tw * probe.aspect
    const item = prepareItemCanvas(img, charId, plan, tw, th)
    const cx = p.cx * W
    const cy = p.kind === 'bottomAligned' ? p.bottomY * H - th / 2 : p.cy * H
    const rad = -plan.tiltDeg * Math.PI / 180 // PIL rotate(a) ≡ canvas rotate(-a)
    if (plan.shadow) {
      const sh = mkCanvas(item.canvas.width, item.canvas.height)
      const sctx = sh.getContext('2d')
      sctx.drawImage(item.canvas, 0, 0)
      sctx.globalCompositeOperation = 'source-in'
      sctx.fillStyle = '#5d4a3c' // 暖暗色（同 Python darken 的暖向压暗）
      sctx.fillRect(0, 0, sh.width, sh.height)
      ctx.save()
      ctx.translate(cx, cy + plan.shadow.dyFrac * H)
      ctx.rotate(rad)
      ctx.globalAlpha = plan.shadow.strength
      try { ctx.filter = `blur(${Math.max(0.6, plan.shadow.blurFrac * W).toFixed(1)}px)` } catch {}
      ctx.drawImage(sh, -tw / 2, -th / 2, tw, th)
      ctx.restore()
      ctx.globalAlpha = 1
      try { ctx.filter = 'none' } catch {}
    }
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(rad)
    ctx.drawImage(item.canvas, -tw / 2, -th / 2, tw, th)
    ctx.restore()
  }
  return canvas
}

// 预览增强：收 .rabbit-preview 的母图与全部锚点层，合成后插入 canvas
// 并隐藏原 img；失败整链放弃（不加 class、不插 canvas）。
let enhanceToken = 0
async function enhance(charId) {
  const box = document.querySelector('.rabbit-preview')
  if (!box || !charId) return
  const pose = box.querySelector('img.pose')
  if (!pose) return
  const token = ++enhanceToken
  try {
    const layers = [...box.querySelectorAll('img.anchored-layer')]
    const items = layers.map(el => {
      const slot = [...el.classList].find(c => c.startsWith('slot-'))?.slice(5)
      return slot ? { slot, src: el.getAttribute('src') } : null
    }).filter(Boolean)
    if (!items.length) return
    const canvas = await compose(charId, pose.getAttribute('src'), items)
    if (token !== enhanceToken || !document.contains(box)) return
    canvas.className = 'worn-canvas'
    canvas.setAttribute('aria-hidden', 'true')
    box.appendChild(canvas)
    box.classList.add('worn-enhanced')
  } catch { /* 回退 DOM 直贴 */ }
}
globalThis.__wornCompose = compose
globalThis.__wornCanvasEnhance = enhance
})()
