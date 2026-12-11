export type AuthResult = 'success' | 'invalid' | 'locked'

const MAX_FAILED_ATTEMPTS = 5
const LOCK_MS = 15 * 60 * 1000

/**
 * Locks an account for 15 minutes after 5 failures. Wrong passwords and wrong codes count together
 * (requirements 6.1). Unknown accounts are counted too, so the lock never reveals which ones exist.
 */
export function createAttemptTracker() {
  const attempts = new Map<string, { failed: number; lockedUntil: number }>()

  return {
    attempt(key: string, isCorrect: boolean): AuthResult {
      const now = Date.now()
      const previous = attempts.get(key)
      if (previous && previous.lockedUntil > now) return 'locked'
      if (isCorrect) return 'success'

      const lockHasEnded = previous !== undefined && previous.lockedUntil > 0
      const failed = (lockHasEnded ? 0 : (previous?.failed ?? 0)) + 1
      const locked = failed >= MAX_FAILED_ATTEMPTS
      attempts.set(key, { failed, lockedUntil: locked ? now + LOCK_MS : 0 })
      return locked ? 'locked' : 'invalid'
    },
    clear: (key: string) => void attempts.delete(key),
  }
}
