;(function () {
  const CHARACTERS = [
    {id:'taotao',name:'桃桃',desc:'粉色双马尾 · 兔子包',free:true},
    {id:'lizi',name:'栗子',desc:'眼镜短发 · 森绿毛衣',free:true},
    {id:'juju',name:'菊菊',desc:'金色马尾 · 背带裤',free:false},
    {id:'zixing',name:'紫星',desc:'紫发双丸子 · 耳机',free:false}
  ]
  const TINTS = ['#FFD9E2','#FFE9B8','#D8F3DC','#D6EBFF','#E9E2FF','#FFE3C7','#FFDFEF','#D9F4F0','#FFF3A0','#DDD6FE']
    .map((color,i)=>({id:'tint'+i,name:'粉黄绿蓝紫橙玫青柠薰'[i],color}))
  const STICKERS = [
    {id:'star',name:'星星',mark:'✦'}, {id:'heart',name:'爱心',mark:'♡'},
    {id:'cloud',name:'云朵',mark:'☁'}, {id:'note',name:'音符',mark:'♪'},
    {id:'flower',name:'花朵',mark:'❀'}, {id:'moon',name:'月亮',mark:'☾'},
    {id:'bolt',name:'闪电',mark:'ϟ'}, {id:'sparkle',name:'闪光',mark:'✧'},
    {id:'music',name:'双音符',mark:'♫'}, {id:'none',name:'无',mark:''}
  ]
  const DEFAULT_DESIGN = {characterId:'taotao',tintId:'tint0',stickerId:'star'}
  const comboCount = () => CHARACTERS.length * TINTS.length * STICKERS.length
  function resolveDesign(design) {
    return {
      characterId:CHARACTERS.find(c=>c.id===design?.characterId)?.id || DEFAULT_DESIGN.characterId,
      tintId:TINTS.find(t=>t.id===design?.tintId)?.id || DEFAULT_DESIGN.tintId,
      stickerId:STICKERS.find(s=>s.id===design?.stickerId)?.id || DEFAULT_DESIGN.stickerId
    }
  }
  function isCharacterUnlocked(char, unlockedIds=[]) {
    return char.free || unlockedIds.includes('pack_all') || unlockedIds.includes(char.id)
  }
  const poseFile = (characterId,stateId) => characterId+'/'+stateId+'.png'
  const api = {CHARACTERS,TINTS,STICKERS,DEFAULT_DESIGN,comboCount,resolveDesign,isCharacterUnlocked,poseFile}
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).characters = api
})()
