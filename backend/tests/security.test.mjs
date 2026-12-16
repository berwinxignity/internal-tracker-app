// npm test: comment pictures are checked by their content, and the API's security headers.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isPicture } from '../src/images.ts'
import { apiSecurityHeaders } from '../src/securityHeaders.ts'

const bytes = (text) => Buffer.from(text, 'latin1')

test('a picture is accepted only when its content matches its type', () => {
  assert.equal(isPicture('image/png', bytes('\x89PNG\r\n\x1a\nrest')), true)
  assert.equal(isPicture('image/jpeg', bytes('\xff\xd8\xff\xe0rest')), true)
  assert.equal(isPicture('image/gif', bytes('GIF89arest')), true)
  assert.equal(isPicture('image/webp', bytes('RIFF1234WEBPrest')), true)

  assert.equal(isPicture('image/png', bytes('<script>alert(1)</script>')), false)
  assert.equal(isPicture('image/png', bytes('')), false)
  assert.equal(isPicture('image/svg+xml', bytes('<svg/>')), false)
  assert.equal(isPicture('constructor', bytes('x')), false)
})

test('https-only is asked for in production alone', () => {
  assert.equal(apiSecurityHeaders(false)['strict-transport-security'], undefined)
  assert.match(apiSecurityHeaders(true)['strict-transport-security'], /max-age/)
  assert.match(apiSecurityHeaders(false)['content-security-policy'], /frame-ancestors 'none'/)
})
