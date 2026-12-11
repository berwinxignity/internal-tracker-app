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

const sample: BoardAbout = {
  purpose:
    'Plan backup freight routes for Q4 2026, so client shipments keep moving if the port strike goes ahead on 15 Dec.',
  rules: [
    'Put the lane number at the start of the card title, for example “Lane 7: Penang”.',
    'Move a card to Review once the route has a confirmed carrier.',
    'Use the Docs label for anything the client will see.',
    'Discuss in the card comments, not by email, so the history stays in one place.',
  ],
  links: [
    { name: 'Route planning sheet', address: 'sheets.halcyonfreight.com/q4-routes' },
    { name: 'Carrier contacts', address: 'drive.halcyonfreight.com/carriers' },
    { name: 'Client SLA document', address: 'docs.halcyonfreight.com/route-sla' },
  ],
  contact: 'Lena Okafor (board owner). For carrier questions, ask Mei Kwan.',
  edited: { by: 'Lena Okafor', on: '2026-12-02' },
}

const toKey = (tenantId: string, boardId: string) => `${tenantId}/${boardId}`

export const aboutStore = createStore<Readonly<Record<string, BoardAbout>>>({
  [toKey('1001', 'q4-route-planning')]: sample,
})

export const getAbout = (tenantId: string, boardId: string) => aboutStore.get()[toKey(tenantId, boardId)] ?? emptyAbout

export const setAbout = (tenantId: string, boardId: string, about: BoardAbout) =>
  aboutStore.set({ ...aboutStore.get(), [toKey(tenantId, boardId)]: about })
