import { useEffect, useRef, useState } from 'react'
import PagedText from './PagedText'
import PublisherEpub from './PublisherEpub'
import ReaderSizing from './ReaderSizing'
import { useReaderSizing } from './useReaderSizing'
import { pageAt, paragraphsIn } from './readerLayout'
import ReaderAnnotations from './ReaderAnnotations'
import './paged-reader.css'
import ReadAloud from './ReadAloud'
import BookCover from './BookCover'
import { readerPages } from './readerPages'
import { readStorage, writeStorage } from './storage'

const preferencesKey = 'alexandria-reader-preferences'
const bookmarksKey = 'alexandria-reader-bookmarks'

export default function Reader({ book, profile, position, anchor, preview, onPreview, onPosition, onClose, finished, onFinish }) {
  const heading = useRef(null)
  const content = useRef(null)
  const volume = useRef(null)
  const gesture = useRef(null)
  const pageTurn = useRef(null)
  const epubControls = useRef(null)
  const [turn, setTurn] = useState(null)
  const [openingVisible, setOpeningVisible] = useState(false)
  const [result, setResult] = useState({ pages: [], error: '' })
  const [attempt, setAttempt] = useState(0)
  const [preferences, setPreferences] = useState(() => ({
    theme: 'paper', ruler: false, layout: 'book', font: 'serif', width: 'standard', spacing: 'normal', rate: '1',
    ...readStorage(preferencesKey, {}, profile),
  }))
  const settings = { size: preview ? '16' : '20', leading: preview ? '1.45' : '1.75', ...preferences }
  const [allBookmarks, setBookmarks] = useState(() => readStorage(bookmarksKey, {}, profile))
  const [paragraphIndex, setParagraphIndex] = useState(0)
  const [pageLayout, setPageLayout] = useState(null)
  const [notice, setNotice] = useState('')
  const pages = book.pages || result.pages
  const error = book.pages ? '' : result.error
  const current = Math.max(0, Math.min(position, pages.length - 1))

  const paragraphs = pages[current]?.split('\n\n') || []
  const bookmarks = allBookmarks[book.id] || []
  const publisher = preview && book.file && settings.publisher !== false && !settings.ruler
  const paged = preview && !settings.ruler && !publisher
  const offset = anchor?.section === current ? anchor.offset : 0
  const text = pages[current] ?? ''
  const starts = pageLayout?.text === text ? pageLayout.starts : [0]
  const activePage = pageAt(starts, offset)
  const spread = paged && pageLayout?.text === text && pageLayout.spread
  const firstPage = spread && activePage > 0 && activePage % 2 === 0 ? activePage - 1 : activePage
  const visiblePages = spread && firstPage > 0 ? 2 : 1
  const lastPage = paged && pageLayout?.text === text && firstPage + visiblePages >= starts.length
  const sizing = useReaderSizing(settings, setSetting)

  useEffect(() => {
    heading.current.focus()
  }, [])

  useEffect(() => {
    if (book.pages) return
    const controller = new AbortController()
    async function load() {
      try {
        const response = await fetch(`${import.meta.env.BASE_URL}books/${book.id}.txt`, { signal: controller.signal })
        if (!response.ok) throw new Error()
        const text = await response.text()
        if (!text.includes('*** START OF') || !text.includes('*** END OF')) throw new Error()
        const pages = readerPages(text)
        if (!pages.length) throw new Error()
        setResult({ pages, error: '' })
      } catch {
        if (!controller.signal.aborted) setResult({ pages: [], error: 'The book could not be opened. Please try again.' })
      }
    }
    load()
    return () => controller.abort()
  }, [book.id, book.pages, attempt])

  const hasPages = pages.length > 0
  useEffect(() => {
    if (!hasPages || !volume.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setOpeningVisible(true)
        observer.disconnect()
      }
    }, { threshold: 0.12 })
    observer.observe(volume.current)
    return () => observer.disconnect()
  }, [hasPages])

  function move(index, nextOffset = 0) {
    if (index < 0 || index >= pages.length || (index === current && nextOffset === offset && !anchor?.epubOffset)) return
    setTurn(index > current ? 'forward' : 'back')
    setParagraphIndex(0)
    onPosition(index, paged ? nextOffset : undefined)
    content.current?.focus({ preventScroll: true })
    volume.current.scrollIntoView({ block: 'start', behavior: 'instant' })
  }

  function getTurn(direction) {
    if (pageLayout?.text !== text) return null
    const next = direction > 0 ? firstPage + visiblePages : firstPage - (spread && firstPage > 1 ? 2 : 1)
    if (next >= 0 && next < starts.length) return { index: current, offset: starts[next], text }
    const index = current + direction
    if (index < 0 || index >= pages.length) return null
    return { index, offset: direction < 0 ? Math.max(0, pages[index].length - 1) : 0, text: pages[index] }
  }

  function commitTurn(direction) {
    const target = getTurn(direction)
    if (target) move(target.index, target.offset)
  }

  function turnPage(direction) {
    if (!paged) { move(current + direction); return }
    if (!pageTurn.current?.turn(direction)) commitTurn(direction)
  }

  function readerKeys(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault()
      const forward = event.key === (book.direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight')
      turnPage(forward ? 1 : -1)
    } else if (settings.ruler && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault()
      moveRuler(paragraphIndex + (event.key === 'ArrowDown' ? 1 : -1))
    }
  }

  function startSwipe(event) {
    if (event.pointerType === 'touch' && event.isPrimary) {
      gesture.current = { x: event.clientX, y: event.clientY }
    }
  }

  function endSwipe(event) {
    const start = gesture.current
    gesture.current = null
    if (!start || window.getSelection()?.toString()) return
    const x = event.clientX - start.x
    const y = event.clientY - start.y
    if (Math.abs(x) >= 55 && Math.abs(x) > Math.abs(y) * 2) turnPage((x < 0 ? 1 : -1) * (book.direction === 'rtl' ? -1 : 1))
  }

  function setSetting(name, value) {
    const next = { ...preferences, [name]: value }
    setPreferences(next)
    if (!writeStorage(preferencesKey, next, profile)) setNotice('Reading settings are available for this visit.')
  }

  function updateSetting(event) {
    setSetting(event.target.name, event.target.type === 'checkbox' ? event.target.checked : event.target.value)
  }

  function moveRuler(index) {
    if (index < 0 || index >= paragraphs.length) return
    setParagraphIndex(index)
    content.current.children[index]?.scrollIntoView({ block: 'nearest' })
  }

  function toggleBookmark() {
    const next = { ...allBookmarks, [book.id]: bookmarks.includes(current)
      ? bookmarks.filter((position) => position !== current)
      : [...bookmarks, current].sort((a, b) => a - b) }
    setBookmarks(next)
    if (!writeStorage(bookmarksKey, next, profile)) setNotice('Bookmarks are available for this visit.')
  }

  function jumpToAnnotation(location) {
    if (location.format === 'epub') {
      onPosition(book.chapters[location.index]?.position ?? location.section ?? 0, 0,
        { epubChapter: location.index, epubOffset: location.start })
      volume.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
    } else {
      move(location.index, location.start)
      if (paged) volume.current?.scrollIntoView({ block: 'start', behavior: 'instant' })
      if (!paged) requestAnimationFrame(() => {
        const blocks = content.current?.querySelectorAll('[data-annotation-start]')
        const block = blocks && Array.from(blocks).findLast((item) => Number(item.dataset.annotationStart) <= location.start)
        block?.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
    }
  }

  return (
    <main id="main" tabIndex={-1} className="reader" data-theme={settings.theme} data-paper={settings.paper || 'cream'} data-width={settings.width} data-layout={settings.layout} data-large-type={Number(settings.size) >= 30}>
      <div className="reader-inner">
        <button className="text-button" onClick={onClose}>← Back to library</button>
        <header className="reader-heading">
          <h1 ref={heading} tabIndex={-1}>{book.title}</h1>
          <p>{book.author}{book.language && <> · {book.language}</>}</p>
        </header>
        <details className="reader-settings">
          <summary>Reading settings</summary>
        <div className="reader-controls">
          <label><input type="checkbox" checked={preview} onChange={(event) => onPreview(event.target.checked)} /> New reader (preview)</label>
          {preview && book.file && <label><input type="checkbox" name="publisher" checked={settings.publisher !== false}
            onChange={updateSetting} /> Publisher layout</label>}
          <label>Layout <select name="layout" value={settings.layout} onChange={updateSetting}>
            <option value="book">Open book</option><option value="single">Single page</option>
          </select></label>
          <label>Text size <select name="size" value={settings.size} onChange={updateSetting}>
            <option value="16">Print</option><option value="17">Small</option><option value="20">Medium</option><option value="24">Large</option><option value="30">Extra large</option><option value="40">Largest</option>
          </select></label>
          <label>Line spacing <select name="leading" value={settings.leading} onChange={updateSetting}>
            <option value="1.45">Print</option><option value="1.5">Compact</option><option value="1.75">Standard</option><option value="2.1">Wide</option>
          </select></label>
          <label>Theme <select name="theme" value={settings.theme} onChange={updateSetting}>
            <option value="paper">Paper</option><option value="sepia">Sepia</option><option value="dark">Dark</option><option value="contrast">High contrast</option>
          </select></label>
          <label>Typeface <select name="font" value={settings.font} onChange={updateSetting}>
            <option value="serif">Book serif</option><option value="legible">Atkinson Hyperlegible</option><option value="sans">Sans serif</option>
          </select></label>
          <label>Text width <select name="width" value={settings.width} onChange={updateSetting}>
            <option value="narrow">Narrow</option><option value="standard">Standard</option><option value="wide">Wide</option>
          </select></label>
          <label>Letter spacing <select name="spacing" value={settings.spacing} onChange={updateSetting}>
            <option value="normal">Standard</option><option value="wide">Wide</option><option value="wider">Extra wide</option>
          </select></label>
          <label><input type="checkbox" name="ruler" checked={settings.ruler} onChange={updateSetting} /> Reading guide</label>
        </div>
          {preview && <><ReaderSizing sizing={sizing} />
            <div className="reader-sizing">
              <label>Page turns <select name="turnStyle" value={settings.turnStyle || 'curl'} onChange={updateSetting}>
                <option value="curl">3D curl</option><option value="simple">Simple turn</option>
              </select></label>
              <label>Paper <select name="paper" value={settings.paper || 'cream'} onChange={updateSetting}>
                <option value="white">White</option><option value="cream">Cream</option><option value="aged">Aged</option>
              </select></label>
              <label><input name="turnSound" type="checkbox" checked={Boolean(settings.turnSound)} onChange={updateSetting} /> Page sound</label>
              <label><input name="turnHaptics" type="checkbox" checked={Boolean(settings.turnHaptics)} onChange={updateSetting} /> Haptic feedback</label>
            </div>
          </>}
        </details>
        {preview && settings.ruler && <p>The reading guide uses the scrollable text view.</p>}
        {notice && <p role="status">{notice}</p>}
        {error && <p role="alert">{error} <button onClick={() => { setResult({ pages: [], error: '' }); setAttempt(attempt + 1) }}>Retry</button></p>}
        {!error && !pages.length && <p role="status">Opening book…</p>}
        {pages.length > 0 && <>
          <div className="reader-location">
            <p className="reader-position" role="status">Section {current + 1} of {pages.length}{paged && pageLayout?.text === text && ` · Page ${firstPage + 1}${visiblePages > 1 && firstPage + 1 < starts.length ? `–${firstPage + 2}` : ''} of ${starts.length} in section`}</p>
            <form className="reader-jump" onSubmit={(event) => {
              event.preventDefault()
              move(Number(new FormData(event.currentTarget).get('section')) - 1)
              event.currentTarget.reset()
            }}>
              <label htmlFor="section-number">Jump to section</label>
              <input id="section-number" name="section" type="number" min="1" max={pages.length} required />
              <button>Go</button>
            </form>
          </div>
          {book.chapters?.length > 1 && <label className="chapter-select">Chapter <select value={book.chapters.findLastIndex((chapter) => chapter.position <= current)}
            onChange={(event) => move(book.chapters[Number(event.target.value)].position)}>
            {book.chapters.map((chapter, index) => <option key={chapter.position} value={index}>{chapter.title}</option>)}
          </select></label>}
          <div className="reader-tools">
            <label>Read-aloud speed <select name="rate" value={settings.rate} onChange={updateSetting}>
              <option value="0.7">0.7×</option><option value="0.85">0.85×</option><option value="1">1×</option>
              <option value="1.2">1.2×</option><option value="1.5">1.5×</option>
            </select></label>
            <ReadAloud key={`${current}:${firstPage}:${settings.rate}`} text={paged ? text.slice(starts[firstPage], starts[firstPage + visiblePages]) : text} language={book.lang || 'en'} rate={Number(settings.rate)} />
            <button className="text-button" onClick={toggleBookmark} aria-pressed={bookmarks.includes(current)}>
              {bookmarks.includes(current) ? 'Bookmarked ✓' : 'Bookmark section'}
            </button>
            {bookmarks.length > 0 && <label>Bookmarks <select value="" onChange={(event) => {
              if (event.target.value !== '') move(Number(event.target.value))
            }}>
              <option value="">Jump to a bookmark</option>
              {bookmarks.filter((position) => position < pages.length).map((position) => <option key={position} value={position}>Section {position + 1}</option>)}
            </select></label>}
          </div>
          {preview && <ReaderAnnotations key={publisher ? 'epub' : 'text'} book={book} profile={profile} scope={volume}
            format={publisher ? 'epub' : 'text'} index={current} text={text} offset={offset}
            canContinue={publisher || current < pages.length - 1 || (paged && !lastPage)}
            onNext={() => {
              if (publisher) return epubControls.current?.next() ?? false
              turnPage(1)
              return true
            }} onJump={jumpToAnnotation} />}
          {settings.ruler && <div className="ruler-controls" aria-label="Reading guide">
            <button onClick={() => moveRuler(paragraphIndex - 1)} disabled={paragraphIndex === 0}>Previous paragraph</button>
            <span role="status">Paragraph {paragraphIndex + 1} of {paragraphs.length}</span>
            <button onClick={() => moveRuler(paragraphIndex + 1)} disabled={paragraphIndex >= paragraphs.length - 1}>Next paragraph</button>
          </div>}
          <p id="reader-keys" className="reader-keys">With the book text focused, use Left and Right for {paged || publisher ? 'pages' : 'sections'}{settings.ruler ? ' and Up and Down for paragraphs' : ''}.</p>
          <div className="reader-volume" ref={volume} onPointerDown={startSwipe} onPointerUp={endSwipe}
            onPointerCancel={() => { gesture.current = null }}>
          {publisher ? <PublisherEpub key={book.id} controllerRef={epubControls} book={book} section={current} anchor={anchor} size={sizing}
            settings={settings} onPosition={onPosition} onFinish={onFinish} finished={finished} onFallback={() => setSetting('publisher', false)} /> :
            paged ? <PagedText text={text} offset={offset} sizing={sizing} settings={settings}
            language={book.lang || 'en'} direction={book.direction} title={book.title} artwork={book.artwork} progress={(current + offset / Math.max(1, text.length)) / pages.length}
            contentRef={content} onKeyDown={readerKeys} onLayout={setPageLayout}
            getTurn={getTurn} commitTurn={commitTurn} turnRef={pageTurn} showCover={current === 0 && offset === 0} /> :
          <article data-ruler={settings.ruler} lang={book.lang || 'en'} className="reading-text" aria-label="Book text" aria-describedby="reader-keys" tabIndex={0} ref={content}
            data-font={settings.font} data-spacing={settings.spacing}
            onKeyDown={readerKeys}
            style={{ fontSize: `${settings.size}px`, lineHeight: settings.leading }}>
            {preview ? paragraphsIn(text).map((part, index) => <p key={part.offset} data-annotation-start={part.offset}
              data-guided={settings.ruler && index === paragraphIndex}>{part.text}</p>) :
              paragraphs.map((part, index) => <p key={index} data-guided={settings.ruler && index === paragraphIndex}>{part}</p>)}
          </article>}
          {!paged && !publisher && (turn ? <div key={`${current}:${offset}`} className="page-turn" data-direction={turn} aria-hidden="true" /> :
            <div className="reader-opening" data-visible={openingVisible} aria-hidden="true"><BookCover book={book} eager /></div>)}
          </div>
          {paged && <label className="reader-riffle">Riffle through the page stack
            <input type="range" min="1" max={pages.length} value={current + 1} onChange={(event) => move(Number(event.target.value) - 1)} />
          </label>}
          {!publisher && <nav className="reader-pagination" aria-label="Reading position">
            <button disabled={current === 0 && (!paged || firstPage === 0)} onClick={() => turnPage(-1)}>← Previous {paged ? 'page' : 'section'}</button>
            {current < pages.length - 1 || (paged && !lastPage) ? <button onClick={() => turnPage(1)}>Next {paged ? 'page' : 'section'} →</button> :
              <button disabled={finished} onClick={onFinish}>{finished ? 'Finished' : 'Mark as finished'}</button>}
          </nav>}
        </>}
        {book.file ? <p className="source-link">Personal EPUB stored in this browser</p> :
          <a className="source-link" href={`https://www.gutenberg.org/ebooks/${book.id}`}>Project Gutenberg edition</a>}
      </div>
    </main>
  )
}
