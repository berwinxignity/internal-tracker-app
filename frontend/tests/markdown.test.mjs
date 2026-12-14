// npm test: a meeting summary (Markdown) becomes formatted text for a card.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fromMarkdown, toPlainText } from '../src/richContent.ts'

test('headings, nested lists, bold and links', () => {
  const { content } = fromMarkdown('### Actions\n\n- **Lena**: send the [plan](https://example.com)\n  - by Friday\n- Book the room\n\nDone.')
  assert.deepEqual(content.map((node) => node.type), ['heading', 'bulletList', 'paragraph'])
  const [first, second] = content[1].content
  assert.equal(first.content[0].content[0].marks[0].type, 'bold')
  assert.equal(first.content[0].content[2].marks[0].attrs.href, 'https://example.com')
  assert.equal(first.content[1].type, 'bulletList')
  assert.equal(toPlainText(second), 'Book the room')
})

test('a link that is not a web address stays as plain words', () => {
  const [paragraph] = fromMarkdown('[press](javascript:alert(1))').content
  assert.equal(paragraph.content[0].marks, undefined)
})

test('an empty summary is an empty paragraph', () => {
  assert.equal(toPlainText(fromMarkdown('')), '')
})
