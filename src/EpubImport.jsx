import { useRef, useState } from 'react'
import { importEpub, epubStore } from './epub'
import { importPdf } from './pdfBook'

export default function EpubImport({ onImport, onExport, profile, preview, onPreview }) {
  const [status, setStatus] = useState('')
  const busy = useRef(false)
  async function addFile(file) {
    if (!file || busy.current) return
    busy.current = true
    const pdf = preview && /\.pdf$/i.test(file.name)
    const format = pdf ? 'PDF' : 'EPUB'
    setStatus(`Opening ${format}…`)
    try {
      const book = await (pdf ? importPdf(file) : importEpub(file))
      await epubStore('readwrite', (store) => store.put(book), profile)
      onImport(book)
      setStatus(`Imported ${book.title}.`)
    } catch (error) {
      const detail = error instanceof Error && error.message ? ` ${error.message}` : ''
      setStatus(`Could not import this ${format}.${detail}`)
    } finally {
      busy.current = false
    }
  }

  return (
    <div className="library-tools" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault()
      void addFile(event.dataTransfer.files[0])
    }}>
      <div>
        <h2>Bring your own book</h2>
        <p>Choose or drop an EPUB up to 20 MB{preview && ' or a PDF up to 100 MB'}. It stays in this browser.</p>
        <input aria-label={preview ? 'Import EPUB or PDF' : 'Import EPUB'} type="file" accept={preview ? '.epub,application/epub+zip,.pdf,application/pdf' : '.epub,application/epub+zip'} onChange={(event) => {
          void addFile(event.target.files[0])
          event.target.value = ''
        }} />
        {status && <p role="status">{status}</p>}
        <label><input type="checkbox" checked={preview} onChange={(event) => onPreview(event.target.checked)} /> New reader (preview)</label>
      </div>
      <button className="more-button" onClick={onExport}>Export reading data</button>
    </div>
  )
}
