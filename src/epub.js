import { unzipSync } from 'fflate'
import { readerPages } from './readerPages'

const archiveLimit = 20 * 1024 * 1024
const expandedLimit = 48 * 1024 * 1024
const decoder = new TextDecoder()

function parseXml(bytes) {
  if (!bytes) throw new Error('The EPUB is missing a required file.')
  const markup = decoder.decode(bytes)
  if (/<!ENTITY/i.test(markup)) throw new Error('The EPUB uses unsupported XML entities.')
  const doc = new DOMParser().parseFromString(markup, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length) throw new Error('The EPUB contains invalid markup.')
  return doc
}

function elements(node, name) {
  return Array.from(node.getElementsByTagNameNS('*', name))
}

function resolveEntry(path, base) {
  const url = new URL(path, new URL(base, 'https://epub.invalid/'))
  if (url.origin !== 'https://epub.invalid') return null
  return decodeURIComponent(url.pathname.slice(1))
}

export async function importEpub(file) {
  if (!file.name.toLowerCase().endsWith('.epub') || file.size > archiveLimit) {
    throw new Error('Choose an EPUB file up to 20 MB.')
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  let expandedSize = 0
  const files = unzipSync(bytes, { filter(entry) {
    if (!/^(mimetype)$|\.(xml|opf|xhtml|html|htm|png|jpe?g|gif|webp)$/i.test(entry.name)) return false
    expandedSize += Math.max(entry.size, entry.originalSize)
    if (expandedSize > expandedLimit) throw new Error('This EPUB is too large to unpack safely.')
    return true
  } })

  if (decoder.decode(files.mimetype).trim() !== 'application/epub+zip') throw new Error('This file is not a supported EPUB.')
  const container = parseXml(files['META-INF/container.xml'])
  const packagePath = resolveEntry(elements(container, 'rootfile')[0]?.getAttribute('full-path'), '/')
  const opf = parseXml(files[packagePath])
  const manifest = new Map(elements(opf, 'item').map((item) => [item.getAttribute('id'), item]))
  const coverId = elements(opf, 'meta').find((item) => item.getAttribute('name') === 'cover')?.getAttribute('content')
  const coverItem = Array.from(manifest.values()).find((item) => item.getAttribute('properties')?.split(/\s+/).includes('cover-image')) || manifest.get(coverId)
  const coverType = coverItem?.getAttribute('media-type')
  const coverBytes = coverItem && files[resolveEntry(coverItem.getAttribute('href'), packagePath)]
  const coverImage = /^image\/(png|jpeg|gif|webp)$/.test(coverType || '') && coverBytes?.length < 2 * 1024 * 1024
    ? new Blob([coverBytes], { type: coverType }) : null

  const pages = []
  const chapters = []
  for (const itemRef of elements(opf, 'itemref')) {
    const item = manifest.get(itemRef.getAttribute('idref'))
    if (!item || item.getAttribute('media-type') !== 'application/xhtml+xml') continue
    const href = resolveEntry(item.getAttribute('href'), packagePath)
    const chapter = parseXml(files[href])
    const body = elements(chapter, 'body')[0]
    if (!body) continue
    body.querySelectorAll('script, style, iframe, object, svg, audio, video').forEach((node) => node.remove())
    const heading = body.querySelector('h1, h2, h3, h4')
    const blocks = Array.from(body.querySelectorAll('h1, h2, h3, h4, h5, h6, p, li, pre, blockquote, dt, dd'))
      .filter((node) => !node.querySelector('h1, h2, h3, h4, h5, h6, p, li, pre, blockquote, dt, dd'))
    const text = blocks.length ? blocks.map((node) => node.textContent.trim()).filter(Boolean).join('\n\n') : body.textContent.trim()
    const sections = readerPages(text)
    if (!sections.length) continue
    chapters.push({ title: heading?.textContent.trim() || `Chapter ${chapters.length + 1}`, position: pages.length, href })
    pages.push(...sections)
  }
  if (!pages.length) throw new Error('No readable text was found. Try a reflowable EPUB without DRM.')

  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const field = (name) => elements(opf, name)[0]?.textContent.trim()
  return {
    id: `epub-${hash}`, title: field('title') || file.name.replace(/\.epub$/i, ''),
    author: field('creator') || 'Unknown author', lang: field('language') || 'en',
    direction: elements(opf, 'spine')[0]?.getAttribute('page-progression-direction'),
    genre: 'Personal EPUB', cover: 'pine', mark: '❧', pages, chapters, coverImage, file,
  }
}

export async function epubStore(mode, operation, profile) {
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open(profile ? `alexandria-epubs:${profile}` : 'alexandria-epubs', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('books', { keyPath: 'id' })
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  })
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('books', mode)
      const request = operation(transaction.objectStore('books'))
      transaction.oncomplete = () => resolve(request.result)
      transaction.onabort = () => reject(transaction.error)
    })
  } finally {
    db.close()
  }
}
