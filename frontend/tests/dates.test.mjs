// npm test: dates follow the chosen time zone, not the one of the device (audit item F4).
import assert from 'node:assert/strict'
import { afterEach, mock, test } from 'node:test'
import { daysBetween, formatToday, formatTime, isDueDate, isYesterday, setTimeZone, toDay, todayIso, toLocalDate, toMonday } from '../src/dates.ts'
import { formatDate } from '../src/formatDate.ts'

process.env.TZ = 'Asia/Kolkata' // the device

/** 17:00 UTC on 14 Dec: 22:30 on the device, 15 Dec in Singapore, still 14 Dec in Los Angeles. */
const moment = '2026-12-14T17:00:00.000Z'

afterEach(() => {
  setTimeZone(undefined)
  mock.timers.reset()
})

test('the day of a moment is the day in the chosen zone', () => {
  assert.equal(toLocalDate(new Date(moment)), '2026-12-14') // no choice: the device
  setTimeZone('Asia/Singapore')
  assert.equal(toLocalDate(new Date(moment)), '2026-12-15')
  assert.equal(toDay(moment), '2026-12-15')
  setTimeZone('America/Los_Angeles')
  assert.equal(toDay(moment), '2026-12-14')
})

test('times (Analytics, card activity) are written in the chosen zone', () => {
  setTimeZone('Asia/Singapore')
  assert.match(formatTime(moment), /15 Dec 2026.*01:00/)
  setTimeZone('America/Los_Angeles')
  assert.match(formatTime(moment), /14 Dec 2026.*09:00/)
})

test('today, and so what is overdue, follows the chosen zone', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse(moment) })
  const due = '2026-12-14'

  setTimeZone('Asia/Singapore')
  assert.equal(todayIso(), '2026-12-15')
  assert.equal(daysBetween(due, todayIso()), 1) // a day overdue

  setTimeZone('America/Los_Angeles')
  assert.equal(todayIso(), '2026-12-14')
  assert.equal(daysBetween(due, todayIso()), 0) // due today
})

test('the date on the Dashboard is today in the chosen zone', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse(moment) })
  setTimeZone('Asia/Singapore')
  assert.equal(formatToday(), 'Tuesday, 15 December')
  setTimeZone('America/Los_Angeles')
  assert.equal(formatToday(), 'Monday, 14 December')
})

test('"Yesterday" (Activity Log, Notifications) follows the chosen zone', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse(moment) })
  const earlier = Date.parse('2026-12-14T15:00:00.000Z') // 20:30 on the device, the same day there

  setTimeZone('Asia/Singapore') // 23:00 on 14 Dec, and it is already the 15th
  assert.equal(isYesterday(earlier), true)
  setTimeZone('America/Los_Angeles') // 07:00 on the 14th, which is still today
  assert.equal(isYesterday(earlier), false)
})

test('the week of an Analytics chart starts on the Monday of the chosen zone', () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-13T17:00:00.000Z') }) // Sunday evening in UTC

  setTimeZone('Asia/Singapore') // already Monday the 14th
  assert.equal(toMonday(todayIso()), '2026-12-14')
  setTimeZone('America/Los_Angeles') // still Sunday the 13th
  assert.equal(toMonday(todayIso()), '2026-12-07')
})

test('a half-typed year is not a due date', () => {
  for (const date of ['0002-12-10', '0020-12-10', '0202-12-10', '1999-12-31', '', '2026-13-01', '20260-12-10']) {
    assert.equal(isDueDate(date), false, date)
  }
  assert.equal(isDueDate('2026-12-10'), true)
})

test('a due date is a day, the same in every zone', () => {
  setTimeZone('America/Los_Angeles')
  assert.equal(formatDate('2026-12-14'), '14 Dec 2026')
})
