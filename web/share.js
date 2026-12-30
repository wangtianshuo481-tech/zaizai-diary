;(() => {
  const { resolveSnapshot, snapshotKey } = DailyAvatar.share
  const id = new URLSearchParams(location.search).get('id')
  const main = document.querySelector('main')
  const footer = document.getElementById?.('platform-entry')
  const label = footer?.textContent
  let timer
  function render() {
    clearTimeout(timer)
    const row = resolveSnapshot(id)
    main.innerHTML = shareCard(row)
    if (footer) {
      footer.textContent = label
      // 仅从已发布副本恢复凭据，忽略地址中自行添加的邀请参数。
      if (row.inviteId) {
        const entry = document.createElement('a')
        entry.href = 'index.html?via=timeline#/invite/' + row.inviteId
        entry.textContent = label
        footer.replaceChildren(entry)
      }
    }
    if (!row.closed) timer = setTimeout(render, Math.max(0, row.expiresAt - Date.now()))
  }
  window.addEventListener('storage', event => {
    if (event.key === null || event.key === snapshotKey(id)) render()
  })
  window.addEventListener('pageshow', render)
  document.addEventListener('visibilitychange', render)
  render()
})()
