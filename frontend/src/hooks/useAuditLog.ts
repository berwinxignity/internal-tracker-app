import { useSyncExternalStore } from 'react'
import { addAuditEvent, auditStore, toWorkspaceView, type NewAuditEvent } from '../data/auditLog'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

export type { AuditCategory, AuditEvent } from '../data/auditLog'

export const useAuditLog = () => useSyncExternalStore(auditStore.subscribe, auditStore.get)

/** Events of the workspace in the address. */
export function useWorkspaceAuditLog() {
  const { workspace } = useTenant()
  return toWorkspaceView(useAuditLog(), workspace?.workspaceName ?? '')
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
