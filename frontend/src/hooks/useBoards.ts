import { useSyncExternalStore } from 'react'
import * as data from '../data/boards'
import { replaceAssignee, toKanbanKey } from '../data/kanban'
import { memberStore } from '../data/people'
import { reminderRule } from '../text/reminderRule'
import { useRecordEvent } from './useAuditLog'
import { getKanban, useAllKanbans } from './useKanban'
import { useTenant } from './useTenant'

export type { BoardBackground, NewBoard } from '../data/boards'

export interface Board extends data.BoardRecord {
  /** Number of stages, cards and cards in the Done stage. */
  stages: number
  cards: number
  doneCards: number
}

const MAX_RECENT = 4
const MAX_STARRED = 10

/** Boards of the workspace in the address. */
export function useBoards() {
  const { tenantId } = useTenant()
  const all = useSyncExternalStore(data.boardStore.subscribe, data.boardStore.get)
  const record = useRecordEvent()
  const kanbans = useAllKanbans()

  const withStatus = (status: Board['status']): Board[] =>
    all
      .filter((board) => board.tenantId === tenantId && board.status === status)
      .map((board) => {
        const { stages, cards } = getKanban(kanbans, tenantId, board.id)
        const doneId = stages.find((stage) => stage.isDone)?.id
        return {
          ...board,
          stages: stages.length,
          cards: cards.length,
          doneCards: cards.filter((card) => card.stageId === doneId).length,
        }
      })
  const boards = withStatus('active')

  const recordBoard = (name: string, id: string, target: string) =>
    record({ name, id, category: 'Boards & stages', target, change: name })

  function recordChanges(before: data.BoardRecord, { memberIds, status, reminderDays }: Parameters<typeof data.updateBoard>[2]) {
    if (status === 'archived') recordBoard('Board archived', 'board.archived', before.name)
    if (status === 'deleted') recordBoard('Board deleted', 'board.deleted', before.name)
    if (status === 'active') recordBoard('Board restored', 'board.restored', before.name)
    if (reminderDays !== undefined) {
      record({
        name: 'Reminder rule updated',
        id: 'board.reminder_rule_updated',
        category: 'Boards & stages',
        target: before.name,
        change: `${reminderRule.option(before.reminderDays)} → ${reminderRule.option(reminderDays)}`,
      })
    }
    if (!memberIds) return
    for (const { tenantId: memberTenant, id, name } of memberStore.get()) {
      const hadAccess = before.memberIds.includes(id)
      if (memberTenant !== tenantId || hadAccess === memberIds.includes(id)) continue
      record({
        name: hadAccess ? 'Board access removed' : 'Board access granted',
        id: hadAccess ? 'board_access.removed' : 'board_access.granted',
        category: 'People',
        target: `${name} → ${before.name}`,
        change: hadAccess ? 'Access removed' : 'Access granted',
      })
    }
  }

  return {
    boards,
    archived: withStatus('archived'),
    /** Starred and recent boards in the side menu. */
    starred: boards.filter((board) => board.isStarred).slice(0, MAX_STARRED),
    recent: boards.filter((board) => !board.isStarred).slice(0, MAX_RECENT),
    backgrounds: data.boardBackgrounds,
    reminderOptions: data.reminderOptions,
    createBoard: (values: data.NewBoard) => data.createBoard(tenantId, values),
    updateBoard(id: string, changes: Parameters<typeof data.updateBoard>[2]) {
      const before = all.find((board) => board.tenantId === tenantId && board.id === id)
      // People who lose access are also taken off the board's cards.
      for (const memberId of changes.memberIds ? (before?.memberIds ?? []) : []) {
        if (!changes.memberIds?.includes(memberId)) replaceAssignee(toKanbanKey(tenantId, id), memberId, null)
      }
      data.updateBoard(tenantId, id, changes)
      if (before) recordChanges(before, changes)
    },
  }
}
