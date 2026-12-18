import { useContext } from 'react'
import { AdminSessionContext, type AdminSessionValue } from './adminSessionContext'

export type { AdminStage, SignedInUser } from './adminSessionContext'

/** The signed-in Platform Admin. The provider lives in components/AdminSessionProvider.tsx: a file with both a component and a hook cannot be hot-reloaded. */
export function useAdminSession(): AdminSessionValue {
  const value = useContext(AdminSessionContext)
  if (!value) throw new Error('useAdminSession must be used inside AdminSessionProvider')
  return value
}
