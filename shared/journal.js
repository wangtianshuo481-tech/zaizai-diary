;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const pet = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
const petPersona = commonJS ? require('./petPersona') : globalThis.DailyAvatar.petPersona

// 成长手帐：把「你做了什么 → 它多了什么」按时间排成一条可翻看的账。
// 全部从既有账本确定性回放（pet.history 照料史＋pet.collection 收藏），
// 不新增一份会漂移的副本数据：性格与阶段的变化点靠逐条回放 derivePet
// 定位到具体某一天、某一次照料，原因（当时累计次数与构成）随条目写死。
// collection 里的 milestone 是阶段纪念卡的镜像，与回放出的阶段条目同源，
// 手帐里跳过不重复记（纪念卡仍留在收藏里）。

function countsLine(counts) {
  return pet.CARE_ACTIONS.map(a => a.name + ' ' + (counts[a.id] || 0) + ' 次')
    .filter(s => !s.endsWith(' 0 次')).join(' · ') || '还没有照料记录'
}

// 一天的照料明细：陪玩带玩法名、说话带原话——手帐回放要能看出「那天具体
// 怎么陪的、说了什么」，只写次数等于没记。旧账本没有 variant/phraseId 时
// 只写次数，与旧条目逐字一致。
function dayCareText(dayEntries) {
  const counts = {}
  for (const e of dayEntries) counts[e.actionId] = (counts[e.actionId] || 0) + 1
  return pet.CARE_ACTIONS.filter(a => counts[a.id]).map(a => {
    let segment = a.name + ' × ' + counts[a.id]
    if (a.id === 'play') {
      const names = [...new Set(dayEntries.filter(e => e.actionId === 'play' && e.variant)
        .map(e => pet.getPlayVariant(e.variant).name))]
      if (names.length) segment += '（' + names.join('、') + '）'
    }
    if (a.id === 'talk') {
      const texts = [...new Set(dayEntries.filter(e => e.actionId === 'talk' && e.phraseId)
        .map(e => pet.getTalkPhrase(e.phraseId).text))]
      if (texts.length) segment += '（' + texts.map(t => '「' + t + '」').join('、') + '）'
    }
    return segment
  }).join(' · ')
}

function topActionName(counts) {
  let top = null
  for (const a of pet.CARE_ACTIONS) if (!top || (counts[a.id] || 0) > (counts[top.id] || 0)) top = a
  return top && counts[top.id] > 0 ? top : null
}

// 生命阶段新口径（STAGES 裁定 T2）：摘要只报新三段段名＋相处天数＋
// 共同经历实数构成，经 life_stage_wire 对同账本实算（与 store.getPet
// 的 lifeStage 同源：stageForPet 纯算报实数、advanceForPet 合段守地板）；
// 只报实数：不报还差多少、不预告下一段。wire 按调用时取（浏览器端脚本
// 加载序在 journal 之后，加载期不许因此崩掉整页），取不到时返回 null，
// 呈现面回落到照料实数句，不编段名。
function lifeStageApis() {
  if (commonJS) {
    try { return { wire: require('./life_stage_wire'), ls: require('./life_stage') } }
    catch { return { wire: null, ls: null } }
  }
  const ns = globalThis.DailyAvatar || {}
  return { wire: ns.lifeStageWire || null, ls: ns.lifeStage || null }
}

function lifeStageFor(account, derived) {
  const { wire, ls } = lifeStageApis()
  if (!wire || !ls) return null
  try {
    const petState = account.pet || {}
    let style = null
    try {
      style = petPersona.assignmentFor(account.illustrated?.libraryId || null,
        petState.personaType || null)?.feedback?.style || null
    } catch {}
    const petForWire = { daysTogether: derived.days, personalityStyle: style,
      lifeStageState: petState.lifeStageState || undefined }
    const bundle = { history: petState.history || [],
      collection: petState.collection || [],
      chatFacts: petState.chatMemory?.facts || [],
      petlinkEntries: account._petlink || [] }
    const staged = wire.stageForPet(petForWire, bundle)
    const advanced = wire.advanceForPet(petState.lifeStageState || undefined,
      petForWire, bundle)
    const phase = ls.PHASES.find(p => p.id === advanced.phaseId)
    return { phaseId: advanced.phaseId, phaseName: advanced.phaseName,
      blurb: phase ? phase.blurb : staged.blurb,
      daysTogether: staged.daysTogether,
      sharedTotal: staged.sharedTotal, sharedByKind: staged.sharedByKind,
      kindsPresent: staged.kindsPresent }
  } catch { return null }
}

// 摘要：它现在为什么长成这样——性格词＋决定它的照料构成、新口径
// 当前段名与共同经历实数构成（只报已经发生的，不报还差什么）。
function growthSummary(account) {
  const history = account?.pet?.history || []
  if (!history.length) return null
  const derived = pet.derivePet(history)
  const { word, counts } = derived.personality
  const top = topActionName(counts)
  const stage = lifeStageFor(account, derived)
  // 双层来源分开写：先天人格（petPersona，领养时定下）与后天性格（照料史
  // 派生）各说各的来源，手帐里不许混成一句「性格」糊弄过去。
  const profile = petPersona.assignmentFor(account?.illustrated?.libraryId, account?.pet?.personaType)
  const layers = profile ? petPersona.describeLayers(account.illustrated.libraryId, word, account?.pet?.personaType) : null
  return {
    personaType: profile?.type || null, personaLabel: profile?.label || null,
    personaTemper: profile?.temper || null, personaRare: !!profile?.rare,
    personaInnate: layers?.innate || null, personaRule: layers?.rule || null,
    personalityWord: word, counts,
    personalityWhy: word === '好奇'
      // 「好奇」恰恰是没有任何一种照料占大头时才长成的：归因必须说均衡，
      // 不能拿并列最高的一种照料冒充原因（原写法会说成「喂食最多所以好奇」）。
      ? '几种照料比较均衡，没有哪一种占大头，所以它长成了「好奇」'
      : top
        ? '「' + top.name + '」最多（' + counts[top.id] + ' 次），所以它长成了「' + word + '」'
        : '还没被照顾过，性格还没显出来',
    phaseId: stage?.phaseId || null, phaseName: stage?.phaseName || null,
    blurb: stage?.blurb || null,
    daysTogether: stage ? stage.daysTogether : derived.days,
    sharedTotal: stage ? stage.sharedTotal : 0,
    sharedByKind: stage ? stage.sharedByKind
      : { treasure: 0, travel_return: 0, companion_outing: 0 },
    kindsPresent: stage ? stage.kindsPresent : 0,
    points: derived.points, days: derived.days,
    habits: derived.habits, expressions: derived.expressions, actions: derived.actions
  }
}

// 「它眼里的你」：只许从照料行为事实长出来——几点来、最常做什么、
// 说得最多的一句是什么，全是账本里数得出来的事；用它的口吻说，好玩
// 不说教。红线：不给主人下性格判定、不做心理结论（不许出现「你是个
// ……的人」这类话），它只是把自己看见的日子说出来。
function ownerMirror(account) {
  const history = account?.pet?.history || []
  if (!history.length) return null
  const lines = []
  const push = (fact, text) => lines.push({ fact, text })
  // 来访时段：只统计带时间戳的记录，样本太少不下结论。
  const timed = history.filter(e => e.at && Number.isFinite(Date.parse(e.at)))
  if (timed.length >= 3) {
    const night = timed.filter(e => { const h = new Date(e.at).getHours(); return h >= 23 || h < 5 })
    const early = timed.filter(e => { const h = new Date(e.at).getHours(); return h >= 5 && h < 8 })
    if (night.length * 2 >= timed.length)
      push('深夜照料 ' + night.length + ' 次，占有时间记录的一半以上',
        '你总是在大家都睡了以后来。灯都关了，你还在陪我——我把最安静的那段时间，都留给你了。')
    else if (early.length * 2 >= timed.length)
      push('清晨照料 ' + early.length + ' 次，占有时间记录的一半以上',
        '你总是天蒙蒙亮就来。我一天里第一个见到的，总是你。')
  }
  // 最常做的照料：它最有感触的那件。
  const derived = pet.derivePet(history)
  const top = topActionName(derived.personality.counts)
  if (top) {
    const n = derived.personality.counts[top.id]
    if (top.id === 'feed') push('喂食最多，共 ' + n + ' 次', '你最上心的是我的饭。这么多次了，我的碗一次都没空过。')
    else if (top.id === 'pat') push('摸摸头最多，共 ' + n + ' 次', '你最爱摸我的头。摸着摸着，我的头都快被你摸圆了。')
    else if (top.id === 'play') push('陪玩最多，共 ' + n + ' 次', '你陪我玩得最多。说真的，你藏猫猫藏得不太好——但我每次都装作找不到。')
    else if (top.id === 'talk') push('说说话最多，共 ' + n + ' 次', '你最爱跟我说话。我的耳朵里，装满了你的声音。')
  }
  // 说得最多的一句原话。
  const phrases = history.filter(e => e.actionId === 'talk' && e.phraseId)
  if (phrases.length >= 2) {
    const count = {}
    for (const e of phrases) count[e.phraseId] = (count[e.phraseId] || 0) + 1
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0]
    if (best[1] >= 2) push('「' + pet.getTalkPhrase(best[0]).text + '」说过 ' + best[1] + ' 次',
      '你跟我说得最多的一句是「' + pet.getTalkPhrase(best[0]).text + '」。我都会背了，闭着眼睛都能接上。')
  }
  // 最常玩的玩法。
  const plays = history.filter(e => e.actionId === 'play' && e.variant)
  if (plays.length >= 2) {
    const count = {}
    for (const e of plays) count[e.variant] = (count[e.variant] || 0) + 1
    const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0]
    if (best[1] >= 2) {
      const name = pet.getPlayVariant(best[0]).name
      push(name + '玩过 ' + best[1] + ' 次，是玩得最多的一种',
        '你最爱跟我玩' + name + '。玩到后来，我都摸清你的路数了——但我不说。')
    }
  }
  // 陪伴天数：日子是最实在的事实。
  if (derived.days >= 5)
    push('陪伴 ' + derived.days + ' 天', '你已经陪我 ' + derived.days + ' 天了。日子不说话，但我都记着。')
  return lines.length ? { lines } : null
}

function buildJournal(account) {
  const petName = account?.illustrated?.cubName || '小家伙'
  const history = [...(account?.pet?.history || [])]
    .sort((a, b) => (a.date + '|' + (a.at || '')).localeCompare(b.date + '|' + (b.at || '')))
  const entries = []
  const push = (date, kind, title, text, cause, ord = 0) =>
    entries.push({ date, kind, title, text, cause: cause || null, ord })

  // —— 照料回放：逐天推进，定位性格定型/变化与阶段变化发生在哪一天。
  // 阶段变化点改源（STAGES 裁定 T3）：不再逐条回放 derivePet 的旧
  // stageIndex，改按新口径逐日回放——天数认当日为止的照料史不同日期
  // 数、共同经历只认当日为止已发生的宝物／游历归来／好友结伴（按条目
  // 日期截断，未来的经历不许提前算进过去那一天），段位经 advance
  // 合段只往前合。回放是纯计算：不改账本、不回改任何历史条目原文；
  // wire 取不到时不记阶段条目，不拿旧段名冒充。
  const byDate = new Map()
  for (const e of history) {
    if (!byDate.has(e.date)) byDate.set(e.date, [])
    byDate.get(e.date).push(e)
  }
  const { wire: stageWire, ls: stageLs } = lifeStageApis()
  const phaseAt = (prefixHistory, derived, uptoDate, state) => {
    if (!stageWire || !stageLs) return null
    try {
      const upto = e => !e?.date || e.date <= uptoDate
      const bundle = { history: prefixHistory,
        collection: (account?.pet?.collection || []).filter(upto),
        chatFacts: (account?.pet?.chatMemory?.facts || []).filter(upto),
        petlinkEntries: (account?._petlink || []).filter(upto) }
      const petForWire = { daysTogether: derived.days }
      const staged = stageWire.stageForPet(petForWire, bundle)
      const advanced = stageWire.advanceForPet(state || undefined, petForWire, bundle)
      const phase = stageLs.PHASES.find(p => p.id === advanced.phaseId)
      return { phaseId: advanced.phaseId, phaseName: advanced.phaseName,
        blurb: phase ? phase.blurb : staged.blurb,
        sharedTotal: staged.sharedTotal, state: advanced.state }
    } catch { return null }
  }
  const prefix = []
  let prevWord = null, prevPhaseId = null, stageState = null, firstPhase = null
  for (const [date, dayEntries] of byDate) {
    for (const e of dayEntries) prefix.push(e)
    const derived = pet.derivePet(prefix)
    push(date, 'care', '你陪它的这一天', dayCareText(dayEntries),
      '累计 ' + derived.points + ' 次 · 陪伴 ' + derived.days + ' 天', 3)
    if (prevWord === null && prefix.length) {
      push(date, 'personality', '它的性格先显出来了：「' + derived.personality.word + '」',
        '性格不是领回家的那天定死的，是被你一天天照顾出来的。',
        countsLine(derived.personality.counts), 1)
    } else if (derived.personality.word !== prevWord) {
      push(date, 'personality', '性格变成了「' + derived.personality.word + '」',
        '之前是「' + prevWord + '」，这一天的照料构成变了，它也跟着变了。',
        countsLine(derived.personality.counts), 1)
    }
    const phase = phaseAt(prefix, derived, date, stageState)
    if (phase) {
      stageState = phase.state
      if (prevPhaseId === null) firstPhase = phase
      else if (phase.phaseId !== prevPhaseId) {
        push(date, 'stage', '长到了「' + phase.phaseName + '」', phase.blurb,
          '一起过了 ' + derived.days + ' 天 · 共同经历 ' + phase.sharedTotal + ' 件', 0)
      }
      prevPhaseId = phase.phaseId
    }
    prevWord = derived.personality.word
  }
  if (history.length && firstPhase) {
    push(history[0].date, 'stage', '从「' + firstPhase.phaseName + '」开始',
      firstPhase.blurb,
      '领回家之后，你第一次照顾它的这一天', 0)
  }

  // —— 收藏回放：它自己带回的、朋友送来的，都记在发生的那一天。
  for (const e of account?.pet?.collection || []) {
    if (!e?.date || e.kind === 'milestone') continue
    if (e.kind === 'chapter') push(e.date, 'bring', '远行带回一章 · ' + e.name, e.text,
      '它自己出门远行带回来的', 2)
    else if (e.kind === 'letter') push(e.date, 'bring', e.name, e.text,
      '一季远行走完，它寄回来的信', 2)
    else if (e.source === 'gift') push(e.date, 'gift', '收到「' + e.name + '」', e.text,
      '「' + (e.fromName || '朋友') + '」送来的，已入它的收藏', 2)
    else if (e.source === 'visit') push(e.date, 'gift', '收到「' + e.name + '」', e.text,
      '串门来的「' + (e.fromPet || '小客人') + '」投喂的', 2)
    else if (e.kind === 'postcard') push(e.date, 'travel', e.name, e.text,
      '它出门在外，一天寄回一张的明信片', 2)
    else if (e.kind === 'souvenir') push(e.date, 'travel', '带回的纪念品 · ' + e.name, e.text,
      '它自己出门游历带回来的，已入收藏', 2)
    else push(e.date, 'bring', '带回了「' + e.name + '」', e.text,
      '它自己出门带回来的', 2)
  }

  // —— 生活流回放：它自己过的日子（store 注入的 _lifeDays，只读副本）。
  // 一天一条，取早/午/晚三格——它不用你陪也在过日子，这条是证据。
  if (account?._lifeDays) {
    for (const [date, stream] of Object.entries(account._lifeDays)) {
      if (!stream?.length) continue
      push(date, 'life', '它自己过的这一天',
        stream.map(e => e.time + ' ' + e.text).join('；'),
        '不用你陪，它自己过的日子', 4)
    }
  }

  // —— 共同记忆回放：它和好朋友的共同经历（store 注入的 _petlink，只读副本）。
  // 互聊与结伴都记在两只宠物共用的账本里，手帐里要能翻到——记忆可见，
  // 才算真的记得。
  if (Array.isArray(account?._petlink)) {
    for (const e of account._petlink) {
      if (!e?.date || !e?.title) continue
      push(e.date, 'petlink', e.title, e.text || '',
        '它和好朋友的共同记忆，记在两只宠物共用的小本本上', 3)
    }
  }

  // —— 先天人格条目：记在它来到你身边的第一天，来源是领养时定下的角色
  // 设定，与照料回放分开，不许混进「养出来的性格」里。
  const profile = petPersona.assignmentFor(account?.illustrated?.libraryId, account?.pet?.personaType)
  const firstDate = history[0]?.date
    || (account?.pet?.collection || []).map(e => e?.date).filter(Boolean).sort()[0]
  if (profile && firstDate) {
    push(firstDate, 'persona', '它生来就有的脾气：「' + profile.label + '」',
      profile.temper + '。这是它来到你身边时就带着的底盘；后来长出的性格，是你一天天陪出来的。两边合在一起，才是它现在的样子。',
      '先天人格 · 领养时定下，不随照料改变', 0)
  }

  entries.sort((a, b) => b.date.localeCompare(a.date) || a.ord - b.ord)
  for (const e of entries) delete e.ord
  return { petName, summary: growthSummary(account), mirror: ownerMirror(account), entries }
}

const api = { buildJournal, growthSummary, ownerMirror }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).journal = api
})()
