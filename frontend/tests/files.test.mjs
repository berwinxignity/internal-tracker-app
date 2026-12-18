// npm test: cards made from dropped files.
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { test } from 'node:test'

// files.ts imports "./validation" without an ending, as the app's bundler allows.
register(
  'data:text/javascript,export async function resolve(s, c, next) { try { return await next(s, c) } catch (e) { if (s.startsWith(".")) return next(s + ".ts", c); throw e } }',
)
const { formatFileSize, isFileSizeAllowed, MAX_CARD_FILE_BYTES, titleFromFile } = await import('../src/files.ts')

test('the card is named after the file, without its ending', () => {
  assert.equal(titleFromFile('menu photo.pdf'), 'menu photo')
  assert.equal(titleFromFile('report.final.docx'), 'report.final')
  assert.equal(titleFromFile('.env'), '.env')
  assert.equal(titleFromFile('x'.repeat(200) + '.png').length, 120)
})

test('empty and oversized files are left out', () => {
  assert.equal(isFileSizeAllowed({ size: 1 }), true)
  assert.equal(isFileSizeAllowed({ size: 0 }), false)
  assert.equal(isFileSizeAllowed({ size: MAX_CARD_FILE_BYTES + 1 }), false)
})

test('sizes are written shortly', () => {
  assert.equal(formatFileSize(1536), '2 KB')
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB')
})
