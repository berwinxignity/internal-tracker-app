import { useEffect, useState } from 'react'
import { reloadDetails } from '../data/cardDetails'
import * as data from '../data/kanban'
import { useTenant } from './useTenant'

export function useDeleteCard(boardId: string) {
  const { tenantId } = useTenant()
  return (cardId: string) => data.deleteCard(data.toKanbanKey(tenantId, boardId), cardId)
}

/** The deleted cards of a board; undefined until the backend has answered. */
export function useDeletedCards(boardId: string) {
  const [cards, setCards] = useState<readonly data.DeletedCard[]>()
  const [isFailed, setIsFailed] = useState(false)
  useEffect(() => {
    data.readDeletedCards(boardId).then(setCards, () => setIsFailed(true))
  }, [boardId])

  return {
    cards,
    isFailed,
    async restore(cardId: string) {
      await data.restoreCard(cardId)
      setCards((list) => list?.filter((card) => card.id !== cardId))
      await Promise.all([data.reloadKanban(), reloadDetails()])
    },
  }
}
