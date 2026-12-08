import { useEffect, useImperativeHandle, useRef, useState } from 'react'
import { pageAt, pageSize } from './readerLayout'
import { importEpub } from './epub'
import { usePageTurn } from './usePageTurn'
import { paintPage } from './pageCurlTexture'

function textRuns(flow) {
  const nodes = []
  const walker = flow.ownerDocument.createTreeWalker(flow, NodeFilter.SHOW_TEXT)
  let offset = 0
  let node
  while ((node = walker.nextNode())) {
    if (node.data.trim()) {
      nodes.push({ node, offset })
      offset += node.length
    }
  }
  return nodes
}

function columnAnchors(flow, width, margin, direction) {
  const doc = flow.ownerDocument
  const count = Math.max(1, Math.round((flow.scrollWidth + margin * 2) / width))
  const starts = Array(count).fill(null)
  starts[0] = 0
  const range = doc.createRange()
  function column(node, offset) {
    range.setStart(node, offset)
    range.setEnd(node, offset + 1)
    const rect = range.getBoundingClientRect()
    const x = direction === 'rtl' ? doc.documentElement.clientWidth - rect.right : rect.left
    return Math.min(count - 1, Math.max(0, Math.floor((x + margin / 2) / width)))
  }
  for (const { node, offset } of textRuns(flow)) {
    const meaningful = node.data.search(/\S/)
    const first = column(node, meaningful)
    const last = column(node, node.data.trimEnd().length - 1)
    if (starts[first] === null) starts[first] = offset + meaningful
    for (let next = first + 1; next <= last; next++) {
      if (starts[next] !== null) continue
      let low = meaningful
      let high = node.length - 1
      while (low < high) {
        const middle = Math.floor((low + high) / 2)
        if (column(node, middle) < next) low = middle + 1
        else high = middle
      }
      starts[next] = offset + low
    }
  }
  return starts.map((start, index) => start ?? starts.slice(0, index).findLast((value) => value !== null) ?? 0)
}

export default function PublisherEpub({ book, section, anchor, size, settings, onPosition, onFinish, finished, onFallback, controllerRef }) {
  const [source, setSource] = useState(null)
  const [error, setError] = useState('')
  const [markup, setMarkup] = useState(null)
  const [measured, setMeasured] = useState(null)
  const [available, setAvailable] = useState(0)
  const frame = useRef(null)
  const adjacent = useRef(new Map())
  const [queuedChapters, setQueuedChapters] = useState([])
  const stage = useRef(null)
  const authored = source?.metadata ?? book.chapters
  const index = Math.max(0, authored.findLastIndex((chapter) => chapter.position <= section))
  const chapter = authored[index]
  const nextChapter = authored[index + 1]
  const { trim, mode, zoom, calibration } = size

  useEffect(() => {
    let disposed = false
    let opened
    const observer = new ResizeObserver(() => setAvailable(stage.current?.clientWidth ?? 0))
    observer.observe(stage.current)
    async function load() {
      try {
        const [{ openPublisherEpub }, metadata] = await Promise.all([
          import('./epubPublisher'), book.chapters.every((item) => item.href) ? book.chapters : importEpub(book.file).then((result) => result.chapters),
        ])
        if (disposed) return
        opened = await openPublisherEpub(book.file)
        if (disposed) { opened.dispose(); return }
        setSource({ book: opened, metadata })
      } catch { if (!disposed) setError('Publisher layout could not open this EPUB.') }
    }
    void load()
    return () => { disposed = true; observer.disconnect(); opened?.dispose() }
  }, [book.chapters, book.file])

  useEffect(() => {
    if (!source) return
    const match = source.book.chapters.findIndex(({ href }) => href === chapter?.href)
    Promise.resolve().then(() => {
      try { setMarkup({ ...source.book.chapter(match < 0 ? index : match), index }) }
      catch { setError('Publisher layout could not open this chapter.') }
    })
  }, [source, chapter, index])

  const spread = settings.layout === 'book' && available >= 670 && innerWidth > innerHeight
  const dimensions = pageSize({ trim, mode, zoom, calibration, available,
    heightLimit: Math.max(340, innerHeight - 190), spread })
  const pageWidth = dimensions.width
  const pageHeight = dimensions.height
  const isMeasured = markup?.index === index && measured?.index === index && measured.width === pageWidth && measured.height === pageHeight
  const offsets = isMeasured ? measured.starts : [0]
  const stored = anchor?.epubChapter === index ? anchor.epubOffset : null
  const page = stored === null && section !== chapter?.position && isMeasured
    ? Math.max(0, Math.min(offsets.length - 1, Math.floor((section - chapter.position) * offsets.length / ((nextChapter?.position ?? book.pages.length) - chapter.position))))
    : pageAt(offsets, stored ?? 0)
  const first = spread ? page - page % 2 : page
  const increment = spread ? 2 : 1

  function configureFrame(doc, markup) {
    const flow = doc?.getElementById('alexandria-publisher-body')
    if (!flow) return null
    const margin = Math.min(34, Math.max(9, Math.floor(pageWidth * 0.074)))
    doc.documentElement.dir = markup.direction
    doc.documentElement.lang = markup.language
    Object.assign(doc.documentElement.style, { overflow: 'hidden', colorScheme: settings.theme === 'dark' ? 'dark' : 'light' })
    Object.assign(doc.body.style, {
      margin: 0, overflow: 'hidden',
      background: settings.theme === 'dark' || settings.theme === 'contrast' ? '#202521' : settings.theme === 'sepia' ? '#eee0c0' : '#fffaf0',
      color: settings.theme === 'dark' || settings.theme === 'contrast' ? '#fff0d8' : '#231e16',
    })
    Object.assign(flow.style, {
      position: 'absolute', insetBlockStart: `${margin}px`, insetInlineStart: `${margin}px`,
      width: `${Math.max(1, pageWidth - 2 * margin)}px`, height: `${Math.max(1, pageHeight - 2 * margin)}px`,
      columnWidth: `${Math.max(1, pageWidth - 2 * margin)}px`, columnGap: `${2 * margin}px`, columnFill: 'auto',
    })
    doc.defaultView.scrollTo(0, 0)
    return { flow, margin }
  }

  function measure() {
    if (markup?.index !== index) return
    const configured = configureFrame(frame.current?.contentDocument, markup)
    if (!configured) return
    const starts = columnAnchors(configured.flow, pageWidth, configured.margin, markup.direction)
    setMeasured({ index, width: pageWidth, height: pageHeight, starts })
  }

  async function captureAdjacent(iframe, entry) {
    const doc = iframe.contentDocument
    await doc?.fonts.ready
    await Promise.allSettled(Array.from(doc?.images ?? []).map((image) => image.decode()))
    if (!iframe.isConnected || doc !== iframe.contentDocument) return
    const configured = configureFrame(doc, entry)
    if (!configured) return
    const starts = columnAnchors(configured.flow, pageWidth, configured.margin, entry.direction)
    const edge = entry.relative < 0 ? starts.length - 1 : 0
    const spreadStart = spread ? edge - edge % 2 : edge
    const near = captureColumn(doc, entry.direction, spreadStart, 0)
    const far = spread && spreadStart + 1 < starts.length ? captureColumn(doc, entry.direction, spreadStart + 1, 0) : near
    adjacent.current.set(entry.relative, { near, far, index, pageWidth, pageHeight })
  }

  useEffect(() => {
    adjacent.current.clear()
    let live = true
    if (!source || !isMeasured || settings.turnStyle === 'simple' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = setTimeout(() => {
      if (!live) return
      const entries = []
      for (const relative of [-1, 1]) {
        const neighbor = authored[index + relative]
        if (!neighbor) continue
        const match = source.book.chapters.findIndex(({ href }) => href === neighbor.href)
        if (match < 0) continue
        try { entries.push({ ...source.book.chapter(match), relative, origin: index }) } catch { /* Reading is still available without preloading. */ }
      }
      setQueuedChapters(entries)
    }, 100)
    return () => { live = false; clearTimeout(id) }
  }, [source, isMeasured, authored, index, pageWidth, pageHeight, spread, settings.turnStyle, settings.theme])

  useEffect(() => {
    if (!measured || !isMeasured || !frame.current?.contentWindow) return
    frame.current.contentWindow.scrollTo(markup?.direction === 'rtl' ? -first * pageWidth : first * pageWidth, 0)
  }, [measured, isMeasured, first, pageWidth, markup])

  function go(target) {
    if (target >= 0 && target < offsets.length) {
      const position = chapter.position + Math.floor(target / offsets.length * ((nextChapter?.position ?? book.pages.length) - chapter.position))
      onPosition(position, 0, { epubChapter: index, epubOffset: offsets[target] })
    } else if (target < 0 && index > 0) {
      onPosition(authored[index - 1].position, 0, { epubChapter: index - 1, epubOffset: Number.MAX_SAFE_INTEGER })
    } else if (target >= offsets.length && nextChapter) {
      onPosition(nextChapter.position, 0, { epubChapter: index + 1, epubOffset: 0 })
    }
  }

  function captureColumn(doc, direction, column, from) {
    const flow = doc?.getElementById('alexandria-publisher-body')
    if (!flow) return null
    const left = direction === 'rtl' ? (increment - 1 - (column - from)) * pageWidth : (column - from) * pageWidth
    return paintPage(doc.body, {
      left, right: left + pageWidth, top: 0, bottom: pageHeight, width: pageWidth, height: pageHeight,
    }, flow)
  }

  function makeLeaf(direction) {
    const target = first + direction * increment
    const availableChapter = direction > 0 ? nextChapter : authored[index - 1]
    if (!frame.current || !isMeasured) return null
    const side = direction * (markup.direction === 'rtl' ? -1 : 1)
    const edges = frame.current.getBoundingClientRect()
    const slot = increment === 2 && side > 0 ? 1 : 0
    const left = edges.left + slot * pageWidth
    const rect = { left, top: edges.top, width: pageWidth, height: pageHeight, bottom: edges.top + pageHeight, right: left + pageWidth }
    const doc = frame.current.contentDocument
    const front = captureColumn(doc, markup.direction, direction > 0 ? Math.min(offsets.length - 1, first + increment - 1) : first, first)
    let near
    let far
    if (target < 0 || target >= offsets.length) {
      const cached = adjacent.current.get(direction)
      if (!availableChapter || cached?.index !== index || cached.pageWidth !== pageWidth || cached.pageHeight !== pageHeight) return null
      near = cached.near
      far = cached.far
    } else {
      const last = Math.min(offsets.length - 1, target + increment - 1)
      near = captureColumn(doc, markup.direction, target, first)
      far = last === target ? near : captureColumn(doc, markup.direction, last, first)
    }
    const [back, beneath] = direction > 0 ? [near, far] : [far, near]
    return front && back && beneath ? { rect, side, front, back, beneath } : null
  }

  const curl = usePageTurn({
    enabled: settings.turnStyle !== 'simple',
    prepare: makeLeaf,
    commit: (direction) => go(first + direction * increment),
    effects: { sound: settings.turnSound, haptics: settings.turnHaptics },
  })
  function turnPage(direction) {
    if (!curl.turn(direction)) go(first + direction * increment)
  }
  useImperativeHandle(controllerRef, () => ({
    next() {
      if (!isMeasured || (!nextChapter && first + increment >= offsets.length)) return false
      turnPage(1)
      return true
    },
  }))

  return <div className="publisher-epub" ref={stage} tabIndex={0} onKeyDown={(event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const forward = event.key === (markup?.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
      turnPage(forward ? 1 : -1)
    }
  }}>
    {error ? <p role="alert">{error} <button onClick={onFallback}>Open text layout</button></p> : markup?.index !== index || available <= 1 ? <p role="status">Opening publisher layout…</p> :
      <div className="publisher-page-stage reader-leaf-stack" dir={markup.direction} style={{
        width: pageWidth * increment, '--leaves-read': `${Math.round(section / book.pages.length * 9)}px`,
        '--leaves-left': `${Math.round((1 - section / book.pages.length) * 9)}px`,
      }}>
      <iframe title={chapter?.title || book.title} data-chapter={index} data-section={chapter?.position ?? section}
        data-cfi={markup.cfi} data-first-offset={offsets[first] ?? 0} data-last-offset={offsets[first + increment] ?? ''} sandbox="allow-same-origin" ref={frame}
        width={pageWidth * increment} height={pageHeight} srcDoc={markup.text} key={`${index}:${pageWidth}:${pageHeight}:${spread}:${settings.theme}`}
        onLoad={async () => {
          const doc = frame.current?.contentDocument
          await doc?.fonts.ready
          if (doc === frame.current?.contentDocument) {
            await Promise.allSettled(Array.from(doc?.images ?? []).map((image) => image.decode()))
            if (doc === frame.current?.contentDocument) measure()
          }
        }} />
        {isMeasured && offsets.slice(first, first + increment).map((start, slot) => <div key={first + slot}
          className="publisher-annotation-plane" data-page-start={start} data-page-end={offsets[first + slot + 1] ?? ''}
          style={{ insetInlineStart: slot * pageWidth, width: pageWidth, height: pageHeight }} />)}
        {curl.ready && (first > 0 || index > 0) && <span aria-hidden="true" className="reader-curl-grip reader-curl-prev" {...curl.handle(-1)} />}
        {curl.ready && (first + increment < offsets.length || nextChapter) && <span aria-hidden="true" className="reader-curl-grip reader-curl-next" {...curl.handle(1)} />}
      </div>}
    {curl.ready && isMeasured && queuedChapters.filter((entry) => entry.origin === index).map((entry) => <iframe
      key={`${index}:${entry.relative}:${pageWidth}:${pageHeight}:${increment}:${settings.theme}`}
      title="Prepared edition page" className="publisher-preload" aria-hidden="true" tabIndex={-1} sandbox="allow-same-origin"
      width={pageWidth * increment} height={pageHeight} srcDoc={entry.text} onLoad={(event) => void captureAdjacent(event.currentTarget, entry)} />)}
    {!error && isMeasured && <label className="reader-riffle">Riffle through this chapter
      <input type="range" min="1" max={offsets.length} value={first + 1} onChange={(event) => go(Number(event.target.value) - 1)} />
    </label>}
    {!error && isMeasured && <nav className="reader-pagination" aria-label="Publisher page navigation">
      <button disabled={index === 0 && first === 0} onClick={() => turnPage(-1)}>← Previous page</button>
      <span role="status">Chapter {index + 1} · Page {first + 1} of {offsets.length}</span>
      {nextChapter || first + increment < offsets.length ? <button onClick={() => turnPage(1)}>Next page →</button> :
        <button disabled={finished} onClick={onFinish}>{finished ? 'Finished' : 'Mark as finished'}</button>}
    </nav>}
  </div>
}
