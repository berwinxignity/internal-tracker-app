import { useSyncExternalStore } from 'react'
import { addActivity, startDetails, toDetailsKey } from '../data/cardDetails'
import * as data from '../data/kanban'
import { fromText, type RichContent } from '../richContent'
import { useRecordEvent } from './useAuditLog'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'
import { askForReviewNote, isReviewStage } from './useReviewAsk'

export type { Card, Priority, Stage } from '../data/kanban'

export const useAllKanbans = () => useSyncExternalStore(data.kanbanStore.subscribe, data.kanbanStore.get)

export const getKanban = (all: ReturnType<typeof useAllKanbans>, tenantId: string, boardId: string) =>
  all[data.toKanbanKey(tenantId, boardId)] ?? data.newKanban

type NewCard = Pick<data.Card, 'title' | 'stageId' | 'assigneeIds'> & { fromCard?: string }

/** Adds a card to any board of the workspace, and records it. */
export function useAddCard() {
  const { tenantId } = useTenant()
  const { currentPerson } = usePeople()
  const record = useRecordEvent()

  return async (boardId: string, values: NewCard, description: string | RichContent = '') => {
    const key = data.toKanbanKey(tenantId, boardId)
    const content = typeof description === 'string' ? (description ? fromText(description) : undefined) : description
    const card = await data.addCard(key, { ...values, description: content }) // the backend names it, such as AL-146
    startDetails(toDetailsKey(tenantId, card.id), currentPerson.name, content)
    const { stages } = getKanban(data.kanbanStore.get(), tenantId, boardId)
    const stage = stages.find(({ id }) => id === card.stageId)?.name ?? ''
    record({
      name: 'Card created',
      id: 'card.created',
      category: 'Card activity',
      target: `${card.id} · ${card.title}`,
      change: `Added to ${stage}`,
    })
    return card
  }
}

/** The board a card is on now. Saved links (notifications, leave) keep the board the card was on then. */
export function useCardBoard(cardId: string) {
  const { tenantId } = useTenant()
  useAllKanbans()
  return data.findCardBoard(tenantId, cardId)
}

interface MoveTarget {
  id: string
  name: string
  memberIds: readonly string[]
}

/** Moves a card to another board. Assignees without access to that board are taken off the card. */
export function useMoveCardToBoard() {
  const { tenantId } = useTenant()
  const { currentPerson } = usePeople()
  const record = useRecordEvent()

  return (card: data.Card, from: MoveTarget, to: MoveTarget, stageId: string) => {
    const assigneeIds = card.assigneeIds.filter((id) => to.memberIds.includes(id))
    const stage = getKanban(data.kanbanStore.get(), tenantId, to.id).stages.find(({ id }) => id === stageId)?.name ?? ''
    data.moveCardToBoard(data.toKanbanKey(tenantId, from.id), data.toKanbanKey(tenantId, to.id), card.id, stageId, assigneeIds)
    addActivity(toDetailsKey(tenantId, card.id), {
      who: currentPerson.name,
      action: `moved the card from ${from.name} to`,
      result: `${to.name} · ${stage}`,
    })
    record({
      name: 'Card moved to another board',
      id: 'card.moved_board',
      category: 'Card activity',
      target: `${card.id} · ${card.title}`,
      change: `${from.name} → ${to.name} · ${stage}`,
    })
  }
}

/** Stages and cards of one board. */
export function useKanban(boardId: string) {
  const { tenantId } = useTenant()
  const { stages, cards } = getKanban(useAllKanbans(), tenantId, boardId)
  const { currentPerson } = usePeople()
  const addCardTo = useAddCard()
  const key = data.toKanbanKey(tenantId, boardId)

  return {
    stages,
    cards,
    labelColors: data.labelColors,
    addCard: (values: NewCard, description?: string | RichContent) =>
      addCardTo(boardId, values, description),
    updateCard: (cardId: string, changes: Parameters<typeof data.updateCard>[2]) =>
      data.updateCard(key, cardId, changes),
    moveCard(cardId: string, stageId: string, beforeId: string | null) {
      const getStage = (id?: string) => stages.find((stage) => stage.id === id)?.name ?? ''
      const from = cards.find((card) => card.id === cardId)?.stageId
      data.moveCard(key, cardId, stageId, beforeId)
      if (from === stageId) return
      addActivity(toDetailsKey(tenantId, cardId), {
        who: currentPerson.name,
        action: `moved the card ${getStage(from)} →`,
        result: getStage(stageId),
      })
      if (isReviewStage(getStage(stageId))) askForReviewNote(boardId, cardId)
    },
    addStage: (name: string) => data.addStage(key, name),
    moveStage: (stageId: string, direction: -1 | 1) => data.moveStage(key, stageId, direction),
    deleteStage: (stageId: string, targetId: string) => data.deleteStage(key, stageId, targetId),
  }
}
