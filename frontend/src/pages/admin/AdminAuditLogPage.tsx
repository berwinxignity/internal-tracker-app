import { AuditLog } from '../../components/AuditLog'
import { useAuditLog } from '../../hooks/useAuditLog'

export function AdminAuditLogPage() {
  return <AuditLog events={useAuditLog()} />
}
