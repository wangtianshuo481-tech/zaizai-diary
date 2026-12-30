function imprintOverlay(mark) {
  if (!mark?.glyph || !Number.isFinite(mark.x) || !Number.isFinite(mark.y)) return ''
  const glyph = mark.glyph.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return `<span class="imprint${mark.trimId === 'ring' ? ' ring' : ''}" style="left:${mark.x}%;top:${mark.y}%">${glyph}</span>`
}
function shareOverlay(row) {
  return imprintOverlay({ ...row.imprintPos, glyph:row.imprintGlyph })
}

// 预览、确认后的卡面和匿名单页使用同一渲染器。图片路径只能来自表情注册表。
const shareCard = (() => {
  const { rabbit, share, species, tags: tagLib } = DailyAvatar
  const escape = str => str.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  return row => {
    if (row.closed) return `<p class="share-closed">${escape(row.message)}</p>`
    const { vertexKey, statusText, date, petName, ownerName, tags, extraLine, speciesId } = row
    const sp = species.get(speciesId)
    const mbtiTag = row.mbti ? tagLib.getMbtiType(row.mbti) : null
    return `<article class="share-card">
      <div class="pose-wrap"><img src="${sp.webPath(share.vertex(vertexKey, speciesId).vertex)}" alt="${sp.name}">${shareOverlay(row)}</div>
      <div class="share-copy">
        <h2>${escape(statusText)}</h2>
        <time>${escape(date)}</time>
        <div class="share-names">${row.petOnly ? escape(petName) + ' 的小屋日常' : escape(petName) + ' <span>和主人</span> ' + escape(ownerName)}${mbtiTag ? ` <span class="mbti-chip" style="--mbti-color:${mbtiTag.color}">${mbtiTag.label}</span>` : ''}</div>
        ${tags.length ? `<div class="share-tags">${tags.map(t => `<span>${escape(t)}</span>`).join('')}</div>` : ''}
        ${extraLine ? `<p>${escape(extraLine)}</p>` : ''}
      </div>
    </article>`
  }
})()
