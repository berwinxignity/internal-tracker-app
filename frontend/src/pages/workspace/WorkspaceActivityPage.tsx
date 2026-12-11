import { AuditLog } from '../../components/AuditLog'
import { useWorkspaceAuditLog } from '../../hooks/useAuditLog'

/** The Activity Log tab of People. */
export function WorkspaceActivityPage() {
  return <AuditLog events={useWorkspaceAuditLog()} isWorkspace />
}
