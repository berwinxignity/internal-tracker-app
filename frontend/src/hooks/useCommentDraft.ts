import type { CommentImage } from '../data/cardDetails'
import type { RichContent } from '../richContent'
import { useTenant } from './useTenant'

export interface CommentDraft {
  content?: RichContent
  image?: CommentImage
  replyTo?: number
}

// In memory only: a page reload or signing out clears it.
const drafts = new Map<string, CommentDraft>()

/**
 * A comment that is still being written, kept for each card until it is posted, so closing the card or
 * looking at Activity loses nothing.
 */
export function useCommentDraft(cardId: string) {
  const key = `${useTenant().tenantId}/${cardId}`
  return {
    read: (): CommentDraft => drafts.get(key) ?? {},
    keep: (changes: CommentDraft) => void drafts.set(key, { ...drafts.get(key), ...changes }),
    clear: () => void drafts.delete(key),
  }
}
