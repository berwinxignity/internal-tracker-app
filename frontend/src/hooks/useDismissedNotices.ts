import { useState } from 'react'

const STORAGE_KEY = 'dismissed-leave-notices'
const MAX_KEPT = 100

/** Leave notices this person has closed. Remembered in this browser until the backend saves it. */
export function useDismissedNotices() {
  const [keys, setKeys] = useState<readonly string[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
      return Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : []
    } catch {
      return []
    }
  })

  return {
    isDismissed: (key: string) => keys.includes(key),
    dismiss(key: string) {
      const next = [...keys, key].slice(-MAX_KEPT)
      setKeys(next)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Storage is blocked: remembered until refresh only.
      }
    },
  }
}
