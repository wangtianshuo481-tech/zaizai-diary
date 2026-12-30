'use strict'
// 生命阶段独立页：只消费 shared/life_stage_wire.js 的正本导出面
// （stageForPet／presentationForPet／advanceForPet），不另写判定。
// 口径与正本一致——三段全是生活词；到了哪一段，只认一起过的日子
// 与一起经历过的事；共同经历只报实数；已到的段只增不减，清单
// 变短、隔久回来，都拉不回去。
;(function () {
  const wire = (globalThis.DailyAvatar || {}).lifeStageWire
  const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const $ = id => document.querySelector('#' + id)
  const DATE = '2026-12-31'
  // 三只示例宠物：记录形状全走 wire 认的真实口径——宝物是 bring
  // 带 treasure、游历归来是 bring 带 travel、好友结伴是 link。
  const PETS = [
    { petName: '卷卷', personalityStyle: '共情型', daysTogether: 2, records: [] },
    { petName: '豆豆', personalityStyle: '鼓励型', daysTogether: 12, records: [
      { type: 'bring', date: '2026-12-22', detail: { kind: 'treasure', name: '晒过太阳的小石子' } },
      { type: 'bring', date: '2026-12-25', detail: { kind: 'travel', name: '窗台边的风' } },
      { type: 'link', date: '2026-12-27', detail: {} }
    ] },
    { petName: '刺刺', personalityStyle: '共情型', daysTogether: 45, records: [
      { type: 'bring', date: '2026-11-20', detail: { kind: 'treasure', name: '圆圆的松果' } },
      { type: 'bring', date: '2026-11-27', detail: { kind: 'treasure', name: '一片红叶子' } },
      { type: 'bring', date: '2026-12-05', detail: { kind: 'treasure', name: '河边的小贝壳' } },
      { type: 'bring', date: '2026-12-10', detail: { kind: 'travel', name: '山那边的云' } },
      { type: 'bring', date: '2026-12-18', detail: { kind: 'travel', name: '夜市的灯' } },
      { type: 'bring', date: '2026-12-24', detail: { kind: 'travel', name: '雪后的院子' } },
      { type: 'link', date: '2026-12-12', detail: {} },
      { type: 'link', date: '2026-12-26', detail: {} }
    ] }
  ]
  let current = PETS[0]

  function render() {
    const pet = { personalityStyle: current.personalityStyle,
      daysTogether: current.daysTogether }
    const stage = wire.stageForPet(pet, current.records, DATE)
    const pres = wire.presentationForPet(pet, current.records, DATE)
    $('lifestage-pets').innerHTML = PETS.map(p =>
      `<button type="button" data-do="pet" data-value="${esc(p.petName)}"` +
      `${p.petName === current.petName ? ' class="active"' : ''}>${esc(p.petName)}</button>`).join('')
    // 面一：当前阶段——生活词原样呈现，外加这一段的一句话样子。
    $('face-stage').innerHTML =
      `<span class="tag">现在这一段</span>` +
      `<h2>${esc(current.petName)}现在是「${esc(stage.phaseName)}」</h2>` +
      `<p>${esc(stage.blurb)}</p>` +
      `<p>它的性子是${esc(current.personalityStyle)}；你们一起过了 ${stage.daysTogether} 天。</p>`
    // 面二：这一段的日常动作。
    $('face-actions').innerHTML =
      `<span class="tag">日常动作</span>` +
      `<h2>「${esc(pres.phaseName)}」的它，平时这样动</h2>` +
      `<ul>${pres.actions.map(a => `<li>${esc(a)}</li>`).join('')}</ul>`
    // 面三：这一段的话术——同一句「你回来啦」，分寸随日子变。
    $('face-line').innerHTML =
      `<span class="tag">说话的分寸</span>` +
      `<h2>你回家时，它这样跟你说话</h2>` +
      `<blockquote>${esc(pres.line)}</blockquote>`
    // 面四：这一段的小习惯。
    $('face-habit').innerHTML =
      `<span class="tag">小习惯</span>` +
      `<h2>它在这个家里的小习惯</h2>` +
      `<p>${esc(pres.habit)}</p>`
    // 面五：共同经历构成——只报实数：总件数与三类分项、来源类别数。
    $('face-shared').innerHTML =
      `<span class="tag">一起经历过的事</span>` +
      `<h2>这些日子，你们一起经历了 ${stage.sharedTotal} 件</h2>` +
      `<ul>` +
      `<li>它带回来的宝物：${stage.sharedByKind.treasure} 件</li>` +
      `<li>游历归来的见闻：${stage.sharedByKind.travel_return} 件</li>` +
      `<li>和好友结伴的经历：${stage.sharedByKind.companion_outing} 件</li>` +
      `</ul>` +
      `<p>这些事来自 ${stage.kindsPresent} 类。日子和事情都够了，才走到下一段生活里去。</p>`
    // 面六：只增不减——把清单拿空、只按今天重算，已到的段仍在。
    const held = wire.advanceForPet({ phaseId: stage.phaseId }, pet, [], DATE)
    $('face-floor').innerHTML =
      `<span class="tag">只增不减</span>` +
      `<h2>到了这一段，就一直算数</h2>` +
      `<p>就算把共同经历的清单拿空、只按今天重算，算出来是「${esc(held.computed.phaseName)}」，${esc(current.petName)}现在这一段还是「${esc(held.phaseName)}」。</p>` +
      `<p>隔多久回来都一样：不重来，日子接着往下过。</p>`
    const boot = document.getElementById('lifestage-boot')
    if (boot) boot.remove()
  }

  document.addEventListener('click', event => {
    const button = event.target && event.target.closest
      ? event.target.closest('[data-do]') : null
    if (!button || button.disabled) return
    if (button.dataset.do === 'pet') {
      const next = PETS.find(p => p.petName === button.dataset.value)
      if (next) { current = next; render() }
    }
  })

  render()
  globalThis.__lifestagePage = { render }
})()
