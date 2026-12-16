import { useEffect, useState } from 'react'
import { loadPasswordChanged } from '../data/password'

export type { PasswordResult } from '../data/password'

/** When the signed-in person's password was last set, read when the page opens. undefined until known. */
export function usePasswordChanged() {
  const [changedAt, setChangedAt] = useState<string>()

  useEffect(() => {
    let isCurrent = true
    loadPasswordChanged()
      .then((loaded) => isCurrent && setChangedAt(loaded))
      .catch(() => undefined)
    return () => {
      isCurrent = false
    }
  }, [])

  return changedAt
}
