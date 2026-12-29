/** The signed-in client person. The backend cookie is the sign-in itself; this is what the screens show. */
import { signOutAndLeave } from '../api'
import { createStore } from './createStore'
import { setKanbanTenant } from './kanban'
import type { Member } from './people'
import { loadWorkspaceData } from './workspaceData'
import { ensureWorkspace } from './workspaces'

export interface WorkspaceSession {
  tenantId: string
  email: string
  name: string
  workspaceName: string
  role: Member['role']
  stage: 'signedIn'
}

// After a refresh, the backend cookie signs the person in again (see useAdminSession), so nothing is kept here.
export const workspaceSession = createStore<WorkspaceSession | null>(null)

function setSession(session: WorkspaceSession | null) {
  workspaceSession.set(session)
}

export const signOut = () => signOutAndLeave()

/** The single sign-in (/login) signed a client person in: the workspace screens read them from here. */
export function adoptSignedInUser(user: { tenantRef: number; name: string; email: string; tenantName: string; isAdmin: boolean }) {
  const tenantId = String(user.tenantRef)
  ensureWorkspace(tenantId, user.tenantName)
  setKanbanTenant(() => tenantId)
  void loadWorkspaceData(user.isAdmin) // people, boards, stages and cards: the screens fill in as they arrive
  setSession({
    tenantId: String(user.tenantRef),
    email: user.email,
    name: user.name,
    workspaceName: user.tenantName,
    role: user.isAdmin ? 'Workspace Admin' : 'User',
    stage: 'signedIn',
  })
}

/** The new name, after it was saved. */
export function rename(name: string) {
  const session = workspaceSession.get()
  if (session) workspaceSession.set({ ...session, name })
}

export interface OnboardingDetails {
  workspaceName: string
  name: string
  password: string
}
