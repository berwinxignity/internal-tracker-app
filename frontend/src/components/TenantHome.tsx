import { Navigate } from 'react-router'
import { useTenant } from '../hooks/useTenant'
import { useWorkspaceSession } from '../hooks/useWorkspaceAuth'
import { paths } from '../paths'

/** The address of a workspace without a page name. There is one sign-in for everyone, at /login. */
export function TenantHome() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  if (session?.stage !== 'signedIn') return <Navigate to={paths.adminSignIn} replace />
  return <Navigate to={session.role === 'User' ? paths.userBoards(tenantId) : paths.workspaceDashboard(tenantId)} replace />
}
