import { useEffect, useState, useSyncExternalStore } from 'react'
import { addAuditEvent, auditStore, loadWorkspaceActivity, type AuditEvent, type NewAuditEvent } from '../data/auditLog'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

export type { AuditCategory, AuditEvent } from '../data/auditLog'

export const useAuditLog = () => useSyncExternalStore(auditStore.subscribe, auditStore.get)

/** The Activity Log of the signed-in client's workspace, read when the page opens. */
export function useWorkspaceAuditLog() {
  const [events, setEvents] = useState<readonly AuditEvent[]>([])

  useEffect(() => {
    let isCurrent = true
    loadWorkspaceActivity()
      .then((loaded) => isCurrent && setEvents(loaded))
      .catch(() => undefined)
    return () => {
      isCurrent = false
    }
  }, [])

  return events
}

/** Records what the signed-in client user did. Never pass card content, passwords or codes. */
export function useRecordEvent() {
  const { workspace } = useTenant()
  const { session } = useWorkspaceSession()

  return (event: Omit<NewAuditEvent, 'actor' | 'email' | 'workspace'>) =>
    addAuditEvent({
      ...event,
      actor: session?.name ?? '',
      email: session?.email ?? '',
      workspace: workspace?.workspaceName ?? '',
    })
}
