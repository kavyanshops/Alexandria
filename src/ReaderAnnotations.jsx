import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import AnnotationInk from './AnnotationInk'
import { annotationColors, markupForNotes, sameLocation } from './annotationAnchors'
import { annotationPages, annotationSurfaces, captureSelection, paintAnnotations } from './annotationDom'
import { useReaderAnnotations } from './useReaderAnnotations'
import { download } from './download'
import './reader-annotations.css'

const filters = ['All', 'Highlights', 'Underlines', 'Notes', 'Bookmarks', 'Drawings']
const kind = { Highlights: 'highlight', Underlines: 'underline', Notes: 'note', Bookmarks: 'bookmark', Drawings: 'drawing' }

function locationLabel(location) {
  const noun = location.format === 'pdf' ? 'Page' : location.format === 'epub' ? 'Chapter' : 'Section'
  return `${noun} ${location.index + 1}`
}

function excerpt(record) {
  return record.ranges?.map((range) => range.quote).join(' … ') || ''
}

export default function ReaderAnnotations({ book, profile, scope, format, index, offset = 0, text = '', canContinue = false, onNext, onJump }) {
  const marks = useReaderAnnotations(book.id, profile)
  const [selection, setSelection] = useState([])
  const [carried, setCarried] = useState([])
  const [pages, setPages] = useState([])
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [ink, setInk] = useState(null)
  const [draft, setDraft] = useState(null)
  const [notice, setNotice] = useState('')
  const [printing, setPrinting] = useState(false)
  const draftField = useRef(null)
  const draftId = useId()
  const liveDocs = useRef([])
  const latest = useRef(marks.items)
  const matching = marks.items.filter((item) =>
    (!kind[filter] || item.type === kind[filter]) && [item.title, item.body, excerpt(item)].some((value) =>
      (value || '').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())))

  useEffect(() => {
    latest.current = marks.items
    document.dispatchEvent(new Event('alexandria-annotation-update'))
  }, [marks.items])

  useEffect(() => {
    const root = scope.current
    if (!root) return
    const context = { format, index, text }
    let surfaces = []
    let painted
    let frame = 0
    let objects = []
    const docs = new Set()
    function inspect(doc) {
      const found = captureSelection(surfaces, doc)
      setSelection((before) => found.length || before.length ? found : before)
    }
    const docListener = (event) => inspect(event.currentTarget)
    function refresh() {
      frame = 0
      painted?.()
      surfaces = annotationSurfaces(root, context)
      const next = annotationPages(root, context)
      if (next.length !== objects.length || next.some((page, i) =>
        page.element !== objects[i].element || !sameLocation(page.location, objects[i].location) || page.end !== objects[i].end)) {
        objects = next
        setPages(next)
      }
      const presentDocs = new Set(surfaces.map(({ root: surface }) => surface.ownerDocument))
      for (const doc of docs) {
        if (presentDocs.has(doc)) continue
        doc.removeEventListener('selectionchange', docListener)
        doc.removeEventListener('pointerup', docListener)
        docs.delete(doc)
      }
      for (const doc of presentDocs) {
        if (docs.has(doc)) continue
        docs.add(doc)
        doc.addEventListener('selectionchange', docListener)
        doc.addEventListener('pointerup', docListener)
      }
      liveDocs.current = [...docs]
      painted = paintAnnotations(surfaces, latest.current)
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(refresh) }
    const observer = new MutationObserver(schedule)
    observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-first-offset', 'data-last-offset', 'data-chapter', 'data-page-start', 'data-page-end'] })
    root.addEventListener('load', schedule, true)
    document.addEventListener('alexandria-annotation-update', schedule)
    window.addEventListener('resize', schedule)
    schedule()
    return () => {
      observer.disconnect()
      root.removeEventListener('load', schedule, true)
      document.removeEventListener('alexandria-annotation-update', schedule)
      window.removeEventListener('resize', schedule)
      for (const doc of docs) {
        doc.removeEventListener('selectionchange', docListener)
        doc.removeEventListener('pointerup', docListener)
      }
      cancelAnimationFrame(frame)
      painted?.()
    }
  }, [scope, format, index, text])

  useEffect(() => { if (draft) draftField.current?.focus() }, [draft])

  useEffect(() => {
    if (!printing) return
    const frame = requestAnimationFrame(() => window.print())
    const reset = () => setPrinting(false)
    window.addEventListener('afterprint', reset, { once: true })
    return () => { cancelAnimationFrame(frame); window.removeEventListener('afterprint', reset) }
  }, [printing])

  function clearSelection() {
    for (const doc of liveDocs.current) doc.getSelection()?.removeAllRanges()
    setSelection([])
  }

  function mark(type, color = 'gold') {
    if (!selection.length) return
    marks.save({ type, color, ranges: [...carried, ...selection] })
    setCarried([])
    clearSelection()
  }

  function editNote(record = null) {
    if (!record && !selection.length) return
    setOpen(true)
    setDraft(record ?? { type: 'note', color: 'gold', ranges: [...carried, ...selection], body: '' })
    setCarried([])
    clearSelection()
  }

  function continueMark() {
    if (onNext() === false) { setNotice('This is the last page of the book.'); return }
    setCarried(selection)
    clearSelection()
  }

  function bookmark(location = pages[0]?.location ?? { format, index, start: offset }) {
    setOpen(true)
    setDraft({ type: 'bookmark', location, title: locationLabel(location) })
  }

  async function quoteAction(share) {
    const value = selection.map(({ quote }) => quote).join(' … ')
    try {
      if (share && navigator.share) await navigator.share({ title: book.title, text: value })
      else {
        await navigator.clipboard.writeText(value)
        setNotice(share ? 'Quote copied for sharing.' : 'Quote copied.')
      }
      clearSelection()
    } catch (error) {
      if (error.name !== 'AbortError') setNotice('The quote could not be shared. You can copy it from the selection.')
    }
  }

  function jump(item) {
    const target = item.location ?? item.ranges?.[0]
    if (target) onJump(target)
  }

  return <div className="reader-annotations">
    <div className="annotation-controls">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>Notes &amp; marks{marks.items.length ? ` (${marks.items.length})` : ''}</button>
      <button type="button" onClick={() => bookmark()}>Add named bookmark</button>
      <button type="button" aria-pressed={ink === 'pen'} onClick={() => { clearSelection(); setInk(ink === 'pen' ? null : 'pen') }}>Pen</button>
      <button type="button" aria-pressed={ink === 'erase'} onClick={() => { clearSelection(); setInk(ink === 'erase' ? null : 'erase') }}>Eraser</button>
      <button type="button" disabled={!marks.canUndo} onClick={marks.undo}>Undo mark change</button>
    </div>
    {(notice || marks.status) && <p role="status">{marks.status || notice}</p>}
    {Boolean(carried.length) && <p className="annotation-carry" role="status">Select the rest of the passage on this page.
      <button type="button" className="text-button" onClick={() => setCarried([])}>Cancel two-page mark</button>
    </p>}
    {open && <section className="annotation-panel" aria-label="Notes and marks">
      <div className="annotation-panel-heading">
        <h2>Notes and marks</h2>
        <button type="button" onClick={() => { setOpen(false); setDraft(null) }}>Close</button>
      </div>
      {draft && <form className="annotation-editor" onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const key = draft.type === 'bookmark' ? 'title' : 'body'
        const value = String(data.get(key) ?? '').trim()
        if (!value) return
        marks.save({ ...draft, [key]: value })
        setDraft(null)
      }}>
        {draft.type === 'bookmark' ? <div>
          <label htmlFor={draftId}>Bookmark name</label>
          <input id={draftId} name="title" maxLength={100} required defaultValue={draft.title} ref={draftField} />
        </div> : <><blockquote>{excerpt(draft)}</blockquote><div>
          <label htmlFor={draftId}>Note</label>
          <textarea id={draftId} name="body" maxLength={6000} required defaultValue={draft.body} ref={draftField} />
        </div></>}
        <button>Save {draft.type === 'bookmark' ? 'bookmark' : 'note'}</button>
        <button type="button" onClick={() => setDraft(null)}>Cancel</button>
      </form>}
      <div className="annotation-controls">
        <label>Show <select aria-label="Filter annotations" value={filter} onChange={(event) => setFilter(event.target.value)}>
          {filters.map((entry) => <option key={entry}>{entry}</option>)}
        </select></label>
        <label>Search marks <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <button type="button" disabled={!marks.items.length} onClick={() =>
          download(new Blob([markupForNotes(book, marks.items)], { type: 'text/markdown;charset=utf-8' }), 'alexandria-notes.md')}>Export Markdown</button>
        <button type="button" disabled={!marks.items.length} onClick={() => setPrinting(true)}>Print or save PDF</button>
      </div>
      {matching.length ? <ul className="annotation-list">{matching.map((item) => <li key={item.id}>
        <div><strong>{item.title || item.type[0].toUpperCase() + item.type.slice(1)}</strong>
          <button className="text-button" type="button" onClick={() => jump(item)}>{locationLabel(item.location ?? item.ranges[0])} ↗</button></div>
        {excerpt(item) && <blockquote>{excerpt(item)}</blockquote>}
        {item.body && <p>{item.body}</p>}
        <div className="annotation-item-actions">
          {item.type === 'note' && <button type="button" onClick={() => editNote(item)}>Edit note</button>}
          {item.type === 'bookmark' && <button type="button" onClick={() => setDraft(item)}>Rename</button>}
          {item.type === 'highlight' && <label>Color <select aria-label="Highlight color" value={item.color} onChange={(event) => marks.save({ ...item, color: event.target.value })}>
            {annotationColors.map((color) => <option key={color}>{color}</option>)}
          </select></label>}
          <button type="button" onClick={() => marks.remove(item)}>Delete</button>
        </div>
      </li>)}</ul> : <p>{marks.items.length ? 'No marks match these filters.' : 'Select text to highlight, underline, or add a note.'}</p>}
    </section>}
    {Boolean(selection.length && !ink) && <div className="annotation-selection" role="toolbar" aria-label="Selected passage" onMouseDown={(event) => event.preventDefault()}>
      {annotationColors.map((color) => <button type="button" key={color} className="annotation-swatch"
        data-color={color} aria-label={`Highlight ${color}`} title={`Highlight ${color}`} onClick={() => mark('highlight', color)} />)}
      <button type="button" onClick={() => mark('underline')}>Underline</button>
      <button type="button" onClick={() => editNote()}>Add note</button>
      {canContinue && !carried.length && <button type="button" onClick={continueMark}>Continue on next page</button>}
      <button type="button" onClick={() => void quoteAction(false)}>Copy</button>
      <button type="button" onClick={() => void quoteAction(true)}>Share quote</button>
      <button type="button" aria-label="Dismiss selection tools" onClick={clearSelection}>×</button>
    </div>}
    {pages.map(({ element, location, end }, page) => {
      const tag = `${location.format}:${location.index}:${location.start}:${page}`
      const pinned = marks.items.some((item) => item.type === 'bookmark' && sameLocation(item.location, location))
      const drawings = marks.items.filter((item) => item.type === 'drawing' && item.location.format === location.format &&
        item.location.index === location.index && item.location.start >= location.start && item.location.start < (end ?? Infinity))
      return createPortal(<>
        {(ink || drawings.length > 0) && <AnnotationInk mode={ink} drawings={drawings}
          onSave={(points) => marks.save({ type: 'drawing', location, points })} onErase={marks.remove} />}
        <button type="button" className="annotation-ribbon" aria-label={pinned ? 'Manage bookmark on this page' : 'Bookmark this page'}
          aria-pressed={pinned} draggable onDragStart={(event) => event.dataTransfer.setData('text/plain', 'Bookmark')}
          onDragEnd={(event) => {
            const box = element.getBoundingClientRect()
            if (event.clientX >= box.left && event.clientX <= box.right && event.clientY > box.top + 25 && event.clientY <= box.bottom) bookmark(location)
          }}
          onClick={() => { if (pinned) { setFilter('Bookmarks'); setOpen(true) } else bookmark(location) }} />
      </>, element, tag)
    })}
    {printing && createPortal(<article className="annotation-print"><h1>{book.title} · Reading notes</h1>
      {marks.items.map((item) => <section key={item.id}>
        <h2>{item.title || item.type[0].toUpperCase() + item.type.slice(1)}</h2>
        <p>{locationLabel(item.location ?? item.ranges[0])}</p>
        {excerpt(item) && <blockquote>{excerpt(item)}</blockquote>}
        {item.body && <p>{item.body}</p>}
        {item.type === 'drawing' && <div className="annotation-print-drawing"><AnnotationInk drawings={[item]} /></div>}
      </section>)}
    </article>, document.body)}
  </div>
}
