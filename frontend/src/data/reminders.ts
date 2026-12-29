/** The last reminder sent by hand for each card, from the backend, which also sends the emails. */
import { api } from '../api'
import { createStore } from './createStore'

export interface SentReminder {
  /** ISO date and time. */
  time: string
  /** Names of people. */
  to: readonly string[]
}

/** By card ID. */
export const reminderStore = createStore<Readonly<Record<string, SentReminder>>>({})

export const reloadReminders = async () => reminderStore.set(await api<Record<string, SentReminder>>('GET', '/workspace/reminders'))

export async function sendReminder(cardId: string) {
  await api('POST', `/workspace/cards/${cardId}/reminder`)
}
