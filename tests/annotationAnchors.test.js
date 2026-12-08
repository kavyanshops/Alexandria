import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markupForNotes, quoteAnchor, resolveQuote, sameLocation } from '../src/annotationAnchors.js'

test('a passage keeps its exact start and end after reflow', () => {
  const body = 'First page text. The passage keeps going onto the second page.'
  const start = body.indexOf('passage')
  const anchor = quoteAnchor({ format: 'text', index: 1 }, body, start, body.length)
  assert.deepEqual(resolveQuote(body, anchor), { start, end: body.length })
  assert.equal(anchor.quote, 'passage keeps going onto the second page.')
})

test('quote context distinguishes duplicate passages after source edits', () => {
  const original = 'Before the gate, a small bird lands. Beyond it, a small bird flies.'
  const from = original.lastIndexOf('a small bird')
  const anchor = quoteAnchor({ format: 'epub', index: 1 }, original, from, from + 12)
  const changed = 'Earlier, ' + original
  assert.equal(resolveQuote(changed, anchor)?.start, changed.lastIndexOf('a small bird'))
  assert.equal(resolveQuote('A small bird lands. A small bird lands.', { start: 2, end: 5, quote: 'small', prefix: 'missing' }), null)
})

test('reference types and pages remain distinct and Markdown includes note text', () => {
  assert.equal(sameLocation({ format: 'pdf', index: 1, start: 0 }, { format: 'epub', index: 1, start: 0 }), false)
  const note = { type: 'note', body: 'Read again on Saturday.', ranges: [{ format: 'pdf', index: 2, quote: 'A portrait.' }] }
  assert.match(markupForNotes({ title: 'Example' }, [note]), /Page 3\n\n> A portrait\.\n\nRead again on Saturday\./)
})
