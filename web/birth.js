'use strict'
// 生崽独立页：只消费 shared/birth_wire.js 的 UI 安全入口
// （eligibilityForPair / birthForPair），不另写门槛与生成逻辑。
// 未达标时 birthForPair 只返回 {ok:false, missing}，本页把 missing
// 原文摆出来；够格后呈现诞生事件与后代的三句话。全部呈现文案
// 在渲染后过 never_disappoint.findForbidden 自扫，结果可核。
;(function () {
  const wire = (globalThis.DailyAvatar || {}).birthWire
  const nd = (globalThis.DailyAvatar || {}).neverDisappoint
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const $ = id => document.querySelector('#' + id)
  const PETS = [
    { petKey: 'pet_juanjuan', rosterId: 'elephant', petName: '卷卷' },
    { petKey: 'pet_doudou', rosterId: 'dog', petName: '豆豆' },
    { petKey: 'pet_cici', rosterId: 'hedgehog', petName: '刺刺' }
  ]
  const BIRTH_DATE = '2026-12-31'
  let selected = [PETS[0], PETS[1]]
  let lastGate = null
  let lastResult = null
  let lastForbiddenHits = []

  // 演示账本：卷卷与豆豆这一对的记录与适配层专测同源（结伴 2、
  // 宝物 2、游历带回 1，合计 5 件 3 类）；其余组合只有一条一起
  // 出门的记录，呈现还在攒的那一面。真实接线时 records 由调用
  // 方从 petlink / memory / collection 账本取好后喂入，本页不造账。
  function recordsFor(a, b) {
    const keys = [a.petKey, b.petKey].sort().join('|')
    if (keys === 'pet_doudou|pet_juanjuan') {
      return {
        petlinkEntriesA: [
          { date: '2026-11-01', title: '和「豆豆」一起去「河边」', text: '卷卷和豆豆在河边追了叶子。' },
          { date: '2026-11-03', title: '和「豆豆」一起去「山坡」', text: '卷卷和豆豆在山坡上晒了太阳。' }
        ],
        petlinkEntriesB: [
          { date: '2026-11-01', title: '和「卷卷」一起去「河边」', text: '卷卷和豆豆在河边追了叶子。' },
          { date: '2026-11-03', title: '和「卷卷」一起去「山坡」', text: '卷卷和豆豆在山坡上晒了太阳。' }
        ],
        collectionA: [
          { kind: 'treasure', treasureId: 't1', name: '窝边的小排石', text: '一起收着的宝物一。', date: '2026-11-05' },
          { kind: 'treasure', treasureId: 't2', name: '晒暖的松果', text: '一起收着的宝物二。', date: '2026-11-06' }
        ],
        collectionB: [
          { kind: 'treasure', treasureId: 't1', name: '窝边的小排石', text: '一起收着的宝物一。', date: '2026-11-05' }
        ],
        travelReturns: [
          { type: 'bring', detail: { kind: 'travel' }, date: '2026-11-09', text: '一起带回的游历见闻。' }
        ]
      }
    }
    return { petlinkEntries: [
      { date: '2026-12-20', title: a.petName + '和' + b.petName + '一起去河边',
        text: a.petName + '和' + b.petName + '在河边一起玩了一会儿。' }
    ] }
  }

  function plainText(html) { return String(html || '').replace(/<[^>]*>/g, '') }

  function render() {
    $('birth-pets').innerHTML = PETS.map(p =>
      `<button type="button" data-do="pet" data-value="${esc(p.petKey)}"` +
      `${selected.some(s => s.petKey === p.petKey) ? ' class="active"' : ''}>${esc(p.petName)}</button>`).join('')
    lastGate = null
    lastResult = null
    if (selected.length !== 2) {
      $('face-progress').innerHTML =
        `<span class="tag">共同经历</span>` +
        `<h2>先选两只宠物</h2>` +
        `<p>现在选了 ${selected.length} 只。再选一位伙伴，就能把它们一起过日子的记录摆出来看了。</p>`
      $('face-birth').innerHTML =
        `<span class="tag">诞生事件</span>` +
        `<h2>新成员来到家里的那一天，会记在这里</h2>` +
        `<p>选好两只宠物，这里就会摆出它们走到了哪一步。</p>`
      $('face-child').innerHTML =
        `<span class="tag">新成员</span>` +
        `<h2>小家伙自己的三句话，会摆在这里</h2>` +
        `<p>它有自己的脾气、自己的小习惯，说话也是它自己的说法。</p>`
    } else {
      const [a, b] = selected
      const records = recordsFor(a, b)
      lastGate = wire.eligibilityForPair(a, b, records)
      lastResult = wire.birthForPair(a, b, records, { date: BIRTH_DATE })
      const g = lastGate
      const counts = `一起结伴 ${g.byKind.companion_outing} 回 · 一起收着宝物 ${g.byKind.treasure} 件 · 一起带回游历见闻 ${g.byKind.travel_return} 段，合计 ${g.total} 件、来自 ${g.kindsPresent} 类。`
      if (g.missing.length) {
        $('face-progress').innerHTML =
          `<span class="tag">共同经历</span>` +
          `<h2>${esc(a.petName)}和${esc(b.petName)}一起过日子的记录</h2>` +
          `<p>${esc(counts)}</p>` +
          `<p>还差的部分，都在这里写着：</p>` +
          `<ul>${g.missing.map(m => `<li>${esc(m)}</li>`).join('')}</ul>` +
          `<p>这些就是还差的全部。日子继续一起过，它们会一件一件添上；添上的那天，这里就会换成新成员来到家里的记录。</p>`
      } else {
        $('face-progress').innerHTML =
          `<span class="tag">共同经历</span>` +
          `<h2>${esc(a.petName)}和${esc(b.petName)}一起过日子的记录</h2>` +
          `<p>${esc(counts)}</p>` +
          `<p>一起的经历已经攒够了，新成员可以来到家里了——下面就是它来到家里的那一天，和它自己的三句话。</p>`
      }
      if (lastResult.ok) {
        const ev = lastResult.birthEvent
        const child = lastResult.child
        $('face-birth').innerHTML =
          `<span class="tag">诞生事件</span>` +
          `<h2>${esc(child.nameHint)}来到家里了</h2>` +
          `<p>${esc(ev.date)}，家里添了新成员。</p>` +
          `<blockquote>${esc(ev.summary)}</blockquote>` +
          `<p>它为什么来到家里：${esc(child.bornReason)}</p>`
        const fromName = from => from === 'parentA' ? a.petName
          : from === 'parentB' ? b.petName
          : from === 'both' ? a.petName + '和' + b.petName + '都有'
          : from === 'blend' ? '两边相融' : '它自己长出来的'
        $('face-child').innerHTML =
          `<span class="tag">新成员</span>` +
          `<h2>${esc(child.nameHint)}：有自己脾气的小家伙</h2>` +
          `<p>它的脾气：${esc(child.temper)}</p>` +
          `<p>它的小习惯：${esc(child.quirk.habit)}</p>` +
          `<p>它说话的第一句（迎接）：</p><blockquote>${esc(child.lines.greet)}</blockquote>` +
          `<p>它日常的一句：</p><blockquote>${esc(child.lines.daily)}</blockquote>` +
          `<p>它安慰人的一句：</p><blockquote>${esc(child.lines.comfort)}</blockquote>` +
          `<p>它的模样从哪儿来：</p>` +
          `<ul>${child.inheritance.map(r =>
            `<li>${esc(r.label)}：${esc(r.detail)}（来自${esc(fromName(r.from))}）</li>`).join('')}</ul>`
      } else {
        $('face-birth').innerHTML =
          `<span class="tag">诞生事件</span>` +
          `<h2>新成员来到家里的那一天，会记在这里</h2>` +
          `<p>等${esc(a.petName)}和${esc(b.petName)}一起的经历攒够了，这里面会记下那一天发生的事，一句都不添油加醋。</p>`
        $('face-child').innerHTML =
          `<span class="tag">新成员</span>` +
          `<h2>小家伙自己的三句话，会摆在这里</h2>` +
          `<p>它有自己的脾气、自己的小习惯，说话也是它自己的说法。等它来到家里，这里就会摆出它说的三句话。</p>`
      }
    }
    // 页面自带禁词扫：三面渲染文本全量过 never_disappoint 口径。
    const rendered = plainText($('face-progress').innerHTML) +
      plainText($('face-birth').innerHTML) + plainText($('face-child').innerHTML)
    lastForbiddenHits = nd ? nd.findForbidden(rendered) : ['never_disappoint 未加载']
    const boot = document.getElementById('birth-boot')
    if (boot) boot.remove()
  }

  document.addEventListener('click', event => {
    const button = event.target && event.target.closest
      ? event.target.closest('[data-do]') : null
    if (!button || button.disabled) return
    if (button.dataset.do === 'pet') {
      const pet = PETS.find(p => p.petKey === button.dataset.value)
      if (!pet) return
      const at = selected.findIndex(s => s.petKey === pet.petKey)
      if (at >= 0) selected = selected.filter(s => s.petKey !== pet.petKey)
      else if (selected.length < 2) selected = [...selected, pet]
      else selected = [selected[1], pet]
      render()
    }
  })

  render()
  globalThis.__birthPage = { render, PETS, recordsFor,
    get lastGate() { return lastGate },
    get lastResult() { return lastResult },
    get lastForbiddenHits() { return lastForbiddenHits },
    get selected() { return selected } }
})()
