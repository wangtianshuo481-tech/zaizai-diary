// Web 扩展随同一个账号保存。一次同步仅在记录和表情都生成后才写入磁盘。
const data = (() => {
  const { createStore, createMemoryAdapter } = DailyAvatar.store
  const key = 'daily-state-avatar:v1'
  let storage, persistent=true
  try {
    storage = window.localStorage
    storage.setItem(key + ':probe', '1')
    storage.removeItem(key + ':probe')
  } catch {
    persistent=false
    storage = createMemoryAdapter()
    document.querySelector('header').insertAdjacentHTML('afterend', '<p>本地存储不可用，刷新后数据将丢失。</p>')
  }
  const { resolveIllustrated, migrateAccount } = DailyAvatar.illustratedAvatar
  const store = createStore(storage, event=>window.__analytics?.track(event.event_name,event))
  function read() {
    const db = JSON.parse(storage.getItem(key))
    let migrated = false
    for (const a of db.accounts) {
      a.photoAvatar ??= null
      a.illustrated ??= null
      if (migrateAccount(a)) migrated = true
    }
    if (migrated) storage.setItem(key, JSON.stringify(db))
    return db
  }
  const account = db => db.accounts.find(a => a.user.id === db.current)
  function change(fn) {
    const db = read()
    fn(account(db), db)
    storage.setItem(key, JSON.stringify(db))
  }
  function ensureUser() {
    if (!store.listUsers().length) store.createUser('小满')
  }
  ensureUser()
  const {resolveDesign} = DailyAvatar.characters
  function getDesign() {
    return resolveDesign(account(read()).design)
  }
  function setDesign(patch) {
    change(a=>a.design = resolveDesign({...a.design,...patch}))
    return getDesign()
  }
  function getIllustrated() {
    const saved = account(read()).illustrated
    return saved ? resolveIllustrated(saved) : null
  }
  function setIllustrated(config) {
    // 走 store 正本：多养后 illustrated 是当值条目的镜像，绕过 store 直写账本
    // 会与条目分叉。store.setIllustrated 的限定配色把关也在这里一并生效。
    const resolved = store.setIllustrated(config)
    change(a=>{ a.photoAvatar=null })
    return resolved
  }
  // 多养：列表/再领养/切换当值都走 store 正本，data 只补 Web 侧的照片头像清理。
  function listPets() { return store.listPets() }
  function adoptPet(config) {
    const summary = store.adoptPet(config)
    change(a=>{ a.photoAvatar=null })
    return summary
  }
  function switchPet(petId) { return store.switchPet(petId) }
  function getPhotoAvatar() {
    return account(read()).photoAvatar
  }
  function setPhotoAvatar(task) {
    if (!task) return change(a=>a.photoAvatar=null)
    // 只持久化生成资源路径，原图引用和任务对象留在页面内存中。
    function path(src) {
      if (typeof src !== 'string' || !/^[\w/-]+\.(jpg|jpeg|png|webp)$/i.test(src)) throw Error('生成图片路径无效')
      return src
    }
    const pack = {}
    for (const {id} of DailyAvatar.states.states) {
      const entry = task.pack[id]
      if (entry) pack[id] = path(entry.src || entry)
    }
    const photoAvatar = {
      master:path(task.master), pack, source:'photo', createdAt:task.createdAt,
      photoDeleted:task.photoDeleted, deletedAt:task.deleteReceipt?.deletedAt,
      freeRegensLeft:task.freeRegensLeft
    }
    change(a=>a.photoAvatar=photoAvatar)
    return photoAvatar
  }
  function publish(input) {
    const temp = createMemoryAdapter()
    temp.setItem(key, storage.getItem(key))
    const staged = createStore(temp)
    if (input.audience) staged.setPrivacy({visibility:input.audience,showOnWall:input.audience!=='private',
      ...(input.audience==='partial' && {friendIds:input.friendIds})})
    const record = staged.addRecord(input)
    staged.addExpression(record.id)
    const db = JSON.parse(temp.getItem(key))
    const a = account(db)
    a.records[0].cardTags = staged.getCardTags().map(t=>t.id)
    a.records[0].design = resolveDesign(a.design)
    a.records[0].photoAvatar = a.photoAvatar
    a.records[0].illustrated = a.illustrated || null
    a.records[0].config = a.user.avatarConfig
    a.records[0].special = !!a.special && a.user.unlockedIds.includes('pack_actions')
    storage.setItem(key, JSON.stringify(db))
    return record.id
  }
  function erase() {
    change((a, db) => {
      DailyAvatar.share.eraseSnapshots(storage, db, a.user.id)
      DailyAvatar.relations.eraseAccount(db,a.user.id)
      DailyAvatar.echo.eraseAccount(db,a.user.id)
      DailyAvatar.visiting.eraseAccount(db,a.user.id)
      db.accounts = db.accounts.filter(b => b !== a)
      if (db.petInteractions) db.petInteractions = db.petInteractions.filter(e => e.fromId !== a.user.id && e.toUserId !== a.user.id)
      db.current = db.accounts[0]?.user.id || null
      for (const b of db.accounts) {
        b.user.privacy.friendIds = b.user.privacy.friendIds.filter(id => id !== a.user.id)
        for (const r of a.records) delete b.reactions?.[r.id]
      }
    })
    ensureUser()
  }
  function removeRecord(id) {
    change((a, db) => {
      a.records = a.records.filter(r => r.id !== id)
      a.expressions = a.expressions.filter(e => e.recordId !== id)
      a.user.lastStateAt = a.records[0]?.createdAt || null
      for (const b of db.accounts) delete b.reactions?.[id]
    })
  }
  const sampleTags = [
  ['mbti:INTJ','hobby:game'], ['zodiac:taurus','persona:淡人'],
  ['hobby:music','feature:舞见'], ['persona:社恐'], []
]
  const samples = [
    ['阿橙','energetic',6,'tint2','star'], ['小溪','calm',29,'tint3','cloud'],
    ['桃子','happy',83,'tint0','heart'], ['蓝蓝','quiet',156,'tint4','note'],
    ['早安','tired',25,'tint2','cloud']
  ].map(([nickname,stateId,minutes,tintId,stickerId],i) => {
    const id = 'sample'+i
    const illustrated = resolveIllustrated({ libraryId:'spoon_rabbit', colorId:i%2?'ochre':'apricot' })
    const createdAt = new Date(Date.now()-minutes*60000).toISOString()
    return {
      design:{tintId,stickerId}, photoAvatar:null, illustrated, sample:true, demo:true,
      user:{id,nickname,cardTags:sampleTags[i],privacy:{visibility:'friends',showOnWall:true,allowInteraction:true}},
      records:[{id,stateId,illustrated,createdAt,text:DailyAvatar.states.getState(stateId).texts[0]}]
    }
  })
  // 与小程序端演示数据对齐：阿橙对早安的最新状态有一条贴纸回应（好友墙「最新回应」演示）。
  samples[0].reactions = { sample4:[{ fromId:'sample0', fromName:'阿橙', kind:'贴纸', stateId:'happy',
    at:new Date(Date.now()-60000).toISOString() }] }
  // 预置关系只存在于独立示例中。新建的本机账号没有任何预置好友。
  const demoRelations = samples.slice(1).map(a=>({aId:samples[0].user.id,bId:a.user.id,
    since:samples[0].records[0].createdAt, active:true,demo:true}))
  const demo = DailyAvatar.relations.createRelations({relations:demoRelations})
  function visible(a, viewer) {
    if (!(a.demo ? demo : store).canView(a.user.id,viewer)) return false
    const p = a.user.privacy
    const r = DailyAvatar.echo.currentRecord(a.records[0])
    if (a.user.id === viewer || !r || !p.showOnWall) return false
    if (p.visibility !== 'friends' && !(p.visibility === 'partial' && p.friendIds.includes(viewer))) return false
    // 旧记录与示例没有单卡快照，沿用账号级判断。
    return !r.visibility || r.visibility === 'friends' ||
      (r.visibility === 'partial' && (r.visibleTo || []).includes(viewer))
  }
  const kinds = ['拥抱','加油','收到','贴纸']
  function responses(a,id) {
    const saved = a.reactions?.[id]
    if (!saved) return []
    if (Array.isArray(saved)) return saved
    // 旧版只存计数，按原发送账号恢复，时间未知。
    return Object.entries(saved).flatMap(([kind,count])=>Array.from({length:count},()=>({
      fromId:a.user.id,fromName:a.user.nickname,kind,at:null
    })))
  }
  const newestFirst = (a,b)=>(b.at || '').localeCompare(a.at || '')
  function responsesByRecord() {
    const all = [...samples,...read().accounts]
    const grouped = new Map()
    for (const a of all) {
      for (const id of Object.keys(a.reactions || {})) {
        const entries = grouped.get(id) || []
        for (const response of responses(a,id)) entries.push({ ...response, recordId:id })
        grouped.set(id, entries)
      }
    }
    for (const entries of grouped.values()) entries.sort(newestFirst)
    return grouped
  }
  function responsesFor(myRecordIds) {
    const grouped = responsesByRecord()
    return [...new Set(myRecordIds)].flatMap(id=>grouped.get(id) || []).sort(newestFirst)
  }
  function react(id, kind) {
    change((a, db) => {
      const target = db.accounts.find(b => b.records[0]?.id === id)
      if (!kinds.includes(kind) || !target || !visible(target,db.current) || !target.user.privacy.allowInteraction) return
      const response = {fromId:a.user.id,fromName:a.user.nickname,kind,at:new Date().toISOString()}
      if (kind==='贴纸') response.stateId = a.records[0]?.stateId
      a.reactions ||= {}
      a.reactions[id] = [...responses(a,id),response]
    })
  }
  return {store,persistent,read,account,change,getDesign,setDesign,getIllustrated,setIllustrated,getPhotoAvatar,setPhotoAvatar,publish,
    listPets,adoptPet,switchPet,
    erase,removeRecord,samples,demoRelations,visible,react,responsesByRecord,responsesFor,kinds}
})()
