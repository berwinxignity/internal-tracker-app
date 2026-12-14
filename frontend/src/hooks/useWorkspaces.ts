import { useEffect, useSyncExternalStore } from 'react'
import * as data from '../data/workspaces'
import { useAdminSession } from './useAdminSession'

export { DuplicateError } from '../data/workspaces'
export type { HistoryEntry, NewWorkspace, Workspace, WorkspaceEdit, WorkspaceStatus } from '../data/workspaces'

/** The workspace list and everything an admin can do with it. The backend records who did it. */
export function useWorkspaces() {
  const workspaces = useSyncExternalStore(data.subscribeToWorkspaces, data.getWorkspaces)
  const { session } = useAdminSession()
  const isSignedIn = session?.stage === 'signedIn'

  // Fresh list from the backend whenever a page that shows workspaces opens.
  useEffect(() => {
    if (isSignedIn) data.loadWorkspaces().catch(() => undefined)
  }, [isSignedIn])

  return {
    workspaces,
    findDuplicates: data.findDuplicates,
    createWorkspace: (values: data.NewWorkspace) => data.createWorkspace(values),
    editWorkspace: data.editWorkspace,
    resendInvitation: data.resendInvitation,
    revokeInvitation: data.revokeInvitation,
    deactivateWorkspace: data.deactivateWorkspace,
    reactivateWorkspace: data.reactivateWorkspace,
  }
}
