/** A person's private card notes and saved replies. Read when shown, so nothing is kept for the next sign-in. */
import { api } from '../api'

export interface SavedReply {
  id: string
  name: string
  body: string
}

const notePath = (cardId: string) => `/workspace/cards/${encodeURIComponent(cardId)}/private-note`

export const readNote = (cardId: string) => api<{ note: string }>('GET', notePath(cardId))
export const writeNote = (cardId: string, note: string) => api<{ note: string }>('POST', notePath(cardId), { note })

export const readReplies = () => api<SavedReply[]>('GET', '/workspace/saved-replies')
export const addReply = (name: string, body: string) => api<SavedReply>('POST', '/workspace/saved-replies', { name, body })
export const deleteReply = (id: string) => api('POST', `/workspace/saved-replies/${id}/delete`)
