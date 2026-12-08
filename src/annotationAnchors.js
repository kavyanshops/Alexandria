export const readerAnnotationsKey = 'alexandria-reader-annotations'
export const annotationColors = ['gold', 'rose', 'mint', 'blue']

export function quoteAnchor(location, text, start, end) {
  return {
    ...location, start, end, quote: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - 32), start), suffix: text.slice(end, end + 32),
  }
}

export function resolveQuote(text, anchor) {
  if (!anchor.quote) return null
  const candidate = (start) => ({ start, end: start + anchor.quote.length })
  if (text.slice(anchor.start, anchor.end) === anchor.quote) return candidate(anchor.start)
  let winner = null
  let best = -1
  let tied = false
  let count = 0
  for (let from = 0; from < text.length;) {
    const start = text.indexOf(anchor.quote, from)
    if (start < 0) break
    count++
    const end = start + anchor.quote.length
    const prefix = anchor.prefix ?? ''
    const suffix = anchor.suffix ?? ''
    const score = (prefix && text.slice(Math.max(0, start - prefix.length), start) === prefix ? 1 : 0) +
      (suffix && text.slice(end, end + suffix.length) === suffix ? 1 : 0)
    if (score > best) { winner = candidate(start); best = score; tied = false }
    else if (score === best) tied = true
    from = start + 1
  }
  return winner && (count === 1 || (best > 0 && !tied)) ? winner : null
}

export function sameLocation(left, right) {
  return left?.format === right?.format && left?.index === right?.index && left?.start === right?.start
}

function markdownText(value) {
  return (value || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function markupForNotes(book, items) {
  return [
    `# Notes on ${markdownText(book.title)}`, markdownText(book.author),
    ...items.map((item) => {
      const quote = item.ranges?.map(({ quote: value }) => value).join(' … ')
      const quoteLines = quote ? markdownText(quote).split('\n').map((line) => `> ${line}`).join('\n') : ''
      const location = item.ranges?.[0] ?? item.location
      const label = location.format === 'pdf' ? 'Page' : location.format === 'epub' ? 'Chapter' : 'Section'
      return [`## ${markdownText(item.title || item.type[0].toUpperCase() + item.type.slice(1))}`,
        `${label} ${location.index + 1}`, quoteLines, markdownText(item.body)].filter(Boolean).join('\n\n')
    }),
  ].filter(Boolean).join('\n\n') + '\n'
}
