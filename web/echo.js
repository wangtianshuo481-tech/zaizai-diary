;(function () {
  const { rabbit } = DailyAvatar

  // 只有原图加载成功、表达完整进入可见区域且页面仍在前台，才提交观看。
  // 环境无法核实呈现时保持沉默。重复渲染还会由账本按表达去重。
  function observe(main, record) {
    if (typeof IntersectionObserver !== 'function' || typeof requestAnimationFrame !== 'function') return () => {}
    const visible = new Set()
    let stopped = false
    const nav = document.querySelector('nav')
    const bottom = () => nav.getBoundingClientRect().top
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio === 1) {
          visible.add(entry.target)
          check(entry.target)
        } else visible.delete(entry.target)
      }
    }, { threshold:1, rootMargin:'0px 0px -' + Math.max(0, window.innerHeight - bottom()) + 'px 0px' })
    function check(node) {
      const image = node.querySelector('img.pose')
      if (!image.complete || !image.naturalWidth || !visible.has(node)) return
      requestAnimationFrame(() => {
        if (stopped || !node.isConnected || !visible.has(node) || document.visibilityState !== 'visible') return
        const rect = node.getBoundingClientRect()
        if (!rect.width || !rect.height || rect.top < 0 || rect.bottom > bottom()) return
        visible.delete(node)
        observer.unobserve(node)
        try { record(node.dataset.expression) } catch { /* 权限变化、保存失败均不补造回执。 */ }
      })
    }
    const resume = () => visible.forEach(check)
    for (const node of main.querySelectorAll('[data-expression]')) {
      node.querySelector('img.pose').addEventListener('load', () => check(node), { once:true })
      observer.observe(node)
    }
    document.addEventListener('visibilitychange', resume)
    return () => {
      stopped = true
      observer.disconnect()
      visible.clear()
      document.removeEventListener('visibilitychange', resume)
    }
  }

  // 使用真实的宠物图和原生 GIF。一只宠物只保留当前动作，切页时一起清理。
  // 目标物种决定素材：拍一拍和逗一逗都落到探头动作，帮喂用喂食反馈，送礼用道谢。
  const playing = new Map()
  function play(root, kind, speciesId) {
    if (!root || playing.get(root)?.kind === kind) return
    playing.get(root)?.stop()
    const sp = DailyAvatar.species.get(speciesId)
    const tease = kind === 'tease' || kind === 'pat'
    const action = sp.byId[tease ? 'peek' : kind === 'helpfeed' ? 'feed' : 'thanks']
    const layer = new Image()
    layer.className = 'friend-motion'
    layer.alt = action.name
    let timer
    function stop() {
      clearTimeout(timer)
      layer.onload = layer.onerror = null
      layer.remove()
      root.classList.remove('squash')
      playing.delete(root)
    }
    playing.set(root, { kind, stop })
    if (tease) root.classList.add('squash')
    layer.onerror = stop
    layer.onload = () => {
      root.append(layer)
      // rebuild-1 的 feed 和 thanks 均为 15 帧、1920ms。
      timer = setTimeout(stop, tease ? 900 : action.durationMs || 1920)
    }
    layer.src = sp.webPath(tease ? action.master : action.gif)
  }
  function clear() {
    for (const motion of playing.values()) motion.stop()
  }
  DailyAvatar.echoUI = { observe, play, clear }
})()
