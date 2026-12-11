/** Dates written as year-month-day. */
const DAY_MS = 24 * 60 * 60 * 1000

/** The day of a moment, where the user is. */
export const toLocalDate = (time: Date) =>
  new Date(time.getTime() - time.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)

/** Today where the user is. */
export const todayIso = () => toLocalDate(new Date())

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10)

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

/** '2 Dec 2026, 09:20' where the user is. */
export const formatTime = (time: string) =>
  new Date(time)
    .toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    .replace('Sept', 'Sep')
