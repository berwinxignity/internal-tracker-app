import { useNavigate } from 'react-router'
import { BoardFormDialog } from '../../components/BoardFormDialog'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { createBoard as text } from '../../text/boards'
import { tabTitle } from '../../text/common'

/** Popup shown over the board list. */
export function CreateBoardPage() {
  const navigate = useNavigate()
  const { tenantId } = useTenant()

  return (
    <>
      <title>{tabTitle(text.pageTitle)}</title>
      <BoardFormDialog
        onClose={() => navigate(paths.workspaceBoards(tenantId))}
        onSaved={(boardId) => navigate(paths.workspaceBoard(tenantId, boardId))}
      />
    </>
  )
}
