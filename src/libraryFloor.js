import { books } from './catalogue'
import { collections } from './collections'

export const bays = collections.map(({ name, description }, index) => ({
  name,
  description,
  books: books.filter((book) => book.genre === name),
  side: index % 2 ? 1 : -1,
  z: 3.25 - Math.floor(index / 2) * 3.2,
}))

export function searchShelves(query) {
  const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean)
  return terms.length ? bays.flatMap((bay, shelf) => bay.books
    .filter((book) => terms.every((term) => normalize(`${book.title} ${book.author} ${book.genre}`).includes(term)))
    .map((book) => ({ book, shelf }))) : []
}
