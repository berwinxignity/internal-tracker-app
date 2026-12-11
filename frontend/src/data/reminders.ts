/** Last reminder sent by hand for each card, by its details key. Kept in memory; the backend sends the emails. */
import { createStore } from './createStore'

export interface SentReminder {
  /** ISO date and time. */
  time: string
  /** Names of people. */
  to: readonly string[]
}

export const reminderStore = createStore<Readonly<Record<string, SentReminder>>>({})

export const saveReminder = (key: string, to: readonly string[]) =>
  reminderStore.set({ ...reminderStore.get(), [key]: { time: new Date().toISOString(), to } })
