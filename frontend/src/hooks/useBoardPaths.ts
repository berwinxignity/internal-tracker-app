import { paths } from '../paths'
import { useTenant } from './useTenant'
import { useWorkspaceSession } from './useWorkspaceAuth'

/** Boards and cards have the same screens for Workspace Admins and Users, under different addresses. */
export function useBoardPaths() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const isUser = session?.role === 'User'

  return {
    /** A User does not get the admin's controls on these screens (requirements 4.5). */
    isUser,
    boards: isUser ? paths.userBoards(tenantId) : paths.workspaceBoards(tenantId),
    board: (boardId: string) => (isUser ? paths.userBoard : paths.workspaceBoard)(tenantId, boardId),
    card: (boardId: string, cardId: string) => (isUser ? paths.userCard : paths.workspaceCard)(tenantId, boardId, cardId),
  }
}
