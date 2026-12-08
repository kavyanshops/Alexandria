export function paintPage(element, area = element.getBoundingClientRect(), source = element) {
  const doc = source.ownerDocument
  const view = doc.defaultView
  const scale = Math.min(window.devicePixelRatio || 1, 1.65)
  const canvas = doc.createElement('canvas')
  canvas.width = Math.max(1, Math.round(area.width * scale))
  canvas.height = Math.max(1, Math.round(area.height * scale))
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  const computed = view.getComputedStyle(element)
  ctx.fillStyle = computed.backgroundColor === 'rgba(0, 0, 0, 0)' ? '#fffaf0' : computed.backgroundColor
  ctx.fillRect(0, 0, area.width, area.height)

  for (const image of source.querySelectorAll('img, canvas')) {
    const box = image.getBoundingClientRect()
    if (box.right < area.left || box.left > area.right || box.bottom < area.top || box.top > area.bottom) continue
    if (image.nodeName === 'CANVAS' || image.complete && image.naturalWidth) {
      ctx.drawImage(image, box.left - area.left, box.top - area.top, box.width, box.height)
    }
  }

  const walker = doc.createTreeWalker(source, NodeFilter.SHOW_TEXT)
  const range = doc.createRange()
  let node
  while ((node = walker.nextNode())) {
    if (!node.data.trim() || !node.parentElement) continue
    const parentBox = node.parentElement.getBoundingClientRect()
    if (parentBox.right < area.left || parentBox.left > area.right || parentBox.bottom < area.top || parentBox.top > area.bottom) continue
    const style = view.getComputedStyle(node.parentElement)
    if (style.display === 'none' || style.visibility === 'hidden' || style.color === 'rgba(0, 0, 0, 0)') continue
    ctx.fillStyle = style.color
    ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    ctx.direction = style.direction
    ctx.textAlign = style.direction === 'rtl' ? 'right' : 'left'
    const fontMetrics = ctx.measureText('Hg')
    const ascent = fontMetrics.fontBoundingBoxAscent || parseFloat(style.fontSize) * 0.8
    const descent = fontMetrics.fontBoundingBoxDescent || parseFloat(style.fontSize) * 0.2
    for (const match of node.data.matchAll(/\S+/gu)) {
      const word = match[0]
      range.setStart(node, match.index)
      range.setEnd(node, match.index + word.length)
      const boxes = range.getClientRects()
      function draw(glyph, box) {
        if (!box?.width || box.right < area.left || box.left > area.right || box.bottom < area.top || box.top > area.bottom) return
        const baseline = box.top - area.top + (box.height - ascent - descent) / 2 + ascent
        ctx.fillText(glyph, (style.direction === 'rtl' ? box.right : box.left) - area.left, baseline, box.width)
      }
      if (boxes.length <= 1) draw(word, boxes[0])
      else {
        let offset = match.index
        for (const letter of word) {
          range.setStart(node, offset)
          offset += letter.length
          range.setEnd(node, offset)
          draw(letter, range.getClientRects()[0])
        }
      }
    }
  }
  return canvas
}
