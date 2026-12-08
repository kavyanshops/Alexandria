import { useRef, useState } from 'react'
import { AnimatePresence, useIsPresent, useReducedMotion } from 'motion/react'
import * as Motion from 'motion/react-m'
import { books } from './catalogue'
import { collections } from './collections'
import { tiltBook } from './bookMotion'
import { viewHref } from './routes'
import BookCover from './BookCover'
import './collection-display.css'

const shelves = collections.map((collection) => ({
  ...collection,
  books: books.filter((book) => book.genre === collection.name),
})).filter((collection) => collection.books.length)

const shelfMotion = {
  enter: ({ direction }) => ({ x: direction * 126, opacity: 0 }),
  rest: { x: 0, opacity: 1, transition: { duration: 0.38, ease: [0.16, 1, 0.3, 1] } },
  exit: ({ direction, offset }) => ({
    x: [offset, -direction * 126],
    opacity: 0,
    transition: { duration: 0.25, ease: [0.4, 0, 0.7, 0.65] },
  }),
}

function DisplayEditions({ shelf, handoff, reduced, onExplore }) {
  const present = useIsPresent()
  return <Motion.ul className="display-editions" aria-label={`Featured ${shelf.name} titles`}
    inert={!present} aria-hidden={!present || undefined} variants={shelfMotion} custom={handoff}
    initial={reduced ? false : 'enter'} animate={reduced ? undefined : 'rest'} exit={reduced ? undefined : 'exit'}>
    {shelf.books.slice(0, 3).map((book) => <li key={book.id}>
      <button type="button" className="display-book" onPointerMove={tiltBook} onClick={() => onExplore(book)}
        aria-label={`Preview ${book.title}`}>
        <BookCover book={book} />
        <span className="display-book-name">{book.title} <span aria-hidden="true">↗</span></span>
      </button>
    </li>)}
  </Motion.ul>
}

export default function CollectionDisplay({ onCatalogue, onExplore }) {
  const [index, setIndex] = useState(0)
  const [handoff, setHandoff] = useState({ direction: 1, offset: 0 })
  const reduced = useReducedMotion()
  const gesture = useRef(null)
  const ignoreClick = useRef(false)
  const shelf = shelves[index]
  const editions = <DisplayEditions key={shelf.name} shelf={shelf} handoff={handoff} reduced={reduced} onExplore={onExplore} />

  function select(next, direction = Math.sign(next - index), offset = 0) {
    if (next === index) return
    setHandoff({ direction, offset })
    setIndex(next)
  }

  function step(direction, offset = 0) {
    select((index + direction + shelves.length) % shelves.length, direction, offset)
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return
    event.currentTarget.style.removeProperty('--display-return')
    gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false }
    ignoreClick.current = false
  }

  function drag(event) {
    const start = gesture.current
    if (start?.id !== event.pointerId) return
    const distance = event.clientX - start.x
    if (!start.dragging) {
      if (Math.abs(event.clientY - start.y) > Math.abs(distance) && Math.abs(event.clientY - start.y) > 8) {
        gesture.current = null
        return
      }
      if (Math.abs(distance) < 8) return
      start.dragging = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.dragging = 'true'
    }
    start.offset = Math.max(-90, Math.min(90, distance * 0.55))
    event.currentTarget.style.setProperty('--display-drag', `${start.offset}px`)
  }

  function finishDrag(event) {
    const start = gesture.current
    if (start?.id !== event.pointerId) return
    gesture.current = null
    if (!start.dragging) return
    ignoreClick.current = true
    delete event.currentTarget.dataset.dragging
    const distance = event.clientX - start.x
    if (event.type === 'pointerup' && Math.abs(distance) >= 49) {
      event.currentTarget.style.setProperty('--display-return', '0ms')
      step(distance < 0 ? 1 : -1, start.offset)
    }
    event.currentTarget.style.removeProperty('--display-drag')
  }

  return <section className="directory collection-display" id="collection" aria-labelledby="directory-title">
    <div className="collection-heading display-heading">
      <div>
        <h2 id="directory-title">Browse the collections</h2>
        <p>{books.length} books across {shelves.length} collections.</p>
      </div>
      <a className="text-button" href={viewHref('catalogue')} onClick={(event) => onCatalogue(event)}>View all books ↗</a>
    </div>
    <div className={`display-case ${shelf.color}`}>
      <div className="display-copy">
        <div className="display-controls" aria-label="Change collection" role="group">
          <button type="button" aria-label="Previous collection" onClick={() => step(-1)}>←</button>
          <button type="button" aria-label="Next collection" onClick={() => step(1)}>→</button>
        </div>
        <div className="display-notes" key={shelf.name} data-direction={handoff.direction}>
          <p className="display-count">{shelf.books.length} titles</p>
          <h3>{shelf.name}</h3>
          <p className="display-description">{shelf.description}</p>
          <a className="display-link" href={viewHref('catalogue', shelf.name)}
            onClick={(event) => onCatalogue(event, shelf.name)}>Browse {shelf.name} <span aria-hidden="true">↗</span></a>
        </div>
        <span className="display-status" role="status">{shelf.name}, {shelf.books.length} titles</span>
      </div>
      <div className="display-stage" onPointerDown={startDrag} onPointerMove={drag}
        onPointerUp={finishDrag} onPointerCancel={finishDrag}
        onLostPointerCapture={(event) => { if (event.target === event.currentTarget) finishDrag(event) }}
        onPointerLeave={(event) => { if (!gesture.current?.dragging) finishDrag(event) }}
        onClickCapture={(event) => {
          if (!ignoreClick.current || !event.detail) return
          event.stopPropagation()
          ignoreClick.current = false
        }}>
        <div className="display-wood" aria-hidden="true" />
        <div className="display-reveal">
          <div className="display-track">
            {reduced ? editions : <AnimatePresence initial={false} custom={handoff}>{editions}</AnimatePresence>}
          </div>
        </div>
        <p className="display-hint">Drag or swipe to change collection</p>
      </div>
    </div>
    <div className="genre-picker">
      <h3 id="genre-picker-title">Genres</h3>
      <ul className="display-directory" aria-labelledby="genre-picker-title">
        {shelves.map(({ name, books, color, mark }, position) => <li key={name}>
          <button type="button" className={color} aria-pressed={index === position} onClick={() => select(position)}>
            <span className="display-binding" aria-hidden="true">{mark}</span>
            <span className="display-genre-label"><strong>{name}</strong><small>{books.length} titles</small></span>
            <span className="display-genre-arrow" aria-hidden="true">↗</span>
          </button>
        </li>)}
      </ul>
    </div>
  </section>
}
