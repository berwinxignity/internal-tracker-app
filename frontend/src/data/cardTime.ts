/** Hours spent on one card. Read from the backend each time the card is opened. */
import { api } from '../api'

export interface TimeEntry {
  id: string
  /** Who spent it. */
  name: string
  minutes: number
  note: string
  /** ISO date and time it was added. */
  at: string
  /** Own entries, and every entry for a Workspace Admin. */
  canRemove: boolean
}

const path = (cardId: string) => `/workspace/cards/${encodeURIComponent(cardId)}/time`

export const readTime = (cardId: string) =>
  api<{ entries: TimeEntry[]; runningSeconds: number | null }>('GET', path(cardId))

/** stopped: a timer that was running on another card, and the time it added there. */
export const startTimer = (cardId: string) =>
  api<{ stopped: { cardId: string; minutes: number } | null }>('POST', `${path(cardId)}/start`)

/** entry is null when less than a minute had passed. */
export const stopTimer = (cardId: string) => api<{ entry: TimeEntry | null }>('POST', `${path(cardId)}/stop`)

export const addTime = (cardId: string, minutes: number, note: string) => api<TimeEntry>('POST', path(cardId), { minutes, note })

export const removeTime = (cardId: string, id: string) => api('POST', `${path(cardId)}/${encodeURIComponent(id)}/delete`)
