/** Dates written as year-month-day. */
const DAY_MS = 24 * 60 * 60 * 1000

/** The chosen time zone (see useApplyTimeZone). undefined: the one of the device. */
let timeZone: string | undefined
export const setTimeZone = (zone: string | undefined) => {
  timeZone = zone || undefined
}
export const getTimeZone = () => timeZone

/** The day of a moment, in the chosen time zone. */
export const toLocalDate = (time: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(time)

/** The day of a moment written as text, such as the backend's '2026-12-14T17:00:00.000Z'. */
export const toDay = (time: string) => toLocalDate(new Date(time))

/** Today in the chosen time zone. */
export const todayIso = () => toLocalDate(new Date())

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10)

/** The earliest due date a card can have. */
export const MIN_DUE = '2000-01-01'

/** A whole date from 2000 on. While a year is being typed, a date box gives dates such as '0002-12-10'. */
export const isDueDate = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= MIN_DUE && !Number.isNaN(Date.parse(date))

/** Monday of the week of a date. */
export const toMonday = (date: string) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7))

/** Days from the first date to the second. */
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)

const MINUTE_MS = 60_000

/** '2 hours ago'. */
export function timeAgo(time: string) {
  const minutes = Math.floor((Date.now() - Date.parse(time)) / MINUTE_MS)
  const ago = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'} ago`
  if (minutes < 1) return 'just now'
  if (minutes < 60) return ago(minutes, 'minute')
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? ago(hours, 'hour') : ago(Math.floor(hours / 24), 'day')
}

/** True for a moment on the day before today, both in the chosen time zone. */
export const isYesterday = (time: number) => toLocalDate(new Date(time)) === addDays(todayIso(), -1)

/** 'Monday, 14 December': today in the chosen time zone. */
export const formatToday = () =>
  new Date()
    .toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone })
    .replace(/^(\w+),? /, '$1, ')

/** '09:20' in the chosen time zone. */
export const formatClock = (time: string) => new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone })

/** '2 Dec 2026, 09:20' in the chosen time zone. */
export const formatTime = (time: string) =>
  new Date(time)
    .toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone })
    .replace('Sept', 'Sep')
