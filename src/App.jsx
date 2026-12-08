import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { books } from './catalogue'
import { notes, rooms } from './readingRooms'
import { collections } from './collections'
import { readStorage, writeStorage } from './storage'
import Reader from './Reader'
import { readerAnchorsKey, readerPreviewKey } from './readerLayout'
import { readerAnnotationsKey } from './annotationAnchors'
import BookCover from './BookCover'
import BookFlight from './BookFlight'
import { tiltBook } from './bookMotion'
import RoomShelf from './RoomShelf'
import ViewMotion from './ViewMotion'
import EpubImport from './EpubImport'
import { epubStore } from './epub'
import { download } from './download'
import Profile from './Profile'
import LibraryCollection from './LibraryCollection'
import CollectionDisplay from './CollectionDisplay'
import { viewFromPath, viewHref } from './routes'
import './App.css'
import './editorial.css'
import './discover-motion.css'

const PdfReader = lazy(() => import('./PdfReader'))
const WorldLibrary = lazy(() => import('./WorldLibrary'))

const brandIcon = `${import.meta.env.BASE_URL}alexandria-mark-128.png`

function BrandName() {
  return <span className="brand-name"><span>A</span>lexandri<span>a</span></span>
}

const libraryKey = 'alexandria-library'
const positionsKey = 'alexandria-reading-positions'
const finishedKey = 'alexandria-finished-books'
const activityKey = 'alexandria-reading-activity'
const bookmarksKey = 'alexandria-reader-bookmarks'
const pageSize = 15
const catalogue = new Map(books.map((book) => [book.id, book]))
const genres = collections.filter(({ name }) => books.some((book) => book.genre === name))
const collator = new Intl.Collator(undefined, { sensitivity: 'base' })

function selectedGenre() {
  const genre = new URLSearchParams(location.search).get('genre')
  return genres.some(({ name }) => name === genre) ? genre : ''
}

function searchKey(text) {
  return text.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase()
}

function BookCard({ book, saved, canRead, onSave, onRead, position, finished, onDownload, onDetails }) {
  return (
    <article className="book-card">
      <div className="cover-interactive" onPointerMove={onDetails ? tiltBook : undefined}>
        <BookCover book={book} />
        {onDetails && <button className="cover-hit" onClick={onDetails} aria-label={`Explore ${book.title}`} />}
      </div>
      <div className="book-details">
        <p className="book-genre">{book.genre}{book.genre && book.year && ' / '}{book.year}</p>
        <h3>{book.title}</h3>
        <p>{book.author}{book.language && <> · {book.language}</>}</p>
      </div>
      {finished && <p className="finished-label">Finished</p>}
      <div className="book-actions">
        {canRead && <button className="text-button read-link" aria-label={`${position === undefined ? 'Read' : 'Resume'} ${book.title}`} onClick={onRead}>
          {position === undefined ? 'Read' : 'Resume'} <span aria-hidden="true">↗</span>
        </button>}
        <button className="save-button" aria-label={`${saved ? 'Remove' : 'Save'} ${book.title}`} aria-pressed={saved} onClick={onSave}>
          {saved ? 'Saved ✓' : '+ Save'}
        </button>
      </div>
      {onDownload && <button className="text-button original-download" onClick={onDownload}>Download original {book.format === 'pdf' ? 'PDF' : 'EPUB'}</button>}
    </article>
  )
}

export default function App({ profile, user, accountControl, onSaveProfile, onSignOut }) {
  const [hallBay, setHallBay] = useState(null)
  const [roomIndex, setRoomIndex] = useState(0)
  const [details, setDetails] = useState(null)
  const [surpriseMode, setSurpriseMode] = useState(false)
  const detailDialog = useRef(null)
  const [view, setView] = useState(() => viewFromPath(location.pathname) || 'world')

  const [genre, setGenre] = useState(selectedGenre)
  const [shelfFilter, setShelfFilter] = useState('All')
  const [sort, setSort] = useState('featured')
  const [limit, setLimit] = useState(pageSize)
  const [query, setQuery] = useState('')
  const [library, setLibrary] = useState(() => readStorage(libraryKey, {}, profile))
  const [positions, setPositions] = useState(() => readStorage(positionsKey, {}, profile))
  const [readerAnchors, setReaderAnchors] = useState(() => readStorage(readerAnchorsKey, {}, profile))
  const [readerPreview, setReaderPreview] = useState(() => readStorage(readerPreviewKey, false, profile) === true)
  const [activity, setActivity] = useState(() => readStorage(activityKey, {}, profile))
  const [completed, setCompleted] = useState(() => readStorage(finishedKey, {}, profile))
  const [uploads, setUploads] = useState({})
  const [reading, setReading] = useState(null)
  const [notice, setNotice] = useState('')
  const collection = useRef(null)

  useEffect(() => {
    function restoreView() {
      setView(viewFromPath(location.pathname) || 'world')
      setGenre(selectedGenre())
      setQuery('')
      setLimit(pageSize)
      setReading(null)
    }
    window.addEventListener('popstate', restoreView)
    return () => window.removeEventListener('popstate', restoreView)
  }, [])

  useEffect(() => {
    let active = true
    epubStore('readonly', (store) => store.getAll(), profile).then((records) => {
      if (active) setUploads((current) => ({ ...Object.fromEntries(records.map((book) => [book.id, book])), ...current }))
    }).catch(() => {
      if (active) setNotice('Personal EPUB storage is unavailable in this browser.')
    })
    return () => { active = false }
  }, [profile])


  const savedBooks = Object.values(library).filter((book) => book?.id && book.title)
  const startedBooks = Object.keys(positions).map((id) => catalogue.get(id)).filter(Boolean)
  const personalBooks = [...new Map([...startedBooks, ...savedBooks, ...Object.values(uploads)].map((book) => [book.id, catalogue.get(book.id) ?? book])).values()]
  const isFinished = (id) => Boolean(completed[id] || library[id]?.shelf === 'finished')
  const inProgress = personalBooks.filter(({ id }) => positions[id] !== undefined && !isFinished(id))
  if (view === 'profile') inProgress.sort((a, b) => (activity[b.id]?.openedAt ?? '').localeCompare(activity[a.id]?.openedAt ?? ''))
  const matches = (view === 'catalogue' ? books : view === 'shelf' ? personalBooks : []).filter((book) => {
    if (view === 'catalogue' && genre && book.genre !== genre) return false
    if (view === 'shelf' && shelfFilter === 'Uploads' && !uploads[book.id]) return false
    if (view === 'shelf' && shelfFilter === 'Saved' && !library[book.id]) return false
    if (view === 'shelf' && shelfFilter === 'Reading' && (positions[book.id] === undefined || isFinished(book.id))) return false
    if (view === 'shelf' && shelfFilter === 'Finished' && !isFinished(book.id)) return false
    return searchKey(`${book.title} ${book.author} ${book.genre ?? ''} ${book.language ?? 'English'}`).includes(searchKey(query.trim()))
  })
  if (sort === 'title' || sort === 'author') matches.sort((a, b) => collator.compare(a[sort], b[sort]))
  if (sort === 'year') matches.sort((a, b) => (a.year || Infinity) - (b.year || Infinity) || collator.compare(a.title, b.title))

  function changeCollection(name) {
    history.replaceState(null, '', viewHref('catalogue', name))
    setGenre(name)
  }

  function showDetails(book, randomPick = false) {
    flushSync(() => {
      setDetails(book)
      setSurpriseMode(randomPick)
    })
    if (!detailDialog.current.open) detailDialog.current.showModal()
  }

  function surprise() {
    const otherBooks = books.filter((book) => book.id !== details?.id)
    const unread = otherBooks.filter((book) => positions[book.id] === undefined)
    const pool = unread.length ? unread : otherBooks
    showDetails(pool[crypto.getRandomValues(new Uint32Array(1))[0] % pool.length], true)
  }

  function renderBook(book) {
    return <BookCard key={book.id} book={book} saved={Boolean(library[book.id])}
      canRead={catalogue.has(book.id) || Boolean(uploads[book.id])} onSave={() => toggleSave(book)}
      onRead={() => openBook(book)} position={positions[book.id]} finished={isFinished(book.id)}
      onDetails={catalogue.has(book.id) ? () => showDetails(book) : undefined}
      onDownload={book.file ? () => download(book.file, book.file.name) : undefined} />
  }

  function navigate(next, collectionName = '') {
    const href = viewHref(next, collectionName)
    if (href !== location.pathname + location.search || location.hash) history.pushState(null, '', href)
    setView(next)
    setGenre(collectionName)
    setShelfFilter('All')
    setSort('featured')
    setLimit(pageSize)
    setQuery('')
    setReading(null)
    window.scrollTo({ top: 0, behavior: 'instant' })
    requestAnimationFrame(() => collection.current?.focus({ preventScroll: true }))
  }

  function follow(event, next, collectionName) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(next, collectionName)
  }

  function toggleSave(book) {
    const next = { ...library }
    if (next[book.id]) delete next[book.id]
    else next[book.id] = {
      id: book.id, title: book.title, author: book.author, genre: book.genre,
      year: book.year, cover: book.cover, mark: book.mark, shelf: 'want',
    }
    setLibrary(next)
    setNotice(writeStorage(libraryKey, next, profile) ? '' : 'Shelf changes are available for this visit.')
  }

  function exportData() {
    const data = {
      version: 1, savedBooks, positions, completed, activity, readerAnchors,
      bookmarks: readStorage(bookmarksKey, {}, profile),
      annotations: readStorage(readerAnnotationsKey, {}, profile),
      readerPreferences: readStorage('alexandria-reader-preferences', {}, profile),
      uploads: Object.values(uploads).map(({ id, title, author, file }) => ({ id, title, author, filename: file.name })),
    }
    download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'alexandria-library.json')
  }

  function recordActivity(book, key) {
    const next = { ...activity, [book.id]: { ...activity[book.id], [key]: new Date().toISOString() } }
    setActivity(next)
    if (!writeStorage(activityKey, next, profile)) setNotice('Recent activity is available for this visit.')
  }

  function markFinished(book) {
    const next = { ...completed, [book.id]: true }
    setCompleted(next)
    setNotice(writeStorage(finishedKey, next, profile) ? '' : 'Finished status is available for this visit.')
    recordActivity(book, 'finishedAt')
  }

  function savePosition(book, position, offset, details, keepAnchor = false) {
    const next = { ...positions, [book.id]: position }
    const persisted = writeStorage(positionsKey, next, profile)
    setPositions(next)
    if (!keepAnchor && (offset !== undefined || readerAnchors[book.id])) {
      const anchors = { ...readerAnchors }
      if (offset === undefined) delete anchors[book.id]
      else anchors[book.id] = { section: position, offset, ...details }
      setReaderAnchors(anchors)
      if (!writeStorage(readerAnchorsKey, anchors, profile)) setNotice('Exact reading position is available for this visit.')
    }
    if (!persisted) setNotice('Reading progress is available for this visit.')
  }

  function changeReaderPreview(enabled) {
    setReaderPreview(enabled)
    if (!writeStorage(readerPreviewKey, enabled, profile)) setNotice('Reader choice is available for this visit.')
  }

  function openBook(book, position) {
    setReading(book)
    savePosition(book, position ?? positions[book.id] ?? 0, undefined, undefined, position === undefined)
    recordActivity(book, 'openedAt')
    window.scrollTo(0, 0)
  }

  function closeBook() {
    setReading(null)
    requestAnimationFrame(() => collection.current?.focus())
  }

  const ActiveReader = reading?.format === 'pdf' ? PdfReader : Reader
  const room = rooms[roomIndex]
  const spotlight = catalogue.get('174')

  return (
    <>
      <dialog ref={detailDialog} className="book-dialog" aria-labelledby="detail-title" onClose={() => setDetails(null)}>
        {details && <>
          <form method="dialog" className="dialog-close"><button aria-label="Close book details">×</button></form>
          <div className="dialog-layout">
            <div className="dialog-jacket" key={details.id} onPointerMove={tiltBook}><BookCover book={details} /></div>
            <div>
              <p className="kicker">{details.genre}{details.year && ` · ${details.year}`}</p>
              <h2 id="detail-title" aria-live={surpriseMode ? 'polite' : undefined}>{details.title}</h2>
              <p className="dialog-author">{details.author}</p>
              <p className="dialog-note">{notes[details.id]}</p>
              <dl className="edition-metadata">
                <div><dt>Language</dt><dd>{details.language || 'English'}</dd></div>
                <div><dt>Reading edition</dt><dd><a href={`https://www.gutenberg.org/ebooks/${details.id}`}>Project Gutenberg #{details.id}</a></dd></div>
                <div><dt>Artwork</dt><dd><a href={details.artwork.source}>{details.artwork.label}</a></dd></div>
              </dl>
              <div className="dialog-actions">
                <button className="dark-action" onClick={() => { detailDialog.current.close(); openBook(details) }}>
                  {positions[details.id] === undefined ? 'Open book' : 'Resume reading'} ↗
                </button>
                <button className="save-button" aria-pressed={Boolean(library[details.id])} onClick={() => toggleSave(details)}>
                  {library[details.id] ? 'Saved ✓' : '+ Save to My Library'}
                </button>
                {surpriseMode && <button className="text-button reroll" onClick={surprise}>Another pick <span aria-hidden="true">↻</span></button>}
              </div>
            </div>
          </div>
        </>}
      </dialog>
      <a className="skip" href="#main">Skip to content</a>
      <header className="masthead">
        <div className="page-progress" aria-hidden="true" />
        <div className="shell header-inner">
          <a className="wordmark" href="/" aria-label="Alexandria" onClick={(event) => follow(event, 'world')}>
            <img src={brandIcon} width="35" height="35" alt="" /><BrandName />
          </a>
          <nav className="primary-navigation" aria-label="Main navigation">
            {[['world', 'Discover'], ['hall', 'World Library'], ['catalogue', 'Catalogue'], ['shelf', 'My Library']].map(([destination, label]) =>
              <a key={destination} href={viewHref(destination)} aria-current={view === destination ? 'page' : undefined}
                onClick={(event) => follow(event, destination)}>{label}</a>
            )}
            {user ? <a href={viewHref('profile')} aria-current={view === 'profile' ? 'page' : undefined}
              onClick={(event) => follow(event, 'profile')}>Profile</a> : accountControl}
          </nav>
        </div>
      </header>
      {notice && <div className="shell notice" role="status">{notice}</div>}
      {reading ? <ViewMotion key={reading.id}>
        <Suspense fallback={<p className="shell account-loading" role="status">Opening book…</p>}>
          <ActiveReader key={reading.id} profile={profile} book={reading} position={positions[reading.id] ?? 0}
            anchor={readerAnchors[reading.id]} preview={readerPreview} onPreview={changeReaderPreview}
            onPosition={(position, offset, details) => savePosition(reading, position, offset, details)} onClose={closeBook}
            finished={isFinished(reading.id)} onFinish={() => markFinished(reading)} />
        </Suspense>
      </ViewMotion> :
        <ViewMotion key={view}><main id="main" className={view === 'world' ? 'shell discover-film' : 'shell'} tabIndex={-1}>
          {view === 'hall' ? <Suspense fallback={<p role="status" className="account-loading">Opening the World Library…</p>}>
            <WorldLibrary initialBay={hallBay} onBay={setHallBay} titleRef={collection} onRead={openBook} onExplore={showDetails} />
          </Suspense> : view === 'profile' ? <Profile user={user} titleRef={collection} onSave={onSaveProfile} onSignOut={onSignOut}
            onLibrary={() => navigate('shelf')} onDiscover={() => navigate('catalogue')} onExport={exportData} onRead={openBook}
            inProgress={inProgress} positions={positions} activity={activity} personalBooks={personalBooks}
            bookmarks={readStorage(bookmarksKey, {}, profile)} totals={{
              saved: savedBooks.length,
              reading: inProgress.length,
              finished: personalBooks.filter((book) => isFinished(book.id)).length,
              uploads: Object.keys(uploads).length,
            }} /> : <>
          {view === 'world' && <div className="film-opening">
            <section className="hero hero-stage">
              <div className="opening-curtain" aria-hidden="true"><img src={brandIcon} width="84" height="84" alt="" /></div>
              <div className="hero-copy">
                <p className="kicker"><span /> THE WORLD LIBRARY</p>
                <h1 ref={collection} tabIndex={-1}><span className="hero-line"><span>Good books.</span></span><span className="hero-line"><em>Open to all.</em></span></h1>
                <p>Discover enduring classics, keep a shelf of your own, and read at your own pace.</p>
                <div className="hero-actions">
                  <a className="primary-button" href={viewHref('hall')} onClick={(event) => follow(event, 'hall')}>Enter the World Library <span aria-hidden="true">↗</span></a>
                  <a className="discovery-button" href="#reading-rooms">Browse reading rooms</a>
                  <a className="discovery-button" href="#book-flight">See books in flight ↓</a>
                  <button className="discovery-button" onClick={surprise}>Surprise me <span aria-hidden="true">✦</span></button>
                </div>
              </div>
              <div className="film-hero-art" role="img" aria-label="Sunlight in a historic library lined with books">
                <div className="hero-image" />
              </div>
            </section>
          </div>}
          {view === 'world' && <BookFlight onExplore={showDetails} />}
          {view === 'world' && <nav className="library-index" aria-label="On this page">
            <a href="#reading-rooms">Reading rooms</a>
            <a href="#spotlight">Featured book</a>
            <a href="#directory-title">Collections</a>
            <a href={viewHref('catalogue')} onClick={(event) => follow(event, 'catalogue')}>Catalogue ↗</a>
          </nav>}
          {view === 'world' && <section className="reading-rooms" id="reading-rooms" aria-labelledby="rooms-title">
            <div className="collection-heading room-heading">
              <div><h2 id="rooms-title">Reading rooms</h2><p>Find a book by the kind of evening you want.</p></div>
              <a className="text-button" href="#directory-title">Browse by genre ↓</a>
            </div>
            <div className="room-choices" aria-label="Choose a reading room">
              {rooms.map((item, index) => <button key={item.name} className={item.color} aria-pressed={roomIndex === index}
                onClick={() => setRoomIndex(index)}>{item.name}</button>)}
            </div>
            <div className={`room-shelf ${room.color}`} aria-labelledby="room-title">
              <div className="room-intro">
                <h3 id="room-title">{room.name}</h3><p>{room.description}</p>
                <div className="room-navigation">
                  <button aria-label="Previous reading room" onClick={() => setRoomIndex((roomIndex + rooms.length - 1) % rooms.length)}>←</button>
                  <span aria-live="polite">{roomIndex + 1} / {rooms.length} rooms</span>
                  <button aria-label="Next reading room" onClick={() => setRoomIndex((roomIndex + 1) % rooms.length)}>→</button>
                </div>
              </div>
              <RoomShelf key={room.name} books={room.ids.map((id) => catalogue.get(id))} onExplore={showDetails} />
            </div>
          </section>}
          {view === 'world' && <div className="film-feature" id="spotlight">
            <section className="spotlight" aria-labelledby="spotlight-title">
              <div className="spotlight-art">
                <img src={`${import.meta.env.BASE_URL}dorian.webp`} alt="" loading="lazy" decoding="async"
                  width="1440" height="960" />
              </div>
              <div className="spotlight-copy">
                <p className="kicker">FROM THE COLLECTION</p>
                <h2 id="spotlight-title">{spotlight.title}</h2>
                <p className="spotlight-author">{spotlight.author} · {spotlight.year}</p>
                <p>{notes[spotlight.id]}</p>
                <button className="dark-action" onClick={() => showDetails(spotlight)}>Explore this edition ↗</button>
              </div>
            </section>
          </div>}
          {view === 'world' && <CollectionDisplay onCatalogue={(event, name) => follow(event, 'catalogue', name)}
            onExplore={showDetails} />}
          {(view === 'catalogue' || view === 'shelf') && <LibraryCollection
            browse={view === 'catalogue'} genre={genre} genres={genres} setGenre={changeCollection} titleRef={collection}
            query={query} setQuery={setQuery} shelfFilter={shelfFilter} setShelfFilter={setShelfFilter}
            sort={sort} setSort={setSort} matches={matches} limit={limit} setLimit={setLimit} pageSize={pageSize}
            renderBook={renderBook} onBrowse={() => navigate('catalogue')}
            tools={view === 'shelf' && <details className="library-import-panel">
              <summary>Import an EPUB or export your reading data</summary>
              <EpubImport profile={profile} preview={readerPreview} onPreview={changeReaderPreview} onImport={(book) => {
                setUploads((current) => ({ ...current, [book.id]: book }))
                setShelfFilter('Uploads')
                setQuery('')
                setLimit(pageSize)
              }} onExport={exportData} />
            </details>}
          />}
          </>}
        </main></ViewMotion>}
      <footer className={reading ? 'shell footer' : view === 'world' ? 'editorial-footer film-footer' : 'editorial-footer'}>
        {reading ? <BrandName /> : <div className="shell footer-brand"><BrandName /></div>}
        <div className={reading ? 'reader-footer-links' : 'shell footer-links'}>
          <a href="https://www.gutenberg.org/">Texts from Project Gutenberg</a>
          <a href="#">Back to top ↑</a>
        </div>
      </footer>
    </>
  )
}
