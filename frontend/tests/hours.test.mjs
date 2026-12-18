// npm test: how spent hours are typed and shown.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatMinutes, toMinutes } from '../src/hours.ts'

test('reads hours written as a number or as a clock time', () => {
  assert.equal(toMinutes('1.5'), 90)
  assert.equal(toMinutes(' 1,25 '), 75)
  assert.equal(toMinutes('.5'), 30)
  assert.equal(toMinutes('2:15'), 135)
  assert.equal(toMinutes('24'), 1440)
})

test('refuses what is not a time within one day', () => {
  for (const typed of ['', '0', '-1', '25', 'two', '1:75', '1.5h']) assert.equal(toMinutes(typed), null, typed)
})

test('writes minutes the short way', () => {
  assert.equal(formatMinutes(45), '45m')
  assert.equal(formatMinutes(120), '2h')
  assert.equal(formatMinutes(150), '2h 30m')
})
