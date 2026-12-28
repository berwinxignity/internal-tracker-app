import { AuditLog } from '../../components/AuditLog'
import { useAdminAuditLog } from '../../hooks/useAuditLog'

export function AdminAuditLogPage() {
  return <AuditLog {...useAdminAuditLog()} />
}
