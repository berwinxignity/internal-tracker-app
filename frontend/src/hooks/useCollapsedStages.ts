import { useState } from 'react'

/** Which stages of a board this person has collapsed. Remembered in this browser until the backend saves it. */
export function useCollapsedStages(tenantId: string, boardId: string) {
  const storageKey = `collapsed-stages/${tenantId}/${boardId}`
  const [ids, setIds] = useState<readonly string[]>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
      return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
    } catch {
      return []
    }
  })

  return {
    isCollapsed: (stageId: string) => ids.includes(stageId),
    toggleCollapsed(stageId: string) {
      const next = ids.includes(stageId) ? ids.filter((id) => id !== stageId) : [...ids, stageId]
      setIds(next)
      try {
        localStorage.setItem(storageKey, JSON.stringify(next))
      } catch {
        // Storage is blocked: remembered until refresh only.
      }
    },
  }
}
