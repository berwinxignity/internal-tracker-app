/** Stand-in for the backend that holds "About this board". Kept in memory. */
import { createStore } from './createStore'

export interface BoardAbout {
  purpose: string
  rules: readonly string[]
  links: readonly { name: string; address: string }[]
  contact: string
  /** Who changed it last, and the day (year-month-day). null: nobody wrote anything yet. */
  edited: { by: string; on: string } | null
}

const emptyAbout: BoardAbout = { purpose: '', rules: [], links: [], contact: '', edited: null }

const toKey = (tenantId: string, boardId: string) => `${tenantId}/${boardId}`

export const aboutStore = createStore<Readonly<Record<string, BoardAbout>>>({})

export const getAbout = (tenantId: string, boardId: string) => aboutStore.get()[toKey(tenantId, boardId)] ?? emptyAbout

export const setAbout = (tenantId: string, boardId: string, about: BoardAbout) =>
  aboutStore.set({ ...aboutStore.get(), [toKey(tenantId, boardId)]: about })
