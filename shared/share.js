;(function () {
  const commonJS = typeof module !== 'undefined' && module.exports
  const rabbit = commonJS ? require('./rabbit') : globalThis.DailyAvatar.rabbit
  const species = commonJS ? require('./species') : globalThis.DailyAvatar.species
  const tagLib = commonJS ? require('./tags') : globalThis.DailyAvatar.tags
  const duration = 24 * 60 * 60 * 1000
  const closed = () => ({ closed:true, message:'这次表达已收起' })
  const snapshotKey = id => 'daily-state-avatar:share:v1:' + id
  const vertex = (key, speciesId) => species.get(speciesId).expressions.find(e => e.id === key)

  function eraseSnapshots(storage, db, ownerId) {
    const ids = new Set(db.accounts.find(a => a.user.id === ownerId)?.shareIds)
    db.shareSnapshots = (db.shareSnapshots || []).filter(row => {
      if (!ids.has(row.id)) return true
      storage.setItem(snapshotKey(row.id), '')
      return false
    })
  }

  // 只为本人选的原词建议预览动作。可换帧，不从动作、来历或历史反推状态。
  function suggestedVertex(stateId, word) {
    if (['忙','忙碌','开会','专注中'].includes(word)) return 'busywait'
    if (['请勿打扰','不想说话'].includes(word)) return 'refuse'
    if (['我在线上','Q我吧','想聊聊天'].includes(word)) return 'greeting'
    return { happy:'celebrate', energetic:'greeting', calm:'agree', tired:'lieflat',
      quiet:'dismissive', lieflat:'lieflat', annoyed:'confused', goodnight:'goodnight' }[stateId] || 'greeting'
  }

  // 创建和读取都重新投影。数组只接受文本，禁止把带来历的对象嵌入公开字段。
  // petOnly 是宠物经历卡的口径：宠物单独出镜，主人不入镜——不要求也不带主人名。
  function publicFields({ vertexKey, statusText, date, petName, ownerName, tags, extraLine, imprintGlyph, imprintPos, speciesId, petOnly, mbti }) {
    const validText = v => typeof v === 'string' && v.trim().length > 0
    const only = petOnly === true
    if (!vertex(vertexKey, speciesId) || ![statusText, date, petName].every(validText) ||
        (!only && !validText(ownerName))) {
      throw Error('请检查分享内容')
    }
    // 物种随快照定格：朋友圈里看到的必须是主人那只宠物的脸。折耳兔为默认，不落字段。
    const sp = speciesId && speciesId !== 'spoon_rabbit' && species.ORDER.includes(speciesId) ? speciesId : null
    // MBTI 徽章随宠物出镜：只接受 16 型之一的四字母，其余值一律不进公开快照。
    const mbtiTag = typeof mbti === 'string' ? tagLib.getMbtiType(mbti) : null
    return { vertexKey, statusText, date, petName, ownerName: only ? null : ownerName, ...(only && { petOnly:true }),
      ...(sp && { speciesId:sp }), ...(mbtiTag && mbtiTag.label === mbti && { mbti }),

      ...(validText(imprintGlyph) && Array.from(imprintGlyph).length <= 2 && { imprintGlyph }),
      ...(Number.isFinite(imprintPos?.x) && Number.isFinite(imprintPos?.y) &&
        { imprintPos:{ x:imprintPos.x, y:imprintPos.y } }),
      tags:Array.isArray(tags) ? tags.filter(validText) : [],
      extraLine:validText(extraLine) ? extraLine : null }
  }

  // db.shareSnapshots 与原记录分开，归属只记在账号侧。单页只取按 id 发布的
  // 一份白名单副本，不读取整库、不查当前用户，也不回退到普通模式的原记录。
  // 读取失败标记：storage.getItem 本身抛错时回一个带不可枚举 loadError 的
  // 收起对象——序列化与深等值仍与真收起完全一致（既有调用方行为不变），
  // 只有直接消费者（如匿名单页 reader）能据此区分读取失败与真收起。
  const loadFailed = () => {
    const row = closed()
    Object.defineProperty(row, 'loadError', { value: true })
    return row
  }
  // 单页 toast 转发：匿名单页文件面不许直用平台接口，提示动作由读取层代发。
  function notifyLoadFallback(title) {
    try {
      if (typeof wx !== 'undefined' && typeof wx.showToast === 'function') wx.showToast({ title, icon: 'none' })
    } catch {}
  }

  function createShareStore(storage, { read, write, active, issue }) {
    function resolveSnapshot(id, now = Date.now()) {
      // 先读存储再验 id：存储本身不可用时，无论 id 形态如何都须报读取失败，
      // 不能让无 id 的错误态访问（波十二夹具口径）也伪装成真收起。
      let raw
      try { raw = storage.getItem(snapshotKey(id)) } catch { return loadFailed() }
      if (typeof id !== 'string' || !/^s[\da-f]+$/.test(id)) return closed()
      try {
        const row = JSON.parse(raw || 'null')
        const time = typeof now === 'string' ? Date.parse(now) : Number(now)
        if (!row || row.id !== id || row.revoked !== false || !Number.isFinite(row.createdAt) ||
            !Number.isFinite(time) || time < row.createdAt ||
            row.expiresAt !== row.createdAt + duration || !(time < row.expiresAt)) return closed()
        const inviteId = typeof row.inviteId === 'string' && /^i[0-9a-f]{12}$/.test(row.inviteId) ? row.inviteId : null
        return { id, ...publicFields(row), ...(inviteId && {inviteId}), createdAt:row.createdAt, expiresAt:row.expiresAt, revoked:false }
      } catch {
        return closed()
      }
    }
    function createSnapshot(ownerId, input, { invite = false } = {}) {
      if (!ownerId) throw Error('缺少分享者')
      const fields = publicFields(input)
      // 本机演示标识。U10 云端发布时须由服务生成标识并确定发布时间。
      const bytes = new Uint8Array(16)
      if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes)
      else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
      const id = 's' + Array.from(bytes, b => b.toString(16).padStart(2,'0')).join('')
      const key = snapshotKey(id)
      if (storage.getItem(key)) throw Error('请重新确认分享')
      const createdAt = Date.now()
      const snapshot = { id, ...fields, createdAt, expiresAt:createdAt + duration, revoked:false }
      // 先登记归属，再发布。公开写入失败时不从私库兜底。
      write(db => {
        const account = active(db,ownerId)
        if (account.user.id !== ownerId) throw Error('只能公开自己的表达')
        if (invite === true) {
          if (!issue) throw Error('请在普通模式确认邀请')
          snapshot.inviteId = issue(db,account,fields.petName,id).id
        }
        account.shareIds ||= []
        account.shareIds.unshift(id)
        db.shareSnapshots.unshift(snapshot)
        return true
      })
      try {
        storage.setItem(key, JSON.stringify(snapshot))
      } catch (error) {
        if (storage.getItem(key)) storage.setItem(key,'')
        forget(id)
        throw error
      }
      return snapshot
    }
    function forget(id) {
      write(db => {
        const account = active(db)
        if (db.invites) db.invites = db.invites.filter(i=>i.snapshotId!==id)
        account.shareIds = account.shareIds.filter(value => value !== id)
        db.shareSnapshots = db.shareSnapshots.filter(row => row.id !== id)
        return true
      })
    }
    function revokeSnapshot(id) {
      if (!active(read()).shareIds?.includes(id)) return false
      storage.setItem(snapshotKey(id), JSON.stringify({ id, revoked:true }))
      forget(id)
      return true
    }
    function listSnapshots() {
      const ids = active(read()).shareIds || []
      return ids.map(id => resolveSnapshot(id)).filter(s => !s.closed)
    }
    return { createSnapshot, resolveSnapshot, revokeSnapshot, listSnapshots }
  }

  // 独立演示只管理本实例创建的快照，普通模式由 store 注入当前账号及持久化。
  const memory = new Map()
  const demo = { shareSnapshots:[], accounts:new Map() }
  const local = createShareStore({
    getItem(key) {
      if (typeof wx !== 'undefined') return wx.getStorageSync(key)
      if (typeof window !== 'undefined') return window.localStorage.getItem(key)
      return memory.get(key)
    },
    setItem(key, value) {
      if (typeof wx !== 'undefined') return wx.setStorageSync(key,value)
      if (typeof window !== 'undefined') return window.localStorage.setItem(key,value)
      memory.set(key,value)
    }
  }, {
    read:() => demo, write:fn => fn(demo),
    active(db, id) {
      if (id) db.ownerId = id
      if (!db.accounts.has(db.ownerId)) db.accounts.set(db.ownerId,{ user:{ id:db.ownerId } })
      return db.accounts.get(db.ownerId)
    }
  })
  const api = { ...local, createShareStore, eraseSnapshots, snapshotKey, vertex, suggestedVertex, notifyLoadFallback }
  if (commonJS) module.exports = api
  else (globalThis.DailyAvatar ||= {}).share = api
})()
