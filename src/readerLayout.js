export const trims = {
  trade: { label: 'Trade paperback', width: 152.4, height: 228.6 },
  paperback: { label: 'Mass-market paperback', width: 107.95, height: 174.498 },
  a5: { label: 'A5', width: 148, height: 210 },
}

export const readerAnchorsKey = 'alexandria-reader-anchors'
export const readerPreviewKey = 'alexandria-reader-preview'

export function pageSize({ trim, mode, zoom, calibration, available, heightLimit, spread }) {
  const ratio = trim.height / trim.width
  const fit = Math.max(1, Math.min((available - (spread ? 8 : 0)) / (spread ? 2 : 1), heightLimit / ratio))
  const width = Math.max(1, Math.round(mode === 'actual' && calibration
    ? trim.width * calibration : fit * (mode === 'zoom' ? zoom / 100 : 1)))
  return { width, height: Math.round(width * ratio) }
}

export function paragraphsIn(text, start = 0, end = text.length) {
  return Array.from(text.matchAll(/[^\n]+(?:\n(?!\n)[^\n]+)*/g), ({ 0: paragraph, index }) => ({
    text: paragraph.slice(Math.max(0, start - index), Math.max(0, end - index)),
    continued: index < start,
    offset: Math.max(index, start),
  })).filter(({ text }) => text.trim())
}

export function pageStarts(text, fits) {
  const offsets = [...Array.from(text.matchAll(/\S+/g), (match) => match.index).filter((offset) => offset > 0), text.length]
  const starts = [0]
  let cursor = 0
  while (cursor < offsets.length - 1) {
    const start = starts.at(-1)
    let low = cursor
    let high = offsets.length - 1
    let best = cursor
    while (low <= high) {
      const middle = Math.floor((low + high) / 2)
      if (fits(start, offsets[middle])) {
        best = middle
        low = middle + 1
      } else {
        high = middle - 1
      }
    }
    if (offsets[best] === text.length) break
    starts.push(offsets[best])
    cursor = best + 1
  }
  return starts
}

export function pageAt(starts, offset) {
  return Math.max(0, starts.findLastIndex((start) => start <= offset))
}
