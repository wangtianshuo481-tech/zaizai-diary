;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const { localDate } = commonJS ? require('./date') : globalThis.DailyAvatar.date
  const { getState } = commonJS ? require('./states') : globalThis.DailyAvatar.states
  const { getPersona } = commonJS ? require('./personas') : globalThis.DailyAvatar.personas
  const { resolveImprint } = commonJS ? require('./imprint') : globalThis.DailyAvatar.imprint
  const petLogic = commonJS ? require('./pet') : globalThis.DailyAvatar.pet
  const { getMbtiType } = commonJS ? require('./tags') : globalThis.DailyAvatar.tags
  // 生命阶段新口径（STAGES 裁定 T4）：关系面投影的阶段字符串只许出自
  // life_stage／life_stage_wire，惰性取（浏览器加载序中 relations 早于
  // life_stage，故调用时才读，与 copet 口径一致）。段位经 advanceForPet
  // 合段守地板：地板认共养条目本体 copet.lifeStageState（T3 起存），
  // 天数认合并照料史的 derivePet days，共同经历认合并账本
  // （history＋collection）——与 copet.lifePhaseFor 同源同值。
  const lifeStageApis = () => {
    if (commonJS) {
      try { return { wire: require('./life_stage_wire'), ls: require('./life_stage') } }
      catch { return { wire: null, ls: null } }
    }
    const ns = globalThis.DailyAvatar || {}
    return { wire: ns.lifeStageWire || null, ls: ns.lifeStage || null }
  }
  function coPetStageName(sharedPet) {
    const { wire, ls } = lifeStageApis()
    if (!wire || !ls || !sharedPet) return null
    try {
      const derived = petLogic.derivePet(sharedPet.history || [])
      const petForWire = { daysTogether: derived.days }
      const bundle = { history: sharedPet.history || [], collection: sharedPet.collection || [] }
      const advanced = wire.advanceForPet(sharedPet.lifeStageState || undefined, petForWire, bundle)
      sharedPet.lifeStageState = advanced.state
      return advanced.phaseName
    } catch { return null }
  }
  const valid = s => typeof s === 'string' && !!s.trim()
  const now = () => new Date().toISOString()
  const pair = (r,a,b) => (r.aId === a && r.bId === b) || (r.aId === b && r.bId === a)
  function localCode() {
    const bytes = new Uint8Array(6)
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes)
    else for (let i=0; i<bytes.length; i++) bytes[i] = Math.floor(Math.random()*256)
    return 'i' + Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
  }

  // state 描述整条邀请到达的最远阶段。每个接收方的权限只取决于双方关系。
  function createRelations(db = {}) {
    db.invites ||= []
    db.relations ||= []
    db.relationEvents ||= []
    db.blockedInvites ||= []
    const record = (event_name,user_id) => db.relationEvents.push({
      event_name, event_time:now(), is_sandbox:true, ...(user_id && {user_id})
    })
    function createInvite(fromId, petName) {
      if (!valid(fromId) || !valid(petName)) throw Error('请确认邀请人和宠物名')
      const id = localCode()
      if (db.invites.some(i=>i.id===id)) throw Error('请重新生成邀请码')
      const invite = { id, fromId, petName, createdAt:now(), state:'created', revoked:false }
      db.invites.push(invite)
      return {...invite}
    }
    function lookup(id,userId) {
      const row = db.invites.find(i=>i.id===id)
      if (!row || row.revoked !== false || db.blockedInvites.some(b=>b.id===id && b.userId===userId)) {
        throw Error('邀请已失效')
      }
      return row
    }
    function openInvite(id,userId) {
      const row = lookup(id,userId)
      if (row.fromId !== userId) {
        if (row.state === 'created') row.state = 'opened'
        record('invite_opened')
      }
      return {...row}
    }
    const find = (a,b) => db.relations.find(r=>pair(r,a,b))
    const canView = (a,b) => valid(a) && valid(b) && a !== b && find(a,b)?.active === true
    function acceptInvite(id,userId) {
      const row = lookup(id,userId)
      const aId = row.fromId, bId = userId
      if (!valid(bId) || aId === bId) throw Error('请用接收方账号接受邀请')
      const previous = find(aId,bId)
      if (previous?.active) return {...previous}
      const relation = { aId,bId,since:now(),active:true }
      row.state = 'accepted'
      record('invite_accepted',bId)
      if (previous) Object.assign(previous,relation)
      else db.relations.push(relation)
      record('relation_established',bId)
      return {...relation}
    }
    function revokeInvite(id,userId) {
      const row = lookup(id)
      if (row.fromId !== userId) throw Error('只有发起者能撤回邀请')
      row.revoked = true
      return true
    }
    function removeRelation(a,b) {
      const row = find(a,b)
      if (!row?.active) return false
      row.active = false
      // 仅对刚解绑的两人作废此前的凭据，群中其他人仍可独立选择。
      for (const {id,fromId} of db.invites) {
        if (fromId === a || fromId === b) db.blockedInvites.push({id,userId:fromId===a?b:a})
      }
      return true
    }
    return {createInvite,openInvite,acceptInvite,revokeInvite,removeRelation,canView,canInteract:canView,
      lookup,record,events:()=>db.relationEvents.map(e=>({...e}))}
  }

  function eraseAccount(db,id) {
    const ids = new Set((db.invites || []).filter(i=>i.fromId===id).map(i=>i.id))
    db.invites = (db.invites || []).filter(i=>!ids.has(i.id))
    db.blockedInvites = (db.blockedInvites || []).filter(b=>b.userId!==id && !ids.has(b.id))
    db.relations = (db.relations || []).filter(r=>r.aId!==id && r.bId!==id)
    db.relationEvents = (db.relationEvents || []).filter(e=>e.user_id!==id)
    for (const a of db.accounts) if (ids.has(a.pendingInvite)) delete a.pendingInvite
  }

  function weekDates(today = new Date()) {
    return Array.from({length:7}, (_,i) => {
      const day = new Date(today)
      day.setDate(day.getDate() - 6 + i)
      return localDate(day)
    })
  }

  function recentStrip(recent = []) {
    return weekDates().map((date, i) => {
      const word = recent.find(r => r.date === date)?.word || '·'
      return { date, today:i === 6, label:Array.from(word).slice(0,2).join(''), title:date + ' ' + word }
    })
  }

  // 按本地日历查近况。记录按写入倒序存放，每天只取第一条获准展示的记录。
  function recentRecords(records, dates, visible) {
    const days = new Map()
    for (const r of records) {
      if (r.withdrawn || days.has(r.date) || !dates.includes(r.date) || !visible(r)) continue
      const word = r.word || (r.personaId ? getPersona(r.personaId).name : getState(r.stateId).zh)
      days.set(r.date, {date:r.date, stateId:r.stateId, word})
      if (days.size === dates.length) break
    }
    return dates.map(date => days.get(date)).filter(Boolean).reverse()
  }

  function createRelationStore({ read, write, active, snapshots, echo, canViewRecord }) {
    const self = db => active(db).user.id
    function describe(db,id) {
      const me = self(db), graph = createRelations(db)
      const i = graph.lookup(id,me)
      const owner = db.accounts.find(a=>a.user.id===i.fromId)
      if (!owner || owner.sample || owner.demo) throw Error('邀请已失效')
      const snapshot = i.snapshotId ? snapshots.resolveSnapshot(i.snapshotId) : null
      if (i.snapshotId && snapshot?.inviteId !== id) throw Error('邀请已失效')
      return { ...i, ownerName:snapshot?.ownerName || i.ownerName, snapshot,
        own:i.fromId===me, connected:graph.canView(me,i.fromId) }
    }
    function contacts(db) {
      const graph = createRelations(db), me = self(db)
      return db.accounts.filter(a=>!a.sample && !a.demo && graph.canView(me,a.user.id))
    }
    function friendsFeed(db = read()) {
      const me = self(db)
      const time = Date.now(), dates = weekDates(time)
      const visits = new Map()
      for (const {targetUserId, at} of db.echoEvents || []) {
        const age = time - Date.parse(at)
        if (age >= 0 && age < 7 * 86400000) visits.set(targetUserId, (visits.get(targetUserId) || 0) + 1)
      }
      return contacts(db).flatMap(({user,records,illustrated,pet})=>{
        const {id:userId,nickname,privacy} = user
        if (!echo.canSeePet(privacy,me)) return []
        const r = echo.currentRecord(records[0])
        if (r?.visibility && !canViewRecord(r,me)) return []
        if (!r && !illustrated) return []
        // 近况不含原文与精确时间。小屋只投影带回物名称和日期、回响总数。
        const recent = recentRecords(records, dates, row => canViewRecord(row,me))
        const petLife = illustrated ? {
          brings:(pet?.collection || []).filter(e => e.source !== 'gift' && e.kind !== 'milestone')
            .sort((a,b) => b.date.localeCompare(a.date)).slice(0,3).map(({name,date}) => ({name,date})),
          visitors7d:visits.get(userId) || 0
        } : null
        // 往来只记双向：单方刷不出来；积累只增不灭，断档只显示上次互动。
        // 好友留言同样算往来：留一句、回一句，两边都来过才往上长。
        const flows = [...(db.petInteractions || []), ...(db.messages || [])].filter(e =>
          (e.fromId === me && e.toUserId === userId) || (e.fromId === userId && e.toUserId === me))
        const sent = flows.filter(e => e.fromId === me).length
        const received = flows.length - sent
        const bond = { sent, received, mutual:Math.min(sent, received),
          lastAt:flows.map(e => e.at).sort().at(-1) || null }
        const relation = (db.relations || []).find(row => pair(row, me, userId))
        // 共养宠物挂在双方的动态条目上：状态卡与好友房同框区据此呈现，
        // 只投影名字、物种与阶段，不带对方的私人照料明细。
        const sharedPet = (db.copets || []).find(c => c.active && c.owners.includes(me) && c.owners.includes(userId))
        const coPet = sharedPet ? { id:sharedPet.id, name:sharedPet.name, speciesId:sharedPet.speciesId,
          stage:coPetStageName(sharedPet), careCount:sharedPet.history.length } : null
        const entry = {userId,nickname,illustrated,interact:privacy.allowInteraction === true,
          recent, petLife, bond, since:relation?.since || null, coPet,
          mbti:getMbtiType(pet?.mbti), personality:illustrated ? petLogic.derivePet(pet?.history || []).personality.word : null,
          imprint:resolveImprint(pet?.imprint), firstNote:pet?.firstNote || ''}
        if (!r) return [{...entry,id:null}]
        const {id,stateId,word,personaId,text,date,createdAt,cardTags,vertexKey} = r
        return [{...entry,id,stateId,word,personaId,text,date,createdAt,cardTags,vertexKey}]
      })
    }
    return {
      createInvite() {
        return write(db=>{
          const a = active(db)
          return issue(db,a,a.illustrated?.cubName || '折耳兔')
        })
      },
      getInvite:id=>describe(read(),id),
      openInvite(id) {
        return write(db=>{
          describe(db,id)
          createRelations(db).openInvite(id,self(db))
          return describe(db,id)
        })
      },
      rememberInvite(id) {
        return write(db=>{
          const a = active(db)
          if (id) {
            if (describe(db,id).own) throw Error('不能接受自己的邀请')
            a.pendingInvite = id
          } else delete a.pendingInvite
          return true
        })
      },
      acceptInvite(id,userId) {
        return write(db=>{
          if (userId !== undefined && userId !== self(db)) throw Error('请确认当前账号')
          describe(db,id)
          const result = createRelations(db).acceptInvite(id,self(db))
          if (active(db).pendingInvite===id) delete active(db).pendingInvite
          return result
        })
      },
      listInvites() {
        const db = read()
        return (db.invites || []).filter(i=>i.fromId===self(db) && !i.revoked)
          .filter(i=>!i.snapshotId || snapshots.resolveSnapshot(i.snapshotId).inviteId===i.id)
          .map(({id,petName,snapshotId})=>({id,petName,snapshotId}))
      },
      revokeInvite:id=>write(db=>createRelations(db).revokeInvite(id,self(db))),
      removeRelation(a,b) {
        return write(db=>{
          const me = self(db)
          if (b !== undefined && a!==me && b!==me) throw Error('只能移除自己的关系')
          const other = a===me ? b : a
          if (!createRelations(db).removeRelation(me,other)) return false
          for (const {user} of db.accounts) {
            if (user.id!==me && user.id!==other) continue
            user.privacy.friendIds = user.privacy.friendIds.filter(id=>id!==(user.id===me?other:me))
          }
          return true
        })
      },
      listFriends:()=>contacts(read()).map(({user:{id,nickname}})=>({id,nickname})),
      canView:(a,b)=>createRelations(read()).canView(a,b),
      canInteract:(a,b)=>createRelations(read()).canInteract(a,b),
      friendsFeed:()=>friendsFeed(),
      markFriendShown(id) {
        return write(db=>{
          const a = active(db)
          if (a.firstFriendShown || !friendsFeed(db).some(r=>r.userId===id)) return false
          a.firstFriendShown = true
          createRelations(db).record('first_friend_shown',self(db))
          return true
        })
      }
    }
  }

  function issue(db,account,petName,snapshotId) {
    const row = createRelations(db).createInvite(account.user.id,petName)
    const saved = db.invites[db.invites.length-1]
    if (snapshotId) saved.snapshotId = snapshotId
    else saved.ownerName = account.user.nickname
    return row
  }
  const api = {createRelations,createRelationStore,issue,eraseAccount,weekDates,recentStrip}
  if (typeof module !== 'undefined' && module.exports) module.exports = api
  else (globalThis.DailyAvatar ||= {}).relations = api
})()
