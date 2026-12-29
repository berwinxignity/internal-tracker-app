import { useSyncExternalStore } from 'react'
import { reloadDetails } from '../data/cardDetails'
import { kanbanStore, reloadKanban } from '../data/kanban'
import * as data from '../data/leave'
import { todayIso } from '../dates'
import { useBoards } from './useBoards'
import { getKanban, useAllKanbans } from './useKanban'
import { usePeople, type Member } from './usePeople'
import { useTenant } from './useTenant'

export type { LeaveReason } from '../data/leave'
export type LeaveValues = Pick<data.Leave, 'start' | 'end' | 'reason' | 'plan' | 'shouldGiveBack'>

/** After a change the cards may have changed hands. */
const reload = () => Promise.all([data.reloadLeave(), reloadKanban()]).then(reloadDetails)

/** Sets and ends leave. The backend hands the cards over. */
export function useLeave() {
  const { tenantId } = useTenant()
  const { getBoardPeople } = usePeople()
  const { boards } = useBoards()
  const all = useSyncExternalStore(data.leaveStore.subscribe, data.leaveStore.get)
  useAllKanbans()
  const today = todayIso()

  /** Leave that has not finished: it may start later. */
  const getLeave = (memberId: string) =>
    all.find((item) => item.tenantId === tenantId && item.memberId === memberId && item.end >= today)

  function findOpenCard(boardId: string, cardId: string) {
    const { stages, cards } = getKanban(kanbanStore.get(), tenantId, boardId)
    const doneId = stages.find((stage) => stage.isDone)?.id
    return cards.find((card) => card.id === cardId && card.stageId !== doneId)
  }

  /** The card is still open and still with the stand-in. */
  const isStillHandedOver = ({ boardId, cardId, toId }: data.Handover) =>
    findOpenCard(boardId, cardId)?.assigneeIds.includes(toId) ?? false

  return {
    getLeave,

    /** Open cards of the person, also those that were handed over, with who could do them instead. */
    getOpenCards(memberId: string) {
      const handedOver = (getLeave(memberId)?.handovers ?? []).filter(isStillHandedOver).map(({ cardId }) => cardId)
      return boards.flatMap((board) => {
        const candidates = getBoardPeople(board.memberIds).filter(({ id }) => id !== memberId)
        return getKanban(kanbanStore.get(), tenantId, board.id)
          .cards.filter(({ id, assigneeIds }) => assigneeIds.includes(memberId) || handedOver.includes(id))
          .filter(({ id }) => findOpenCard(board.id, id))
          .map((card) => ({ card, board, candidates }))
      })
    },

    /** Last day of someone's leave, if it falls in these days. */
    getOverlap(memberId: string, start: string, end: string) {
      const other = getLeave(memberId)
      return other && other.start <= end && other.end >= start ? other.end : undefined
    },

    // A failed save shows its own message; the screen then shows what is really saved.
    saveLeave: ({ id }: Member, values: LeaveValues) => void data.saveLeave(id, values).then(reload, reload),
    endLeave: (memberId: string) => void data.endLeave(memberId).then(reload, reload),
  }
}
