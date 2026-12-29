// Same rule as the front end's sample (requirements 6.1): 5 wrong tries in a row (passwords and codes
// together) lock the account for 15 minutes. Unknown emails are counted too, so the lock never shows
// which emails exist. Kept in memory: a server restart clears it. Move it to the database before going live
// with more than one server.
const MAX_FAILED = 5
const LOCK_MS = 15 * 60 * 1000

const attempts = new Map<string, { failed: number; lockedUntil: number }>()

export function isLocked(key: string): boolean {
  return (attempts.get(key)?.lockedUntil ?? 0) > Date.now()
}

let onLock: (key: string) => void = () => {}
/** Told once when an account becomes locked. */
export const setLockListener = (listener: (key: string) => void) => void (onLock = listener)

/** Records a wrong try. Returns true when the account is now locked. */
export function recordFailure(key: string): boolean {
  const now = Date.now()
  const previous = attempts.get(key)
  const lockEnded = previous !== undefined && previous.lockedUntil > 0 && previous.lockedUntil <= now
  const failed = (lockEnded ? 0 : (previous?.failed ?? 0)) + 1
  const locked = failed >= MAX_FAILED
  attempts.set(key, { failed, lockedUntil: locked ? now + LOCK_MS : 0 })
  if (locked && failed === MAX_FAILED) onLock(key)
  return locked
}

export const clearFailures = (key: string) => void attempts.delete(key)
