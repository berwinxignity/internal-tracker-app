/** Time spent is typed in hours and kept in whole minutes. */

const DAY_MINUTES = 24 * 60

/** "1.5", "1,5" or "1:30" is 90 minutes. null: not a time between a minute and a day. */
export function toMinutes(typed: string): number | null {
  const value = typed.trim()
  const clock = /^(\d{1,2}):([0-5]\d)$/.exec(value)
  const decimal = /^(\d{1,2}([.,]\d{0,2})?|[.,]\d{1,2})$/.test(value)
  if (!clock && !decimal) return null
  const minutes = clock ? Number(clock[1]) * 60 + Number(clock[2]) : Math.round(Number(value.replace(',', '.')) * 60)
  return minutes >= 1 && minutes <= DAY_MINUTES ? minutes : null
}

/** 90 becomes "1h 30m", 120 "2h" and 45 "45m". */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (!hours) return `${rest}m`
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

/** A running timer: 65 seconds is "0:01:05". */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const two = (value: number) => String(value).padStart(2, '0')
  return `${Math.floor(whole / 3600)}:${two(Math.floor(whole / 60) % 60)}:${two(whole % 60)}`
}
