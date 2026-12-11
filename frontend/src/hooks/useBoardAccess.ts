import { replaceAssignee, toKanbanKey } from '../data/kanban'
import { removeMember } from '../data/people'
import { useRecordEvent } from './useAuditLog'
import { useBoards } from './useBoards'
import { getKanban, useAllKanbans } from './useKanban'
import { usePeople, type Member } from './usePeople'
import { useTenant } from './useTenant'

/** Who can see which board, and what happens to the cards of people who leave. */
export function useBoardAccess() {
  const { tenantId } = useTenant()
  const { members } = usePeople()
  const { boards, archived, updateBoard } = useBoards()
  const record = useRecordEvent()
  const kanbans = useAllKanbans()
  const allBoards = [...boards, ...archived]

  /** Boards on which the member has cards that are not done, once for each card. */
  const getBoardsWithOpenCards = (memberId: string) =>
    allBoards.flatMap((board) => {
      const { stages, cards } = getKanban(kanbans, tenantId, board.id)
      const doneId = stages.find((stage) => stage.isDone)?.id
      return cards
        .filter((card) => card.stageId !== doneId && card.assigneeIds.includes(memberId))
        .map(() => board)
    })

  return {
    /** Archived boards are last. */
    allBoards,
    getBoardIds: (memberId: string) =>
      allBoards.filter((board) => board.memberIds.includes(memberId)).map((board) => board.id),
    setBoardIds(memberId: string, boardIds: readonly string[]) {
      for (const board of allBoards) {
        const hasAccess = board.memberIds.includes(memberId)
        if (hasAccess === boardIds.includes(board.id)) continue
        updateBoard(board.id, {
          memberIds: hasAccess ? board.memberIds.filter((id) => id !== memberId) : [...board.memberIds, memberId],
        })
      }
    },
    countOpenCards: (memberId: string) => getBoardsWithOpenCards(memberId).length,
    /** Members who can see every board on which this member has open cards. */
    getReplacements(memberId: string): Member[] {
      const needed = getBoardsWithOpenCards(memberId)
      return members.filter(
        ({ id, status, role }) =>
          id !== memberId &&
          status === 'Active' &&
          (role === 'Workspace Admin' || needed.every((board) => board.memberIds.includes(id))),
      )
    },
    /** @param replacementId Gets the open cards. null leaves them unassigned. */
    removeMember(memberId: string, replacementId: string | null) {
      for (const board of allBoards) {
        replaceAssignee(toKanbanKey(tenantId, board.id), memberId, replacementId)
        if (board.memberIds.includes(memberId)) {
          updateBoard(board.id, { memberIds: board.memberIds.filter((id) => id !== memberId) })
        }
      }
      removeMember(tenantId, memberId)
      record({
        name: 'Member removed',
        id: 'member.removed',
        category: 'People',
        target: members.find(({ id }) => id === memberId)?.name ?? '',
        change: 'Removed from the workspace',
      })
    },
  }
}
