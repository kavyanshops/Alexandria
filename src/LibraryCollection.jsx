const shelves = ['All', 'Saved', 'Reading', 'Finished', 'Uploads']

export default function LibraryCollection({
  browse, genre, genres, setGenre, titleRef, tools, query, setQuery, shelfFilter, setShelfFilter,
  sort, setSort, matches, limit, setLimit, pageSize, renderBook, onBrowse,
}) {
  return (
    <section className="collection" id="collection" aria-labelledby="collection-title">
      <div className="collection-heading">
        <div>
          <h1 id="collection-title" ref={titleRef} tabIndex={-1}>{browse ? genre || 'Catalogue' : 'My Library'}</h1>
          <p>{browse ? 'Browse the catalogue by title, author, or subject.' : 'Your saved books and reading history on this browser.'}</p>
        </div>
        <label className="search"><span aria-hidden="true">⌕</span>
          <input type="search" aria-label="Search books" placeholder="Title, author, or subject" value={query} onChange={(event) => { setQuery(event.target.value); setLimit(pageSize) }} />
        </label>
      </div>
      {tools}
      <div className="collection-toolbar">
        <div className="catalogue-controls">
          {browse ? <label>Collection <select value={genre} onChange={(event) => { setGenre(event.target.value); setLimit(pageSize) }}>
            <option value="">All books</option>{genres.map(({ name }) => <option key={name}>{name}</option>)}
          </select></label> :
            <div className="filters" aria-label="Shelf filter">
              {shelves.map((item) => <button key={item} aria-pressed={shelfFilter === item} onClick={() => { setShelfFilter(item); setLimit(pageSize) }}>{item}</button>)}
            </div>}
          <label>Sort by <select value={sort} onChange={(event) => { setSort(event.target.value); setLimit(pageSize) }}>
            <option value="featured">Catalogue order</option><option value="title">Title A–Z</option><option value="author">Author A–Z</option><option value="year">Oldest first</option>
          </select></label>
        </div>
        <span className="count" role="status">{matches.length} {matches.length === 1 ? 'title' : 'titles'}</span>
      </div>
      {matches.length ? <>
        <div className="book-grid">{matches.slice(0, limit).map(renderBook)}</div>
        {matches.length > limit && <div className="more-books">
          <button className="more-button" onClick={() => setLimit(limit + pageSize)}>Show more books</button>
          <span role="status">Showing {limit} of {matches.length}</span>
        </div>}
      </> : <div className="empty">
        <p>{query ? 'No titles match your search.' : browse ? 'No books match this collection.' : 'This shelf is empty.'}</p>
        {query ? <button onClick={() => setQuery('')}>Clear search</button> :
          <button onClick={browse ? () => setGenre('') : onBrowse}>{browse ? 'Clear collection' : 'Browse the catalogue'}</button>}
      </div>}
    </section>
  )
}
