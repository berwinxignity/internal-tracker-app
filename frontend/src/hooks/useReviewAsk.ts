import { useSyncExternalStore } from 'react'
import { reviewAskStore } from '../data/reviewAsk'

/** Stages are named by each team, so a review stage is one with "Review" in its name. */
export const isReviewStage = (name = '') => /review/i.test(name)

export const askForReviewNote = (boardId: string, cardId: string) => reviewAskStore.set({ boardId, cardId })
export const stopAskingForReviewNote = () => reviewAskStore.set(null)
export const useReviewAsk = () => useSyncExternalStore(reviewAskStore.subscribe, reviewAskStore.get)
