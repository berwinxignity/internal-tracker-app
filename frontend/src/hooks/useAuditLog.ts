import { useEffect, useState } from 'react'
import {
  addAuditEvent,
  loadPlatformAudit,
  loadWorkspaceActivity,
  recordAuditExport,
  type AuditEvent,
  type NewAuditEvent,
  type PlatformAudit,
} from '../data/auditLog'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

export type { AuditCategory, AuditCheck, AuditEvent } from '../data/auditLog'

/** The Platform Admin Audit Log, read when the page opens. */
export function useAdminAuditLog() {
  const [log, setLog] = useState<PlatformAudit>({ events: [], check: null })

  useEffect(() => {
    let isCurrent = true
    loadPlatformAudit()
      .then((loaded) => isCurrent && setLog(loaded))
      .catch(() => undefined)
    return () => {
      isCurrent = false
    }
  }, [])

  return { ...log, onExport: (count: number) => void recordAuditExport(count).catch(() => undefined) }
}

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
