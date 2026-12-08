import { useEffect, useRef, useState } from 'react'
import BookCover from './BookCover'
import { tiltBook } from './bookMotion'

export default function RoomShelf({ books, onExplore }) {
  const track = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: true })

  function measure() {
    const { scrollLeft, scrollWidth, clientWidth } = track.current
    const start = scrollLeft < 2
    const end = scrollWidth - clientWidth - scrollLeft < 2
    setEdges((previous) => previous.start === start && previous.end === end ? previous : { start, end })
  }

  useEffect(() => {
    const observer = new ResizeObserver(measure)
    observer.observe(track.current)
    return () => observer.disconnect()
  }, [])

  function step(direction) {
    const shelf = track.current
    const distance = shelf.children[1].offsetLeft - shelf.children[0].offsetLeft
    shelf.scrollBy({ left: distance * direction, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }

  return (
    <div className="room-track-wrap">
      <div className="room-books room-track" ref={track} onScroll={measure} aria-label="Books in this room">
        {books.map((book, index) => (
          <div key={book.id} className="room-book cover-interactive" style={{ '--shelf-order': index }} onPointerMove={tiltBook}>
            <BookCover book={book} /><span>{book.title}</span>
            <button className="cover-hit" aria-label={`Explore ${book.title}`} onClick={() => onExplore(book)} />
          </div>
        ))}
      </div>
      {(!edges.start || !edges.end) && <div className="track-controls">
        <button disabled={edges.start} aria-label="Scroll books left" onClick={() => step(-1)}>←</button>
        <button disabled={edges.end} aria-label="Scroll books right" onClick={() => step(1)}>→</button>
      </div>}
    </div>
  )
}
