;(function () {
  // 「它的一天」派生引擎（多养差异化波）：同一天里，每只宠物的日子从它自己的
  // 差异面（shared/profiles.js）里确定性长出来——去哪个场景、做了什么事、
  // 怎么迎接你、今天的小动作是什么、带回物偏向哪类。
  // 派生只吃（宠物种子 × 日期）：同只同日恒定，换一只或换一天就变；
  // 照料史不改它的日子，只改它的性格（pet.derivePet）——日子是它的，性格是你养的。
  const profiles = typeof module !== 'undefined' && module.exports
    ? require('./profiles') : globalThis.DailyAvatar.profiles

  function hash(text) {
    let value = 5381
    for (let i = 0; i < text.length; i++) value = (value * 33 + text.charCodeAt(i)) >>> 0
    return value
  }

  function named(lines, petName, seed) {
    return lines[hash(String(seed)) % lines.length].replaceAll('{name}', petName || '小家伙')
  }

  // petKey 必须是「这一只」的种子（store 用 illustratedKey+petId 组装），
  // 否则同用户同物种的两只会过上同一天——多养差异化的底线在这里。
  function dayFor({ rosterId, petKey, petName, date } = {}) {
    if (!date) throw new RangeError('日期应为 YYYY-MM-DD')
    const profile = profiles.profileFor(rosterId)
    const seed = (petKey || rosterId || 'pet') + '|' + date
    const sceneId = profile.scenes[hash(seed + '|scene') % profile.scenes.length]
    return {
      rosterId: profile.id, derived: profile.derived,
      sceneId, sceneName: profiles.SCENE_NAMES[sceneId] || sceneId,
      event: named(profile.events, petName, seed + '|event'),
      greeting: named(profile.greet, petName, seed + '|greet'),
      micro: profile.micro[hash(seed + '|micro') % profile.micro.length],
      bringPrefer: profile.bringBias, favoriteBring: [...profile.favoriteBring],
      voiceTone: profile.voice.tone, voiceQuirk: profile.voice.quirk
    }
  }

  const api = { dayFor }
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).daylife = api
})()
