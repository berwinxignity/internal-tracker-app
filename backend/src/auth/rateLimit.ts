/**
 * How often one network address may use the routes that take a password, a code or an invitation. This is on top
 * of the lock per account (attempts.ts): it stops one address from trying many accounts. Kept in memory, so
 * with more than one server move it to the database or the web server.
 */
const WINDOW_MS = 15 * 60 * 1000
const MAX_PER_WINDOW = 100

export const isLimitedPath = (path: string) => /^\/api\/(auth\/(login|verify-code|password|setup|forgot|reset|device|recovery-codes)|invitations\/)/.test(path)

export function createRateLimit(max = MAX_PER_WINDOW, windowMs = WINDOW_MS) {
  const seen = new Map<string, { count: number; until: number }>()
  let sweepAt = 0

  /** Counts this request. False: the address is over the limit. */
  return (address: string, now = Date.now()): boolean => {
    // Old addresses are forgotten, so the list cannot grow for ever.
    if (now >= sweepAt) {
      for (const [key, entry] of seen) if (entry.until <= now) seen.delete(key)
      sweepAt = now + windowMs
    }
    let entry = seen.get(address)
    if (!entry || entry.until <= now) seen.set(address, (entry = { count: 0, until: now + windowMs }))
    entry.count += 1
    return entry.count <= max
  }
}
