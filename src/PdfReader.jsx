import { useEffect, useRef, useState } from 'react'
import * as pdf from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import ReaderSizing from './ReaderSizing'
import ReaderAnnotations from './ReaderAnnotations'
import { useReaderSizing } from './useReaderSizing'
import { readStorage, writeStorage } from './storage'
import { pageSize } from './readerLayout'
import { usePageTurn } from './usePageTurn'
import './paged-reader.css'

pdf.GlobalWorkerOptions.workerSrc = pdfWorker

function PdfPage({ document, number, available, sizing, spread, grips, progress }) {
  const canvas = useRef(null)
  const layer = useRef(null)
  const [message, setMessage] = useState('')
  const { mode, zoom, calibration } = sizing

  useEffect(() => {
    let active = true
    let task
    let selection
    const surface = canvas.current
    const container = layer.current
    async function render() {
      try {
        const page = await document.getPage(number)
        if (!active) return
        const original = page.getViewport({ scale: 1 })
        const { width } = pageSize({
          trim: { width: original.width * 25.4 / 72, height: original.height * 25.4 / 72 },
          mode, zoom, calibration, available, heightLimit: Math.max(300, window.innerHeight - 150), spread,
        })
        const viewport = page.getViewport({ scale: width / original.width })
        const density = Math.min(devicePixelRatio || 1, Math.sqrt(24_000_000 / (viewport.width * viewport.height)))
        surface.width = Math.ceil(viewport.width * density)
        surface.height = Math.ceil(viewport.height * density)
        surface.style.width = `${viewport.width}px`
        surface.style.height = `${viewport.height}px`
        container.style.setProperty('--total-scale-factor', viewport.scale)
        task = page.render({ canvas: surface, viewport, transform: [density, 0, 0, density, 0, 0], annotationMode: 0 })
        const content = await page.getTextContent()
        await task.promise
        if (!active) return
        surface.dataset.rendered = 'true'
        selection = new pdf.TextLayer({ textContentSource: content, container, viewport })
        await selection.render()
        if (active) setMessage(content.items.some((item) => 'str' in item && item.str.trim())
          ? '' : 'There is no selectable text on this page. OCR is needed for text selection and search.')
      } catch {
        if (active) setMessage('This PDF page could not be rendered.')
      }
    }
    void render()
    return () => {
      active = false
      delete surface.dataset.rendered
      task?.cancel()
      selection?.cancel()
      container.replaceChildren()
    }
  }, [document, number, available, mode, zoom, calibration, spread])

  return <div className="reader-pdf-item">
    <div className="reader-pdf-sheet reader-leaf-stack" data-page={number} style={{
      '--leaves-read': `${Math.round(progress * 9)}px`, '--leaves-left': `${Math.round((1 - progress) * 9)}px`,
    }} aria-label={`PDF page ${number}`} role="group">
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={layer} className="reader-pdf-text" />
      {grips}
    </div>
    {message && <p role="status">{message}</p>}
  </div>
}

export default function PdfReader({ book, profile, position, onPosition, onClose, finished, onFinish }) {
  const [opened, setOpened] = useState(null)
  const [error, setError] = useState('')
  const [available, setAvailable] = useState(1)
  const [preferences, setPreferences] = useState(() => readStorage('alexandria-pdf-preferences', {}, profile))
  const stage = useRef(null)
  const heading = useRef(null)
  const prepared = useRef(new Map())
  const sizing = useReaderSizing(preferences, (name, value) => {
    const next = { ...preferences, [name]: value }
    setPreferences(next)
    writeStorage('alexandria-pdf-preferences', next, profile)
  })

  useEffect(() => {
    heading.current.focus()
    const element = stage.current
    const observer = new ResizeObserver(() => setAvailable(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let active = true
    let task
    book.file.arrayBuffer().then(async (data) => {
      if (!active) return
      task = pdf.getDocument({ data, isEvalSupported: false, enableXfa: false })
      const document = await task.promise
      const labels = await document.getPageLabels()
      if (active) setOpened({ document, labels })
    }).catch(() => { if (active) setError('This PDF could not be opened. Check whether it is damaged or password protected.') })
    return () => { active = false; void task?.destroy().catch(() => {}) }
  }, [book.file])

  const total = opened?.document.numPages ?? 0
  const current = Math.max(1, Math.min(total, position + 1))
  const spread = preferences.layout !== 'single' && available >= 650 && innerWidth > innerHeight
  const first = spread && current > 1 && current % 2 === 1 ? current - 1 : current
  const numbers = spread && first > 1 && first < total ? [first, first + 1] : [first]
  function go(page) {
    if (Number.isInteger(page) && page >= 1 && page <= total) onPosition(page - 1)
  }
  const previous = first - (spread && first > 2 ? 2 : 1)
  const next = numbers.at(-1) + 1

  useEffect(() => {
    prepared.current.clear()
    if (!opened || available <= 1 || preferences.turnStyle === 'simple' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let live = true
    const renders = []
    const targets = new Set([previous, next])
    if (spread && previous > 1) targets.add(previous + 1)
    if (spread && next > 1) targets.add(next + 1)
    for (const number of targets) {
      if (number < 1 || number > total) continue
      opened.document.getPage(number).then(async (page) => {
        if (!live) return
        const original = page.getViewport({ scale: 1 })
        const targetSpread = number > 1 && (number % 2 === 0 ? number < total : number <= total) && spread
        const { width } = pageSize({ trim: { width: original.width * 25.4 / 72, height: original.height * 25.4 / 72 },
          mode: sizing.mode, zoom: sizing.zoom, calibration: sizing.calibration,
          available, heightLimit: Math.max(300, window.innerHeight - 150), spread: targetSpread })
        const viewport = page.getViewport({ scale: width / original.width })
        const image = document.createElement('canvas')
        image.width = Math.ceil(viewport.width)
        image.height = Math.ceil(viewport.height)
        const task = page.render({ canvas: image, viewport, annotationMode: 0 })
        renders.push(task)
        await task.promise
        if (live) prepared.current.set(number, image)
      }).catch(() => {})
    }
    return () => { live = false; renders.forEach((task) => task.cancel()) }
  }, [opened, available, previous, next, sizing.mode, sizing.zoom, sizing.calibration, spread, total, preferences.turnStyle])

  function makeLeaf(direction) {
    const target = direction > 0 ? next : previous
    const last = Math.min(total, target + (spread && target > 1 ? 1 : 0))
    const frontSheet = stage.current?.querySelector(`[data-page="${direction > 0 ? numbers.at(-1) : numbers[0]}"]`)
    const front = frontSheet?.querySelector('canvas[data-rendered]')
    const back = prepared.current.get(direction > 0 ? target : last)
    const beneath = prepared.current.get(direction > 0 ? last : target) ?? back
    if (!front || !back) return null
    return { front, back, beneath, side: direction, rect: front.getBoundingClientRect() }
  }

  const curl = usePageTurn({
    enabled: preferences.turnStyle !== 'simple',
    prepare: makeLeaf,
    commit: (direction) => go(direction > 0 ? next : previous),
    effects: { sound: preferences.turnSound, haptics: preferences.turnHaptics },
  })
  function turnPage(direction) {
    if (!curl.turn(direction)) go(direction > 0 ? next : previous)
  }

  return <main id="main" className="reader" data-layout="book" data-width="wide">
    <div className="reader-inner">
      <button className="text-button" onClick={onClose}>← Back to library</button>
      <header className="reader-heading"><h1 tabIndex={-1} ref={heading}>{book.title}</h1></header>
      <details className="reader-settings">
        <summary>Reading settings</summary>
        <div className="reader-sizing"><label>Layout <select value={preferences.layout ?? 'spread'} onChange={(event) => sizing.update('layout', event.target.value)}>
          <option value="single">Single page</option><option value="spread">Two-page spread on wide screens</option>
        </select></label>
          <label>Page turns <select value={preferences.turnStyle || 'curl'} onChange={(event) => sizing.update('turnStyle', event.target.value)}>
            <option value="curl">3D curl</option><option value="simple">Simple turn</option>
          </select></label>
          <label><input type="checkbox" checked={Boolean(preferences.turnSound)} onChange={(event) => sizing.update('turnSound', event.target.checked)} /> Page sound</label>
          <label><input type="checkbox" checked={Boolean(preferences.turnHaptics)} onChange={(event) => sizing.update('turnHaptics', event.target.checked)} /> Haptic feedback</label>
        </div>
        <ReaderSizing sizing={sizing} fixed />
      </details>
      {error && <p role="alert">{error}</p>}
      {!opened && !error && <p role="status">Opening PDF…</p>}
      {opened && <div className="reader-location"><p role="status">
        Page {opened.labels?.[current - 1] ?? current} {opened.labels?.[current - 1] && opened.labels[current - 1] !== String(current) && `(${current}) `}of {total}
      </p><form className="reader-jump" onSubmit={(event) => { event.preventDefault(); go(Number(new FormData(event.currentTarget).get('page'))) }}>
        <label htmlFor="pdf-page">Go to page</label><input id="pdf-page" name="page" type="number" min="1" max={total} required /><button>Go</button>
      </form></div>}
      {opened && <ReaderAnnotations book={book} profile={profile} scope={stage} format="pdf" index={current - 1}
        canContinue={next <= total} onNext={() => turnPage(1)}
        onJump={(location) => { go(location.index + 1); stage.current?.scrollIntoView({ block: 'start', behavior: 'instant' }) }} />}
      <div className="reader-pdf-stage" ref={stage} tabIndex={0} aria-label="PDF pages" onKeyDown={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          turnPage(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}>
        {opened && available > 1 && numbers.map((number) => <PdfPage key={number} document={opened.document} number={number}
          available={available} sizing={sizing} spread={numbers.length === 2} progress={current / total} grips={<>
            {curl.ready && number === numbers[0] && previous > 0 && <span aria-hidden="true" className="reader-curl-grip reader-curl-prev" {...curl.handle(-1)} />}
            {curl.ready && number === numbers.at(-1) && next <= total && <span aria-hidden="true" className="reader-curl-grip reader-curl-next" {...curl.handle(1)} />}
          </>} />)}
      </div>
      {opened && <label className="reader-riffle">Riffle through the page stack
        <input type="range" min="1" max={total} value={current} onChange={(event) => go(Number(event.target.value))} />
      </label>}
      {opened && <nav className="reader-pagination" aria-label="PDF navigation">
        <button disabled={first === 1} onClick={() => turnPage(-1)}>← Previous page</button>
        {next <= total ? <button onClick={() => turnPage(1)}>Next page →</button> :
          <button disabled={finished} onClick={onFinish}>{finished ? 'Finished' : 'Mark as finished'}</button>}
      </nav>}
    </div>
  </main>
}
