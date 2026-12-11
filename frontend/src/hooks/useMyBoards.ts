import { useBoards } from './useBoards'
import { getKanban, useAllKanbans } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

/** Active boards the signed-in User was given. The backend must send only these. */
export function useMyBoards() {
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const { me, getBoardPeople } = usePeople()
  const kanbans = useAllKanbans()

  return boards
    .filter((board) => me && board.memberIds.includes(me.id))
    .map((board) => ({
      ...board,
      people: getBoardPeople(board.memberIds),
      /** Open cards assigned to the User. */
      myCards: getKanban(kanbans, tenantId, board.id).cards.filter(
        (card) => !card.closed && me && card.assigneeIds.includes(me.id),
      ).length,
    }))
}
