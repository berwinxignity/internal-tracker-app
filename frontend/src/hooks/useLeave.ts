import { useSyncExternalStore } from 'react'
import { addActivity, toDetailsKey } from '../data/cardDetails'
import { kanbanStore, toKanbanKey, updateCard } from '../data/kanban'
import { deleteLeave, leaveStore, setLeave, type Handover, type Leave } from '../data/leave'
import { addNotification } from '../data/workspaceNotifications'
import { todayIso } from '../dates'
import { formatShortDate } from '../formatDate'
import { leave as text } from '../text/leave'
import { useRecordEvent } from './useAuditLog'
import { useBoards } from './useBoards'
import { getKanban, useAllKanbans } from './useKanban'
import { usePeople, type Member } from './usePeople'
import { useTenant } from './useTenant'

export type { LeaveReason } from '../data/leave'
export type LeaveValues = Pick<Leave, 'start' | 'end' | 'reason' | 'plan' | 'shouldGiveBack'>

/** Sets and ends leave, and hands cards over. */
export function useLeave() {
  const { tenantId } = useTenant()
  const { members, me, currentPerson, getBoardPeople } = usePeople()
  const { boards } = useBoards()
  const record = useRecordEvent()
  const all = useSyncExternalStore(leaveStore.subscribe, leaveStore.get)
  useAllKanbans()
  const today = todayIso()

  /** Leave that has not finished: it may start later. */
  const getLeave = (memberId: string) =>
    all.find((item) => item.tenantId === tenantId && item.memberId === memberId && item.end >= today)

  const getName = (id: string) => members.find((member) => member.id === id)?.name ?? ''

  /** Reads the latest cards, because several can change in one go. */
  function findOpenCard(boardId: string, cardId: string) {
    const { stages, cards } = getKanban(kanbanStore.get(), tenantId, boardId)
    const doneId = stages.find((stage) => stage.isDone)?.id
    return cards.find((card) => card.id === cardId && card.stageId !== doneId)
  }

  /** The card is still open and still with the stand-in. */
  const isStillHandedOver = ({ boardId, cardId, toId }: Handover) =>
    findOpenCard(boardId, cardId)?.assigneeIds.includes(toId) ?? false

  function handOver(memberId: string, boardId: string, cardId: string, toId: string): Handover | undefined {
    const card = findOpenCard(boardId, cardId)
    if (!card?.assigneeIds.includes(memberId)) return undefined
    const wasAssigned = card.assigneeIds.includes(toId)
    updateCard(toKanbanKey(tenantId, boardId), cardId, {
      assigneeIds: wasAssigned
        ? card.assigneeIds.filter((id) => id !== memberId)
        : card.assigneeIds.map((id) => (id === memberId ? toId : id)),
    })
    addActivity(toDetailsKey(tenantId, cardId), {
      who: currentPerson.name,
      action: text.activity.handedOver(getName(memberId)),
      result: getName(toId),
    })
    record({
      name: 'Card handed over',
      id: 'card.handed_over',
      category: 'Card activity',
      target: `${cardId} · ${card.title}`,
      change: `${getName(memberId)} → ${getName(toId)}`,
    })
    if (toId === me?.id) addNotification({ tenantId, kind: 'handedOver', boardId, cardId, memberId })
    return { boardId, cardId, toId, wasAssigned }
  }

  function giveBack(memberId: string, handover: Handover) {
    const { boardId, cardId, toId, wasAssigned } = handover
    const card = findOpenCard(boardId, cardId)
    const board = boards.find(({ id }) => id === boardId)
    const canSeeBoard = board && getBoardPeople(board.memberIds).some(({ id }) => id === memberId)
    if (!card || !canSeeBoard || !isStillHandedOver(handover)) return
    const others = card.assigneeIds.filter((id) => id !== memberId && (wasAssigned || id !== toId))
    updateCard(toKanbanKey(tenantId, boardId), cardId, { assigneeIds: [...others, memberId] })
    addActivity(toDetailsKey(tenantId, cardId), {
      who: currentPerson.name,
      action: text.activity.givenBack,
      result: getName(memberId),
    })
  }

  const recordLeave = (name: string, id: string, { memberId, start, end }: Pick<Leave, 'memberId' | 'start' | 'end'>) =>
    record({
      name,
      id,
      category: 'People',
      target: getName(memberId),
      change: `${formatShortDate(start)} → ${formatShortDate(end)}`,
    })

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

    saveLeave({ id: memberId }: Member, values: LeaveValues) {
      const before = getLeave(memberId)
      const hasStarted = values.start <= today
      const kept = (before?.handovers ?? []).filter(
        (item) => hasStarted && values.plan[item.cardId] === item.toId && isStillHandedOver(item),
      )
      for (const item of before?.handovers ?? []) {
        if (!kept.includes(item)) giveBack(memberId, item)
      }
      const added = hasStarted
        ? boards.flatMap((board) =>
            Object.entries(values.plan)
              .filter(([cardId]) => !kept.some((item) => item.cardId === cardId))
              .flatMap(([cardId, toId]) => handOver(memberId, board.id, cardId, toId) ?? []),
          )
        : []
      const saved: Leave = { ...values, tenantId, memberId, handovers: [...kept, ...added] }
      setLeave(saved)
      if (before) recordLeave('Leave updated', 'member.leave_updated', saved)
      else recordLeave('Leave set', 'member.leave_set', saved)
    },

    endLeave(memberId: string) {
      const ended = getLeave(memberId)
      if (!ended) return
      if (ended.shouldGiveBack) ended.handovers.forEach((item) => giveBack(memberId, item))
      deleteLeave(tenantId, memberId)
      recordLeave('Leave ended', 'member.leave_ended', ended)
    },
  }
}
