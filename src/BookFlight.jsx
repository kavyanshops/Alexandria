import { useEffect, useRef, useState } from 'react'
import { scroll } from 'motion'
import { useReducedMotion } from 'motion/react'
import BookCover from './BookCover'
import { books } from './catalogue'
import './book-flight.css'

const editions = ['345', '174', '55'].map((id) => books.find((book) => book.id === id))

export default function BookFlight({ onExplore }) {
  const section = useRef(null)
  const canvas = useRef(null)
  const [ready, setReady] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const reduced = useReducedMotion()

  useEffect(() => {
    if (reduced || unavailable) return
    let cleanup
    let disposed = false
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      try {
        const { createBookFlight } = await import('./bookFlightScene')
        if (disposed) return
        setReady(false)
        const scene = createBookFlight(canvas.current, editions, {
          onReady: () => setReady(true),
          onUnavailable: () => { setReady(false); setUnavailable(true) },
        })
        cleanup = () => scene.dispose()
        let last = -1
        const unsubscribe = scroll((progress) => {
          if (last === progress) return
          last = progress
          scene.draw(progress)
        }, { target: section.current, offset: ['start start', 'end end'] })
        cleanup = () => { unsubscribe(); scene.dispose() }
      } catch {
        cleanup?.()
        if (!disposed) setUnavailable(true)
      }
    }, { rootMargin: '400px 0px' })
    observer.observe(section.current)
    return () => {
      disposed = true
      observer.disconnect()
      cleanup?.()
    }
  }, [reduced, unavailable])

  const active = !reduced && !unavailable
  return <section ref={section} className="book-flight" id="book-flight" data-active={active}
    aria-labelledby="book-flight-title">
    <div className="book-flight-frame" data-ready={active && ready}>
      <header className="book-flight-heading">
        <h2 id="book-flight-title">Books in flight</h2>
        {active && <p>Scroll to bring the editions to life.</p>}
      </header>
      <div className="book-flight-view" aria-hidden="true">
        <div className="book-flight-poster">
          {editions.map((book) => <BookCover key={book.id} book={book} />)}
        </div>
        {active && <canvas ref={canvas} />}
      </div>
      <ul className="book-flight-editions" aria-label="Preview the featured editions">
        {editions.map((book) => <li key={book.id}><button type="button" onClick={() => onExplore(book)}>
          {book.title} <span aria-hidden="true">↗</span>
        </button></li>)}
      </ul>
    </div>
  </section>
}
