import { useSyncExternalStore } from 'react'
import * as data from '../data/workspaces'
import { useAdminSession } from './useAdminSession'

export type { HistoryEntry, NewWorkspace, Workspace, WorkspaceEdit, WorkspaceStatus } from '../data/workspaces'

/** The workspace list and everything an admin can do with it, recorded under the signed-in admin's name. */
export function useWorkspaces() {
  const workspaces = useSyncExternalStore(data.subscribeToWorkspaces, data.getWorkspaces)
  const by = useAdminSession().session?.name ?? ''

  return {
    workspaces,
    findDuplicates: data.findDuplicates,
    createWorkspace: (values: data.NewWorkspace) => data.createWorkspace(values, by),
    editWorkspace: (id: string, values: data.WorkspaceEdit) => data.editWorkspace(id, values, by),
    resendInvitation: (id: string) => data.resendInvitation(id, by),
    revokeInvitation: (id: string) => data.revokeInvitation(id, by),
    deactivateWorkspace: (id: string, reason: string) => data.deactivateWorkspace(id, reason, by),
    reactivateWorkspace: (id: string) => data.reactivateWorkspace(id, by),
  }
}
