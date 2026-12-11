/** Stand-in for the backend that talks to Granola (AI meeting notes). Kept in memory. */
import { createStore } from './createStore'
export { findCardBoard as findCardBoardId } from './kanban'

export interface GranolaNote {
  id: string
  title: string
  /** ISO date and time of the meeting. */
  time: string
  minutes: number
  attendees: readonly string[]
  /** Summary and action items. Lines starting with "- " are a list. */
  content: string
}

export interface GranolaConnection {
  tenantId: string
  /** Only the end of the key is kept for the screen. The backend stores the key encrypted. */
  keyEnding: string
  connectedAt: string
  connectedBy: string
  /** Card made from each note, by note ID. */
  cards: Readonly<Record<string, { boardId: string; cardId: string }>>
}

const HOUR_MS = 60 * 60 * 1000
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS).toISOString()

/** Sample notes that Granola would return. */
export const sampleNotes: readonly GranolaNote[] = [
  {
    id: 'note-1',
    title: 'Weekly carrier review',
    time: hoursAgo(5),
    minutes: 32,
    attendees: ['Lena Okafor', 'Mei Kwan', 'Tom Briggs'],
    content:
      'Kestrel raised fuel surcharges by 4% from January. Atlas is holding rates until March.\nAction items:\n- Ask Kestrel for a written quote\n- Compare lane 4 costs with Atlas\n- Share the summary with finance by Friday',
  },
  {
    id: 'note-2',
    title: 'Port strike contingency sync',
    time: hoursAgo(28),
    minutes: 45,
    attendees: ['Lena Okafor', 'Ravi Shah'],
    content:
      'The strike vote is on 15 Dec. Penang can take 2 extra trucks a day; Port Klang is the fallback.\nAction items:\n- Confirm trucking capacity with Kestrel\n- Draft the client notice for affected shipments',
  },
  {
    id: 'note-3',
    title: 'Atlas Logistics onboarding call',
    time: hoursAgo(74),
    minutes: 25,
    attendees: ['Mei Kwan', 'Priya Nair'],
    content:
      'Atlas signed the contract. First shipment planned for 6 Jan.\nAction items:\n- Send the welcome pack\n- Set up their portal account\n- Book the kick-off meeting',
  },
]

export const granolaStore = createStore<readonly GranolaConnection[]>([])

const wait = () => new Promise((resolve) => setTimeout(resolve, 600))
/** Sample check. The backend asks Granola whether the key works. */
const MIN_KEY_LENGTH = 12

export async function connectGranola(tenantId: string, apiKey: string, connectedBy: string) {
  await wait()
  const key = apiKey.trim()
  if (key.length < MIN_KEY_LENGTH) return false
  disconnectGranola(tenantId)
  granolaStore.set([
    ...granolaStore.get(),
    { tenantId, keyEnding: key.slice(-4), connectedAt: new Date().toISOString(), connectedBy, cards: {} },
  ])
  return true
}

export function disconnectGranola(tenantId: string) {
  granolaStore.set(granolaStore.get().filter((item) => item.tenantId !== tenantId))
}

export function saveNoteCard(tenantId: string, noteId: string, boardId: string, cardId: string) {
  granolaStore.set(
    granolaStore
      .get()
      .map((item) =>
        item.tenantId === tenantId ? { ...item, cards: { ...item.cards, [noteId]: { boardId, cardId } } } : item,
      ),
  )
}
