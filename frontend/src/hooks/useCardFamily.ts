import * as data from '../data/kanban'
import { family as text } from '../text/family'
import { useCard } from './useCard'
import { useAddCard, useKanban } from './useKanban'
import { useTenant } from './useTenant'

/** The card a card is part of, and the cards that are part of it. */
export function useCardFamily(boardId: string, cardId: string) {
  const { tenantId } = useTenant()
  const { card, addNote } = useCard(boardId, cardId)
  const { cards, stages } = useKanban(boardId)
  const addCard = useAddCard()
  const key = data.toKanbanKey(tenantId, boardId)
  const children = cards.filter((item) => item.parentId === cardId)

  const setParent = (childId: string, parentId: string | null) => data.changeCard(key, childId, { parentId }, { parentId })

  return {
    card,
    parent: cards.find((item) => item.id === card?.parentId),
    children,
    stageName: (stageId: string) => stages.find((stage) => stage.id === stageId)?.name ?? '',
    done: children.filter((child) => stages.some((stage) => stage.id === child.stageId && stage.isDone)).length,
    /** Cards that can go under this one: on this board, in no family yet. */
    free: cards.filter((item) => item.id !== cardId && !item.parentId && !cards.some((other) => other.parentId === item.id)),
    link(childId: string) {
      setParent(childId, cardId)
      addNote(text.activity.added, childId)
    },
    unlink(childId: string) {
      setParent(childId, null)
      addNote(text.activity.removed, childId)
    },
    leaveParent() {
      addNote(text.activity.left, card?.parentId ?? '')
      setParent(cardId, null)
    },
    /** A new card in the first stage, already part of this one. Rejects when it is not saved. */
    async create(title: string) {
      const first = stages[0]
      if (!first) return
      const made = await addCard(boardId, { title, stageId: first.id, assigneeIds: [] })
      setParent(made.id, cardId)
      addNote(text.activity.added, made.id)
    },
  }
}
