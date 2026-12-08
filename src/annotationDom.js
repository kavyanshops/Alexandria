import { annotationColors, quoteAnchor, resolveQuote } from './annotationAnchors'

const highlightNames = [...annotationColors, 'underline']
export const highlightRules = [
  '::highlight(alexandria-gold) { background-color: #f7cc4fc7; }',
  '::highlight(alexandria-rose) { background-color: #ed87a3ad; }',
  '::highlight(alexandria-mint) { background-color: #73cdb1b8; }',
  '::highlight(alexandria-blue) { background-color: #7bb5ecc2; }',
  '::highlight(alexandria-underline) { text-decoration: underline 2px #c97728; }',
].join('\n') + `
.reader[data-theme=dark] :is(.paged-sheet, .reading-text) p::highlight(alexandria-gold),
.reader[data-theme=contrast] :is(.paged-sheet, .reading-text) p::highlight(alexandria-gold) { color: #201804; background-color: #f6ce60; }
.reader[data-theme=dark] :is(.paged-sheet, .reading-text) p::highlight(alexandria-rose),
.reader[data-theme=contrast] :is(.paged-sheet, .reading-text) p::highlight(alexandria-rose) { color: #27121b; background-color: #f5acbd; }
.reader[data-theme=dark] :is(.paged-sheet, .reading-text) p::highlight(alexandria-mint),
.reader[data-theme=contrast] :is(.paged-sheet, .reading-text) p::highlight(alexandria-mint) { color: #10241c; background-color: #92dbc3; }
.reader[data-theme=dark] :is(.paged-sheet, .reading-text) p::highlight(alexandria-blue),
.reader[data-theme=contrast] :is(.paged-sheet, .reading-text) p::highlight(alexandria-blue) { color: #132339; background-color: #a0c6ef; }
`

function textMap(root, separator = '') {
  const doc = root.ownerDocument
  const walker = doc.createTreeWalker(root, 4)
  const runs = []
  let text = ''
  let node
  while ((node = walker.nextNode())) {
    if (!node.data.trim()) continue
    if (text) text += separator
    runs.push({ node, start: text.length })
    text += node.data
  }
  return { text, runs }
}

function textContentSurface(root, location, text) {
  const runs = []
  for (const block of root.querySelectorAll('[data-annotation-start]')) {
    const { runs: nodes } = textMap(block)
    for (const { node, start } of nodes) runs.push({ node, start: start + Number(block.dataset.annotationStart) })
  }
  return { root, location, text, runs }
}

export function annotationSurfaces(scope, context) {
  if (context.format === 'pdf') {
    return Array.from(scope.querySelectorAll('.reader-pdf-text'), (root) => ({
      root, location: { format: 'pdf', index: Number(root.parentElement.dataset.page) - 1 },
      ...textMap(root, ' '),
    }))
  }
  if (context.format === 'epub') {
    const frame = scope.querySelector('.publisher-page-stage iframe')
    const root = frame?.contentDocument?.getElementById('alexandria-publisher-body')
    if (!root) return []
    const { chapter, section, cfi } = frame.dataset
    return [{ root, location: { format: 'epub', index: Number(chapter), section: Number(section), cfi }, ...textMap(root) }]
  }
  const root = scope.querySelector('.paged-spread, .reading-text')
  return root ? [textContentSurface(root, { format: 'text', index: context.index }, context.text)] : []
}

function cfiAt(run, offset, prefix) {
  const host = run.node.parentElement
  const path = host?.closest('[data-epub-path]')?.getAttribute('data-epub-path')
  if (!prefix || !path) return undefined
  let slot = 1
  let precedingText = 0
  for (let sibling = run.node.previousSibling; sibling; sibling = sibling.previousSibling) {
    if (sibling.nodeType === 1) {
      slot += 2
      for (let element = sibling.previousElementSibling; element; element = element.previousElementSibling) slot += 2
      break
    }
    if (sibling.nodeType === 3) precedingText += sibling.length
  }
  return `epubcfi(${prefix}!${path}/${slot}:${offset + precedingText})`
}

function captureSurface(surface, selectionRange) {
  const { root, location, text, runs } = surface
  if (!selectionRange.intersectsNode(root)) return null
  let first
  let last
  for (const run of runs) {
    const { node, start } = run
    if (selectionRange.comparePoint(node, node.length) < 0 || selectionRange.comparePoint(node, 0) > 0) continue
    const from = selectionRange.startContainer === node ? selectionRange.startOffset : 0
    const to = selectionRange.endContainer === node ? selectionRange.endOffset : node.length
    if (to <= from) continue
    first ??= { run, relative: from, absolute: start + from }
    last = { run, relative: to, absolute: start + to }
  }
  if (!first || !last) return null
  const { cfi, ...pointer } = location
  const anchor = quoteAnchor(pointer, text, first.absolute, last.absolute)
  if (cfi) {
    anchor.startCfi = cfiAt(first.run, first.relative, cfi)
    anchor.endCfi = cfiAt(last.run, last.relative, cfi)
  }
  return anchor.quote.trim() ? anchor : null
}

export function captureSelection(surfaces, doc) {
  const selection = doc?.getSelection()
  if (!selection || selection.isCollapsed || !selection.rangeCount) return []
  return surfaces.filter(({ root }) => root.ownerDocument === doc)
    .map((surface) => captureSurface(surface, selection.getRangeAt(0))).filter(Boolean)
}

export function rangesFor(surface, anchor) {
  if (surface.location.format !== anchor.format || surface.location.index !== anchor.index) return []
  const matched = resolveQuote(surface.text, anchor)
  if (!matched) return []
  const ranges = []
  for (const { node, start } of surface.runs) {
    const from = Math.max(start, matched.start)
    const to = Math.min(start + node.length, matched.end)
    if (from >= to) continue
    const range = node.ownerDocument.createRange()
    range.setStart(node, from - start)
    range.setEnd(node, to - start)
    ranges.push(range)
  }
  return ranges
}

export function paintAnnotations(surfaces, marks) {
  const styles = new Map()
  const docs = new Set(surfaces.map(({ root }) => root.ownerDocument))
  for (const doc of docs) styles.set(doc, Object.fromEntries(highlightNames.map((name) => [name, []])))
  for (const mark of marks) {
    if (!mark.ranges) continue
    const name = mark.type === 'underline' ? 'underline'
      : annotationColors.includes(mark.color) ? mark.color : 'gold'
    for (const surface of surfaces) {
      const bucket = styles.get(surface.root.ownerDocument)[name]
      for (const anchor of mark.ranges) bucket.push(...rangesFor(surface, anchor))
    }
  }
  const overlays = []
  for (const [doc, names] of styles) {
    const view = doc.defaultView
    if (view?.CSS?.highlights && view.Highlight) {
      if (!doc.getElementById('alexandria-annotation-colors')) {
        const style = doc.createElement('style')
        style.id = 'alexandria-annotation-colors'
        style.textContent = highlightRules
        doc.head.append(style)
      }
      for (const name of highlightNames) {
        const key = `alexandria-${name}`
        if (names[name].length) {
          const highlight = new view.Highlight(...names[name])
          highlight.priority = name === 'underline' ? 2 : 1
          view.CSS.highlights.set(key, highlight)
        } else view.CSS.highlights.delete(key)
      }
    } else {
      const frame = doc.defaultView.frameElement
      const frameBox = frame?.getBoundingClientRect()
      const overlay = doc.createElement('div')
      overlay.setAttribute('aria-hidden', 'true')
      overlay.className = 'annotation-fallback-layer'
      for (const name of highlightNames) {
        for (const range of names[name]) {
          for (const box of range.getClientRects()) {
            if (!box.width || !box.height || (frameBox && (box.left >= frameBox.width || box.right <= 0))) continue
            const entry = doc.createElement('span')
            entry.dataset.color = name
            Object.assign(entry.style, { left: `${box.x + view.scrollX}px`, top: `${box.y + view.scrollY}px`, width: `${box.width}px`, height: `${box.height}px` })
            overlay.append(entry)
          }
        }
      }
      doc.body.append(overlay)
      overlays.push(overlay)
    }
  }
  return () => {
    for (const doc of docs) for (const name of highlightNames) doc.defaultView?.CSS?.highlights?.delete(`alexandria-${name}`)
    overlays.forEach((overlay) => overlay.remove())
  }
}

export function annotationPages(scope, context) {
  if (context.format === 'pdf') return Array.from(scope.querySelectorAll('.reader-pdf-sheet'), (element) => ({
    element, location: { format: 'pdf', index: Number(element.dataset.page) - 1, start: 0 },
  }))
  if (context.format === 'epub') {
    const frame = scope.querySelector('.publisher-page-stage iframe')
    if (!frame) return []
    return Array.from(scope.querySelectorAll('.publisher-annotation-plane'), (element) => ({
      element, location: { format: 'epub', index: Number(frame.dataset.chapter),
        section: Number(frame.dataset.section), start: Number(element.dataset.pageStart) },
      end: Number(element.dataset.pageEnd) || Infinity,
    }))
  }
  return Array.from(scope.querySelectorAll('.paged-spread .paged-sheet, .reading-text'), (element) => ({
    element, location: { format: 'text', index: context.index, start: Number(element.dataset.pageStart || 0) },
    end: Number(element.dataset.pageEnd) || Infinity,
  }))
}
