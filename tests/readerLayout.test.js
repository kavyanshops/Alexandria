import { test } from 'node:test'
import assert from 'node:assert/strict'
import { pageAt, pageSize, pageStarts, paragraphsIn, trims } from '../src/readerLayout.js'

test('pagination preserves the source and locates a saved offset after reflow', () => {
  const text = 'First paragraph has several words.\n\nSecond paragraph has a different rhythm and length.'
  const narrow = pageStarts(text, (start, end) => end - start <= 18)
  const wide = pageStarts(text, (start, end) => end - start <= 36)
  assert.deepEqual(pageStarts(text, (start, end) => end - start <= 18), narrow)
  assert(narrow.length > wide.length)
  const rebuilt = narrow.map((start, index) => text.slice(start, narrow[index + 1])).join('')
  assert.equal(rebuilt, text)
  const saved = narrow[3]
  const resolved = pageAt(wide, saved)
  assert(wide[resolved] <= saved && saved < (wide[resolved + 1] ?? text.length))
  assert.equal(pageAt(narrow, saved), 3)
})

test('paragraph fragments retain offsets and continuation state', () => {
  const text = 'One two three.\n\nAnother paragraph.'
  assert.deepEqual(paragraphsIn(text, 4, 26), [
    { text: 'two three.', continued: true, offset: 4 },
    { text: 'Another pa', continued: false, offset: 16 },
  ])
  assert.deepEqual(pageStarts('One word', () => false), [0, 4])
  assert.deepEqual(pageStarts('', () => true), [0])
})

test('fit, zoom and actual sizing preserve trim ratios within CSS pixel rounding', () => {
  const settings = { trim: trims.a5, available: 740, heightLimit: 650, spread: true, zoom: 150, calibration: 3 }
  const fit = pageSize({ ...settings, mode: 'fit' })
  assert(fit.width * 2 + 8 <= 740)
  assert(fit.height <= 650)
  const actual = pageSize({ ...settings, mode: 'actual' })
  assert.deepEqual(actual, { width: 444, height: 630 })
  const zoom = pageSize({ ...settings, mode: 'zoom' })
  assert(Math.abs(zoom.width - fit.width * 1.5) <= 1)
})
