const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** '2026-12-02' becomes '2 Dec 2026'. */
export const formatDate = (date: string) => dateFormat.format(new Date(date)).replace('Sept', 'Sep')

const shortFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const weekdayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' })

/** '2026-12-02' becomes '2 Dec'. */
export const formatShortDate = (date: string) => shortFormat.format(new Date(date)).replace('Sept', 'Sep')

/** '2026-12-14' becomes 'Mon 14 Dec'. */
export const formatWeekday = (date: string) => `${weekdayFormat.format(new Date(date))} ${formatShortDate(date)}`

/** '1–10 Dec' or '28 Dec–3 Jan'. */
export function formatRange(from: string, to: string) {
  const isSameMonth = from.slice(0, 7) === to.slice(0, 7)
  return `${isSameMonth ? Number(from.slice(8)) : formatShortDate(from)}–${formatShortDate(to)}`
}
