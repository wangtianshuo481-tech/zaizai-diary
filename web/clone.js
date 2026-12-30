'use strict'
// 分身独立页：只消费 shared/clone_travel.js 的正本导出面，不另写业务逻辑。
// 口径与正本一致——出发游历的是分身，本体留在主人身边从不缺席；分身
// 寄回见闻，归来时经历汇回本体记忆，汇回后分身消散、回到一只宠物。
;(function () {
  const ct = (globalThis.DailyAvatar || {}).cloneTravel
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const $ = id => document.querySelector('#' + id)
  const PETS = [
    { rosterId: 'elephant', petName: '卷卷' },
    { rosterId: 'dog', petName: '豆豆' },
    { rosterId: 'hedgehog', petName: '刺刺' }
  ]
  const START_DATE = '2026-12-28'
  let current = PETS[0]

  function render() {
    const sc = ct.runScenario({ rosterId: current.rosterId,
      petName: current.petName, startDate: START_DATE })
    $('clone-pets').innerHTML = PETS.map(p =>
      `<button type="button" data-do="pet" data-value="${esc(p.rosterId)}"` +
      `${p.rosterId === current.rosterId ? ' class="active"' : ''}>${esc(p.petName)}</button>`).join('')
    // 面一：本体在家状态——分身在外的同一天，本体留在主人身边待机与回应。
    $('face-main-home').innerHTML =
      `<span class="tag">本体在家</span>` +
      `<h2>${esc(current.petName)}一直留在你身边</h2>` +
      `<p>分身在外游历的这些天，本体就在家里陪着你，一天都没有缺席。</p>` +
      `<p>它在家的小日常：</p><blockquote>${esc(sc.mainIdleLine)}</blockquote>` +
      `<p>它回应你今天的状态：</p><blockquote>${esc(sc.respondLine)}</blockquote>`
    // 面二：分身游历中状态——在外的是分身，目的地与见闻都记在分身这一程上。
    $('face-clone-away').innerHTML =
      `<span class="tag">分身游历中</span>` +
      `<h2>${esc(current.petName)}的分身去了${esc(sc.destName)}</h2>` +
      `<p>${esc(sc.departDate)}，${esc(current.petName)}分出一个分身出发去游历、串门；本体同一时间还留在家里（上面这一面就是同一天的它）。</p>` +
      `<p>分身在外的见闻：</p><blockquote>${esc(sc.travelLine)}</blockquote>`
    // 面三：寄回见闻——分身在外面积攒的见闻原文，先攒着，归来时汇回。
    $('face-sent-back').innerHTML =
      `<span class="tag">寄回见闻</span>` +
      `<h2>分身从${esc(sc.destName)}寄回来的见闻</h2>` +
      `<ul>${sc.travelTexts.map(text => `<li>${esc(text)}</li>`).join('')}</ul>` +
      `<p class="clone-note">这些见闻先记在分身这一程里，等分身回来，再一条不落地汇回本体记忆。</p>`
    // 面四：归来汇回本体记忆——归来者是分身；汇回后分身消散，本体仍在家。
    $('face-merged').innerHTML =
      `<span class="tag">归来汇回</span>` +
      `<h2>分身回来了，经历汇回本体记忆</h2>` +
      `<blockquote>${esc(sc.returnLine)}</blockquote>` +
      `<p>汇回本体记忆的条目（共 ${sc.memoryEvents.length} 条，按时间序）：</p>` +
      `<ul>${sc.memoryEvents.map(e =>
        `<li>${esc(e.date)} · ${esc(e.detail.name)}<br>「${esc(e.quote)}」</li>`).join('')}</ul>` +
      `<p>汇回之后，分身就消散了，家里还是原来那一只${esc(current.petName)}——它一直都在，从没走开过。</p>`
    const boot = document.getElementById('clone-boot')
    if (boot) boot.remove()
  }

  document.addEventListener('click', event => {
    const button = event.target && event.target.closest
      ? event.target.closest('[data-do]') : null
    if (!button || button.disabled) return
    if (button.dataset.do === 'pet') {
      const next = PETS.find(p => p.rosterId === button.dataset.value)
      if (next) { current = next; render() }
    }
  })

  render()
  globalThis.__clonePage = { render }
})()
