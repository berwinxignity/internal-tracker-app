import { useSyncExternalStore } from 'react'
import { useParams } from 'react-router'
import { getWorkspaces, subscribeToWorkspaces } from '../data/workspaces'

/** The workspace (tenant) whose number is in the address, such as /t/1001. */
export function useTenant() {
  const { tenantId = '' } = useParams()
  const workspaces = useSyncExternalStore(subscribeToWorkspaces, getWorkspaces)
  return { tenantId, workspace: workspaces.find((item) => item.tenantId === tenantId) }
}
