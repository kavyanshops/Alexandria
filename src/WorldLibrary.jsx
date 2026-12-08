import { useEffect, useRef, useState } from 'react'
import BookCover from './BookCover'
import { bays, searchShelves } from './libraryFloor'
import { createLibraryScene } from './libraryScene'
import './world-library.css'

const controls = [
  ['w', '↑', 'Walk forward'], ['s', '↓', 'Walk backward'],
  ['a', '↤', 'Step left'], ['d', '↦', 'Step right'],
]
const movement = new Set([...controls.map(([key]) => key), 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'])

export default function WorldLibrary({ initialBay, onBay, titleRef, onRead, onExplore }) {
  const [bay, setBay] = useState(initialBay ?? 0)
  const [nearby, setNearby] = useState(null)
  const [aimed, setAimed] = useState(null)
  const [query, setQuery] = useState('')
  const [found, setFound] = useState(null)
  const [selection, setSelection] = useState(null)
  const [unavailable, setUnavailable] = useState(false)
  const canvas = useRef(null)
  const scene = useRef(null)
  const pointer = useRef(null)
  const shelf = useRef(null)
  const wanted = useRef(null)
  const openBook = useRef(null)
  const returnFocus = useRef(null)
  const results = searchShelves(query)

  useEffect(() => {
    if (unavailable) return
    let disposed = false
    const stop = () => scene.current?.stop()
    try {
      scene.current = createLibraryScene(canvas.current, {
        onNearby: setNearby,
        onFocus: setAimed,
        onBook: (book, index) => {
          setBay(index)
          setFound(null)
          setSelection(book)
          returnFocus.current = canvas.current
        },
        onUnavailable: () => setUnavailable(true),
      })
      if (initialBay !== null) scene.current.walkTo(initialBay)
    } catch {
      queueMicrotask(() => { if (!disposed) setUnavailable(true) })
    }
    window.addEventListener('blur', stop)
    return () => {
      disposed = true
      window.removeEventListener('blur', stop)
      scene.current?.dispose()
      scene.current = null
    }
  }, [initialBay, unavailable])

  useEffect(() => {
    scene.current?.highlight(selection ?? found)
    if (selection) openBook.current?.focus({ preventScroll: true })
  }, [selection, found])

  function visit(index, book = null) {
    setBay(index)
    setSelection(null)
    setFound(book)
    scene.current?.walkTo(index, book)
    if (unavailable) requestAnimationFrame(() => (book ? wanted.current : shelf.current)?.focus())
    else canvas.current?.focus({ preventScroll: true })
  }

  function findBook(book, index) {
    setQuery('')
    visit(index, book)
  }

  function keyControl(event, active) {
    if (active && (event.ctrlKey || event.metaKey || event.altKey)) return
    const key = event.key.toLowerCase()
    if (movement.has(key)) scene.current?.move(key, active)
    else if (active && key === 'enter') scene.current?.choose()
    else return
    event.preventDefault()
  }

  function endDrag(event) {
    if (!pointer.current || !event.isPrimary) return
    const { moved } = pointer.current
    pointer.current = null
    if (moved) return
    const box = event.currentTarget.getBoundingClientRect()
    scene.current?.choose((event.clientX - box.left) / box.width * 2 - 1, 1 - (event.clientY - box.top) / box.height * 2)
  }

  function putBack() {
    setSelection(null)
    returnFocus.current?.focus({ preventScroll: true })
  }

  function read() {
    onBay(bay)
    onRead(selection)
  }

  return <section className="walk-in" aria-labelledby="walk-in-title">
    <header className="tour-heading">
      <h1 id="walk-in-title" ref={titleRef} tabIndex={-1}>World Library</h1>
      <div className="tour-search">
        <label htmlFor="hall-search">Find a book in the library</label>
        <input id="hall-search" type="search" placeholder="Title, author, or genre" value={query} onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape') setQuery('') }} />
        {query.trim() && <div className="tour-results">
          <p role="status">{results.length} {results.length === 1 ? 'book' : 'books'} found{results.length > 6 ? ' · showing the first 6' : ''}</p>
          {results.length > 0 && <ul aria-label="Book search results">
            {results.slice(0, 6).map(({ book, shelf: index }) => <li key={book.id}>
              <button onClick={() => findBook(book, index)} aria-label={`Find ${book.title} on the ${bays[index].name} shelf`}>
                <strong>{book.title}</strong><small>{book.author} · {bays[index].name} ↗</small>
              </button>
            </li>)}
          </ul>}
        </div>}
      </div>
    </header>
    <div className="tour-stage" data-unavailable={unavailable}>
      {unavailable ? <p className="tour-fallback">The 3D view is unavailable on this device. Find a book or browse the shelf below.</p> :
        <>
          <canvas ref={canvas} tabIndex={0} className="tour-canvas" aria-label="First-person library simulator"
            aria-describedby="tour-instructions" onKeyDown={(event) => keyControl(event, true)} onKeyUp={(event) => keyControl(event, false)}
            onBlur={() => scene.current?.stop()}
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return
              event.currentTarget.focus({ preventScroll: true })
              pointer.current = { x: event.clientX, y: event.clientY, moved: false }
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              if (!pointer.current || !event.isPrimary) return
              const { x, y, moved } = pointer.current
              const dx = event.clientX - x
              const dy = event.clientY - y
              if (!moved && Math.hypot(dx, dy) < 4) return
              scene.current?.look(dx * 0.004, dy * 0.0035)
              pointer.current = { x: event.clientX, y: event.clientY, moved: true }
            }}
            onPointerUp={endDrag} onLostPointerCapture={() => { pointer.current = null }} />
          <div className="tour-location" role="status"><span>Ground floor</span><strong>{nearby === null ? 'Main aisle' : bays[nearby].name}</strong></div>
          <span className="tour-reticle" data-active={Boolean(aimed)} aria-hidden="true">+</span>
          {!selection && (aimed || found) && <button type="button" className="tour-aim" onClick={() => {
            const book = aimed ?? found
            const index = bays.findIndex((item) => item.books.includes(book))
            setBay(index)
            setSelection(book)
            setFound(null)
            returnFocus.current = canvas.current
          }}>Take {(aimed ?? found).title} ↗</button>}
          <div className="tour-walk" aria-label="Walking controls">
            {controls.map(([key, arrow, label]) => <button key={key} aria-label={label}
              onPointerDown={(event) => {
                if (event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                scene.current?.move(key, true)
              }}
              onLostPointerCapture={() => scene.current?.move(key, false)}
              onKeyDown={(event) => {
                if (event.key === ' ' || event.key === 'Enter') scene.current?.move(key, true)
              }}
              onKeyUp={() => scene.current?.move(key, false)}
              onBlur={() => scene.current?.move(key, false)}>{arrow}</button>)}
          </div>
        </>}
      {selection && <aside className="tour-in-hand" aria-label="Book in hand" key={selection.id} onKeyDown={(event) => {
        if (event.key === 'Escape') putBack()
      }}>
        <BookCover book={selection} eager />
        <div>
          <h2>{selection.title}</h2><p>{selection.author}</p>
          <button ref={openBook} className="primary-button" onClick={read}>Open book ↗</button>
          <button className="text-button" onClick={putBack}>Put it back</button>
        </div>
      </aside>}
    </div>
    <div className="tour-controls">
      <p id="tour-instructions">{unavailable ? 'Browse books by collection.' : 'WASD or hold the on-screen arrows to walk. Drag or use the arrow keys to look. Click a spine or aim and press Enter to pick up a book.'}</p>
      {nearby !== null && <button type="button" onClick={() => {
        setBay(nearby)
        setFound(null)
        shelf.current?.focus()
      }}>Browse {bays[nearby].name} ↓</button>}
    </div>
    <section className="tour-shelf" aria-labelledby="tour-shelf-title">
      <div className="collection-heading">
        <div><h2 ref={shelf} tabIndex={-1} id="tour-shelf-title">{bays[bay].name} shelf</h2><p>{bays[bay].description}</p></div>
        <label>Choose a collection <select value={bay} onChange={(event) => visit(Number(event.target.value))}>
          {bays.map((item, index) => <option key={item.name} value={index}>{item.name}</option>)}
        </select></label>
      </div>
      <ul className="tour-books">
        {bays[bay].books.map((book) => <li key={book.id} data-found={found?.id === book.id}>
          <BookCover book={book} />
          <button ref={found?.id === book.id ? wanted : null} aria-pressed={selection?.id === book.id}
            aria-label={`Take ${book.title} from the shelf`} className="tour-book-pick" onClick={(event) => {
              returnFocus.current = event.currentTarget
              setSelection(book)
              setFound(null)
              scene.current?.walkTo(bay, book)
              if (!unavailable) canvas.current?.scrollIntoView({ block: 'nearest' })
              else requestAnimationFrame(() => openBook.current?.scrollIntoView({ block: 'nearest' }))
            }}>
            {book.title}
          </button>
          <button className="text-button" aria-label={`Edition details for ${book.title}`} onClick={() => onExplore(book)}>Edition details</button>
        </li>)}
      </ul>
    </section>
  </section>
}
