import { useState } from 'react'
import BookCover from './BookCover'
import { profileActivity } from './profileActivity'

const dateFormat = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export default function ProfileReading({ inProgress, positions, activity, personalBooks, bookmarks, onRead, onLibrary, onDiscover }) {
  const [filter, setFilter] = useState('All activity')
  const events = profileActivity(activity, personalBooks).filter(({ action }) => filter === 'All activity' || action === filter)
  const markedBooks = personalBooks.filter(({ id }) => bookmarks[id]?.length)
  return <>
    <section className="profile-resume" aria-labelledby="profile-continue">
      <div className="collection-heading">
        <div><h2 id="profile-continue">Continue reading</h2><p>Pick up from your last section.</p></div>
        {inProgress.length > 0 && <button className="text-button" onClick={onLibrary}>View My Library ↗</button>}
      </div>
      {inProgress.length > 0 ? <ul className="profile-book-list">
        {inProgress.slice(0, 3).map((book) => <li key={book.id}>
          <BookCover book={book} />
          <div>
            <h3>{book.title}</h3>
            <p>{book.author}</p>
            <p>Section {positions[book.id] + 1}</p>
            <button className="text-button" aria-label={`Resume ${book.title}`} onClick={() => onRead(book)}>Resume ↗</button>
          </div>
        </li>)}
      </ul> : <div className="profile-continue-empty">
        <p>Open a book and your place will appear here.</p>
        <button className="more-button" onClick={onDiscover}>Find a book</button>
      </div>}
    </section>
    <div className="profile-layout profile-reading-panels">
      <section className="profile-card" aria-labelledby="recent-reading">
        <div className="profile-panel-heading">
          <h2 id="recent-reading">Recent activity</h2>
          <label>Filter <select aria-label="Filter activity" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option>All activity</option><option>Opened</option><option>Finished</option>
          </select></label>
        </div>
        {events.length ? <ol className="profile-event-list">
          {events.slice(0, 6).map(({ action, book, date }) => <li key={`${book.id}-${action}`}>
            <span>{action} <strong>{book.title}</strong></span>
            <time dateTime={date}>{dateFormat.format(new Date(date))}</time>
          </li>)}
        </ol> : <p>{filter === 'All activity' ? 'Books you open or finish will appear here.' : 'No recent activity matches this filter.'}</p>}
      </section>
      <section className="profile-card" aria-labelledby="profile-bookmarks">
        <h2 id="profile-bookmarks">Bookmarks</h2>
        {markedBooks.length ? <ul className="profile-bookmark-list">
          {markedBooks.map((book) => <li key={book.id}>
            <h3>{book.title}</h3>
            <div className="profile-bookmark-links">
              {bookmarks[book.id].map((section) => <button key={section} className="text-button"
                aria-label={`Open bookmark for ${book.title}, section ${section + 1}`} onClick={() => onRead(book, section)}>Section {section + 1} ↗</button>)}
            </div>
          </li>)}
        </ul> : <p>Bookmark a section in the reader to return to it here.</p>}
      </section>
    </div>
  </>
}
