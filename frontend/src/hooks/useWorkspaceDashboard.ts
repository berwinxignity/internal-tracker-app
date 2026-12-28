import { getInactiveMembers } from '../data/workspaceDashboard'
import { daysBetween, todayIso } from '../dates'
import { useBoards } from './useBoards'
import { useInvitations } from './useInvitations'
import { getKanban, useAllKanbans } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

/** The numbers and lists of the dashboard, counted from the people and the cards of every active board. */
export function useWorkspaceDashboard() {
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const { members, me, activeUsers } = usePeople()
  const { pendingCount } = useInvitations()
  const kanbans = useAllKanbans()
  const today = todayIso()

  const openCards = boards.flatMap((board) => {
    const { stages, cards } = getKanban(kanbans, tenantId, board.id)
    const doneId = stages.find((stage) => stage.isDone)?.id
    return cards.filter((card) => card.stageId !== doneId).map((card) => ({ ...card, boardId: board.id }))
  })

  const myCards = openCards.filter((card) => me && card.assigneeIds.includes(me.id))

  return {
    people: {
      active: members.filter((member) => member.status === 'Active').length,
      inactive: members.filter((member) => member.status === 'Inactive').length,
      pendingInvitations: pendingCount,
      unassigned: activeUsers.filter(({ id }) => !boards.some((board) => board.memberIds.includes(id))).length,
    },
    inactiveMembers: getInactiveMembers(tenantId).filter(({ email }) => members.some((member) => member.email === email)),
    myCards,
    overdue: openCards
      .flatMap((card) => (card.due && card.due < today ? [{ ...card, daysOverdue: daysBetween(card.due, today) }] : []))
      .sort((a, b) => b.daysOverdue - a.daysOverdue),
    highPriority: openCards
      .filter((card) => card.priority === 'High')
      .map((card) => ({ ...card, assignee: members.find((member) => member.id === card.assigneeIds[0]) })),
  }
}
