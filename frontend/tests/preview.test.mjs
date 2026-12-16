// npm test: a meeting note's preview keeps headings and points apart (audit item N9).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromMarkdown, toPreviewLines } from '../src/richContent.ts'

test('headings and points are separate lines, without their Markdown marks', () => {
  const note = '### Decisions\n\n- **Ship** on Friday\n  - Tell [support](https://example.com)\n---\nThanks all\n- One more'

  assert.deepEqual(toPreviewLines(fromMarkdown(note), 4), [
    { kind: 'heading', text: 'Decisions' },
    { kind: 'item', text: 'Ship on Friday' },
    { kind: 'item', text: 'Tell support' },
    { kind: 'text', text: 'Thanks all' },
  ])
})

test('an empty note has no lines', () => {
  assert.deepEqual(toPreviewLines(fromMarkdown(''), 3), [])
})
