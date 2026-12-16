/** The Granola connection of the workspace and its meeting notes. The backend talks to Granola. */
import { api, ApiError } from '../api'
import { createStore } from './createStore'
export { findCardBoard as findCardBoardId } from './kanban'

export interface GranolaNote {
  id: string
  title: string
  /** ISO date and time of the meeting. */
  time: string
  /** When it ended, from the transcript. null: not known. */
  endedAt: string | null
  /** How long it took, from the transcript. */
  actualMinutes: number | null
  /** Planned length. null: the meeting was not in a calendar. */
  minutes: number | null
  attendees: readonly string[]
  /** Summary and action items, as Markdown. */
  content: string
  /** The note in Granola. Empty when not known. */
  url: string
  /** The card made from the note. */
  card: { id: string; boardId: string } | null
}

export interface Meeting {
  /** The note's ID in Granola. */
  id: string
  time: string
  /** From the transcript. null: not known. */
  endedAt: string | null
  /** From the calendar. */
  plannedMinutes: number | null
  /** Estimated from the transcript. */
  actualMinutes: number | null
  organiser: string | null
  /** The calendar event's ID. */
  eventId: string | null
  people: readonly { name: string | null; email: string }[]
  /** 'off': Granola does not allow reading transcripts. */
  transcript: 'ok' | 'none' | 'off'
  /** The transcript was too long to read in full. */
  isCut: boolean
  speakers: readonly { label: string; lines: number; seconds: number; share: number | null }[]
  lines: readonly { speaker: string; text: string }[]
}

export interface GranolaConnection {
  /** Only the end of the key is sent to the screen. */
  keyEnding: string
  connectedAt: string
  connectedBy: string
}

/** Why Granola did not answer as hoped. */
export type GranolaProblem = 'invalid_key' | 'not_allowed' | 'busy' | 'unreachable'

export interface GranolaState {
  tenantId: string
  /** false until the backend has said whether Granola is connected. */
  isKnown: boolean
  connection: GranolaConnection | null
  notes: readonly GranolaNote[]
  isReading: boolean
  problem?: GranolaProblem
}

const unknown: GranolaState = { tenantId: '', isKnown: false, connection: null, notes: [], isReading: false }

export const granolaStore = createStore<GranolaState>(unknown)

const PATH = '/workspace/integrations/granola'

const change = (changes: Partial<GranolaState>) => granolaStore.set({ ...granolaStore.get(), ...changes })

const toProblem = (error: unknown): GranolaProblem => {
  const code = error instanceof ApiError ? (error.body as { error?: string } | null)?.error : undefined
  return code === 'invalid_key' || code === 'not_allowed' || code === 'busy' ? code : 'unreachable'
}

/** The newest notes, asked from Granola now. */
export async function readNotes() {
  change({ isReading: true, problem: undefined })
  try {
    change({ notes: await api<GranolaNote[]>('GET', `${PATH}/notes`), isReading: false })
  } catch (error) {
    change({ isReading: false, problem: toProblem(error) })
  }
}

export const readMeeting = (noteId: string) => api<Meeting>('GET', `${PATH}/notes/${encodeURIComponent(noteId)}`)

/** For a request that failed. */
export const problemOf = (error: unknown) => toProblem(error)

export async function loadGranola(tenantId: string) {
  if (granolaStore.get().tenantId !== tenantId) granolaStore.set({ ...unknown, tenantId })
  try {
    const { connection } = await api<{ connection: GranolaConnection | null }>('GET', PATH)
    change({ isKnown: true, connection, ...(!connection && { notes: [], problem: undefined }) })
    if (connection) await readNotes()
  } catch {
    change({ isKnown: true, problem: 'unreachable' })
  }
}

/** undefined: connected. */
export async function connectGranola(tenantId: string, apiKey: string): Promise<GranolaProblem | undefined> {
  try {
    await api('POST', PATH, { apiKey })
  } catch (error) {
    return toProblem(error)
  }
  void loadGranola(tenantId)
}

export async function disconnectGranola() {
  await api('POST', `${PATH}/disconnect`)
  change({ connection: null, notes: [], problem: undefined })
}

export async function saveNoteCard(noteId: string, card: { id: string; boardId: string }) {
  change({ notes: granolaStore.get().notes.map((note) => (note.id === noteId ? { ...note, card } : note)) })
  await api('POST', `${PATH}/notes/${encodeURIComponent(noteId)}/card`, { cardId: card.id })
}
