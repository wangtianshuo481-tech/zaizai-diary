;(function () {
const commonJS = typeof module !== 'undefined' && module.exports
const birth = commonJS ? require('./birth') : globalThis.DailyAvatar.birth
const memory = commonJS ? require('./memory') : globalThis.DailyAvatar.memory

// 生崽正式接线第一步（适配层）：把两只宠物的真实账本记录，组装成
// birth.js 能消费的入参。本层只做组装，不改 birth 的任何口径：
// 触发仍只认三类共同经历（结伴／宝物／共同游历带回），门槛仍由
// birth.RULE 写死，后代仍由 birth.birth 确定性生成。
//
// 真实记录从哪儿来（全部是既有账本，不新造记录）：
//   结伴 —— petlink 的 journalEntries(userId)：{date, title, text}，
//     title 里带对方宠物的名字；双边各取一份时，只认「确实写着
//     对方名字」的那几条，再经 memory.eventsFrom 沉淀为 link 事件。
//   宝物 —— collection 里 kind 为 treasure 的条目（treasure 落账形）。
//   游历带回 —— bring 记录（detail.kind 为 travel，含分身游历汇回
//     的同一口径），或调用方已经整理好的同形事件。
//   显式 events —— 调用方手里已经是 birth 口径的事件清单，原样
//     只按 birth.kindOf 过滤后并入。
// 同一件事在双边账本里各记一份是常态：组装时按「类别＋日期＋
// 标题／名字」去重，同一件事只算一次；结果按日期与类别定序，
// 入参换序结果不变（birth 的经历指纹本就与顺序无关，这里再
// 定序是为了让接线方肉眼可核）。
//
// 双亲描述归一：认两种现行形状——birth 直给形
// {petKey, rosterId, petName, personaType, appearance} 与 store 形
// {petKey, illustrated:{libraryId, cubName}, pet:{personaType}}。
//
// 真实外观覆盖（小样留注的接线面）：默认外形池只是没有真实
// 外观时的兜底。接线方手里有真实外观时经 opts 传入覆盖——
// 优先级 opts 覆盖 > 宠物自带 appearance > 交 birth 默认池。
// 真实外观只给到部分特征时，先以默认池补齐成完整五项再喂
// birth，免得缺项在继承表里变成空值；覆盖哪几项、补了哪几项，
// 都在组装结果的 appearanceSources 里逐项登记可核。本层不改
// birth 的继承与混合口径，异向轴落点仍按 birth 原口径。
//
// UI 安全：birthForPair 与 eligibilityForPair 是给界面层的
// 入口——未达标、双亲是同一只、身份字段缺失、日期不对，都只
// 返回 {ok/eligible:false, missing:[...]}，不抛错。程序内要
// 分清错误时用 assembleBirthInput（它按 birth 同口径抛错）。

const LOOK_TRAITS = Object.freeze(['coat', 'ear', 'tail', 'marking', 'accent'])

function isObj(v) { return !!v && typeof v === 'object' }

// —— 双亲描述归一 ——
function resolvePet(pet, override) {
  if (!isObj(pet)) return { petKey: null, rosterId: null, petName: '小家伙',
    personaType: null, appearance: null }
  const petKey = pet.petKey || pet.key || null
  const rosterId = pet.rosterId || pet.libraryId ||
    (isObj(pet.illustrated) ? pet.illustrated.libraryId : null) || null
  const petName = pet.petName || pet.cubName ||
    (isObj(pet.illustrated) ? pet.illustrated.cubName : null) ||
    pet.name || '小家伙'
  const personaType = pet.personaType || pet.chosenType ||
    (isObj(pet.pet) ? (pet.pet.personaType || pet.pet.chosenType) : null) || null
  const appearance = resolveAppearance(pet, override, rosterId)
  const out = { petKey, rosterId, petName, appearance: appearance.look }
  if (personaType) out.personaType = personaType
  return { ...out, appearanceSources: appearance.sources }
}

// 外观归一：只取五项特征；别名 color 只作毛色的入参别名认一次。
function pickLook(raw) {
  if (!isObj(raw)) return {}
  const look = {}
  for (const t of LOOK_TRAITS) if (typeof raw[t] === 'string' && raw[t]) look[t] = raw[t]
  if (!look.coat && typeof raw.color === 'string' && raw.color) look.coat = raw.color
  return look
}
function resolveAppearance(pet, override, rosterId) {
  const own = pickLook(isObj(pet) ? (pet.appearance || pet.look) : null)
  const over = pickLook(override)
  const merged = { ...own, ...over }
  if (!Object.keys(merged).length) return { look: null, sources: {} }
  const base = rosterId ? birth.defaultAppearance(rosterId) : {}
  const look = {}, sources = {}
  for (const t of LOOK_TRAITS) {
    if (over[t]) { look[t] = over[t]; sources[t] = 'override' }
    else if (own[t]) { look[t] = own[t]; sources[t] = 'pet' }
    else if (base[t]) { look[t] = base[t]; sources[t] = 'defaultPool' }
  }
  return { look, sources }
}

// —— 共同经历组装 ——
function mentions(text, name) {
  return !!name && typeof text === 'string' && text.includes(name)
}
function petlinkSideEntries(entries, otherName) {
  // 一侧的成长手帐取条：只认标题或正文里确实写着对方名字的。
  return (entries || []).filter(e => isObj(e) &&
    (mentions(e.title, otherName) || mentions(e.text, otherName)))
}
function dedupeSort(events) {
  const seen = new Set(), out = []
  for (const e of events) {
    if (!isObj(e)) continue
    const kind = birth.kindOf(e)
    if (!kind) continue
    // 正文优先作去重键：同一件事在双边手帐里标题写法不同
    // （各写对方名字）、正文是同一份账本摘要，逐字相同。
    const key = kind + '|' + (e.date || '') + '|' +
      (e.text || e.quote || e.title || (e.detail && e.detail.title) ||
        e.name || (e.detail && e.detail.name) || '')
    if (seen.has(key)) continue
    seen.add(key)
    out.push(e)
  }
  out.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')) ||
    birth.kindOf(a).localeCompare(birth.kindOf(b)))
  return out
}
function treasureEvents(items) {
  // collection 的宝物条目 -> birth 口径（kind 为 treasure 即认）。
  return (items || []).filter(e => isObj(e) && e.kind === 'treasure')
    .map(e => ({ kind: 'treasure', date: e.date || null,
      name: e.name || null, text: e.text || null }))
}
function travelEvents(items) {
  // 游历带回条目：认 bring＋travel 口径，其余形状原样交给 kindOf 判。
  return (items || []).filter(isObj)
}
function sharedEventsForPair(petA, petB, records) {
  const a = resolvePet(petA), b = resolvePet(petB)
  const rec = isObj(records) ? records : {}
  const events = []
  // 显式 birth 口径事件（调用方已整理好的共同经历）。
  events.push(...(Array.isArray(rec.events) ? rec.events : []))
  // 结伴：petlink 双边取条按对方名互认后，经 memory 沉淀为 link。
  const linkEntries = []
  if (Array.isArray(rec.petlinkEntriesA))
    linkEntries.push(...petlinkSideEntries(rec.petlinkEntriesA, b.petName))
  if (Array.isArray(rec.petlinkEntriesB))
    linkEntries.push(...petlinkSideEntries(rec.petlinkEntriesB, a.petName))
  if (Array.isArray(rec.petlinkEntries)) {
    // 合并清单：只认同时写着两只名字的，避免把和第三只的经历算进来。
    linkEntries.push(...(rec.petlinkEntries || []).filter(e => isObj(e) &&
      (mentions(e.title, a.petName) || mentions(e.text, a.petName)) &&
      (mentions(e.title, b.petName) || mentions(e.text, b.petName))))
  }
  if (Array.isArray(rec.petlinkEvents)) events.push(...rec.petlinkEvents)
  if (linkEntries.length)
    events.push(...memory.eventsFrom({ petlinkEntries: linkEntries }))
  // 记忆事件直给（memory.eventsFrom 的产物）：link 与 bring 两类
  // 直接并入，其余类型 birth 不认、组装时自然滤掉。
  if (Array.isArray(rec.memoryEvents)) events.push(...rec.memoryEvents)
  // 宝物：显式 treasures，或双边 collection 里的宝物条目（去重后
  // 同一件只算一次——同一件宝物在两边账本各记一份不重复计数）。
  if (Array.isArray(rec.treasures)) events.push(...treasureEvents(rec.treasures))
  for (const key of ['collection', 'collectionA', 'collectionB'])
    if (Array.isArray(rec[key])) events.push(...treasureEvents(rec[key]))
  // 游历带回：显式清单原样并入，由 kindOf 把关。
  if (Array.isArray(rec.travelReturns)) events.push(...travelEvents(rec.travelReturns))
  if (Array.isArray(rec.bring)) events.push(...travelEvents(rec.bring))
  return dedupeSort(events)
}

// —— 组装与入口 ——
function parentArg(resolved) {
  const out = { petKey: resolved.petKey, rosterId: resolved.rosterId,
    petName: resolved.petName, appearance: resolved.appearance }
  if (resolved.personaType) out.personaType = resolved.personaType
  return out
}
function overridesOf(opts, resolvedA, resolvedB) {
  const o = isObj(opts) ? opts : {}
  const byKey = isObj(o.appearances) ? o.appearances : {}
  return {
    a: o.appearanceA || (resolvedA.petKey ? byKey[resolvedA.petKey] : null) ||
      (isObj(o.appearance) ? o.appearance.a : null) || null,
    b: o.appearanceB || (resolvedB.petKey ? byKey[resolvedB.petKey] : null) ||
      (isObj(o.appearance) ? o.appearance.b : null) || null }
}
function assembleBirthInput(petA, petB, records, opts) {
  const rawA = resolvePet(petA), rawB = resolvePet(petB)
  const over = overridesOf(opts, rawA, rawB)
  const a = resolvePet(petA, over.a), b = resolvePet(petB, over.b)
  const events = sharedEventsForPair(parentArg(a), parentArg(b), records)
  const o = isObj(opts) ? opts : {}
  return { parentA: parentArg(a), parentB: parentArg(b), events,
    date: o.date || null,
    appearanceSources: { a: a.appearanceSources, b: b.appearanceSources } }
}
function identityMissing(a, b) {
  const missing = []
  if (!a.petKey || !b.petKey) missing.push('双亲的 petKey 还不全')
  if (!a.rosterId || !b.rosterId) missing.push('双亲的 rosterId 还不全')
  if (a.petKey && b.petKey && a.petKey === b.petKey)
    missing.push('双亲不能是同一只宠物')
  return missing
}
function eligibilityForPair(petA, petB, records, opts) {
  const input = assembleBirthInput(petA, petB, records, opts)
  const idMissing = identityMissing(input.parentA, input.parentB)
  const gate = birth.eligibilityFor({ events: input.events })
  const missing = [...idMissing, ...gate.missing]
  return { eligible: missing.length === 0, ok: missing.length === 0,
    total: gate.total, byKind: gate.byKind,
    kindsPresent: gate.kindsPresent, missing,
    events: input.events, parentA: input.parentA, parentB: input.parentB,
    appearanceSources: input.appearanceSources }
}
function birthForPair(petA, petB, records, opts) {
  const o = isObj(opts) ? opts : {}
  let input
  try {
    input = assembleBirthInput(petA, petB, records, opts)
  } catch (err) {
    return { ok: false, eligible: false, child: null, birthEvent: null,
      memoryEntry: null, missing: ['记录组装没完成：' + err.message] }
  }
  const gate = eligibilityForPair(petA, petB, records, opts)
  if (!gate.eligible)
    return { ok: false, eligible: false, child: null, birthEvent: null,
      memoryEntry: null, missing: gate.missing, gate,
      events: input.events, appearanceSources: input.appearanceSources }
  if (!o.date)
    return { ok: false, eligible: true, child: null, birthEvent: null,
      memoryEntry: null, missing: ['诞生日期还没定（需要 YYYY-MM-DD）'],
      gate, events: input.events,
      appearanceSources: input.appearanceSources }
  try {
    const out = birth.birth({ parentA: input.parentA,
      parentB: input.parentB, events: input.events, date: o.date })
    return { ok: true, eligible: true, ...out, gate,
      events: input.events, appearanceSources: input.appearanceSources }
  } catch (err) {
    // birth 的门槛错误带 missing：转成只报 missing，不抛到界面层。
    if (Array.isArray(err.missing))
      return { ok: false, eligible: false, child: null, birthEvent: null,
        memoryEntry: null, missing: err.missing, gate,
        events: input.events, appearanceSources: input.appearanceSources }
    return { ok: false, eligible: gate.eligible, child: null,
      birthEvent: null, memoryEntry: null,
      missing: ['诞生没完成：' + err.message], gate,
      events: input.events, appearanceSources: input.appearanceSources }
  }
}

const api = { LOOK_TRAITS, resolvePet, resolveAppearance,
  sharedEventsForPair, assembleBirthInput, eligibilityForPair, birthForPair }
if (commonJS) module.exports = api
else (globalThis.DailyAvatar ||= {}).birthWire = api
})()
