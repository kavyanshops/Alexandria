import { useEffect, useRef, useState } from 'react'

export default function BookCover({ book, eager = false }) {
  const image = useRef(null)
  const [failedImage, setFailedImage] = useState('')
  useEffect(() => {
    if (!book.coverImage) return
    const url = URL.createObjectURL(book.coverImage)
    const element = image.current
    element.src = url
    return () => URL.revokeObjectURL(url)
  }, [book.coverImage])

  return (
    <div className={`book-cover ${book.cover || 'pine'}`} aria-hidden="true">
      <div className="book-jacket">
        <div className="cover-frame">
          <span>{book.author}</span>
          <strong className={book.title.length > 32 ? 'long-title' : undefined}>{book.title}</strong>
          <b>{book.mark || '✦'}</b>
        </div>
        {book.coverImage && <img className="imported-cover" ref={image} alt="" />}
        {book.artwork && failedImage !== book.artwork.image &&
          <img className="edition-cover" src={`${import.meta.env.BASE_URL}${book.artwork.image}`} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async"
            onError={() => setFailedImage(book.artwork.image)} />}
      </div>
    </div>
  )
}
