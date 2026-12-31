/** The card that was just put into review, so the screen can ask what to check. */
import { createStore } from './createStore'

export interface ReviewAsk {
  boardId: string
  cardId: string
}

export const reviewAskStore = createStore<ReviewAsk | null>(null)
