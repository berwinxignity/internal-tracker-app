// Granola's public API (https://docs.granola.ai). Only this file talks to Granola.
import { endOf, lengthOf, summarise, type TranscriptItem } from './meeting.js'

const BASE_URL = 'https://public-api.granola.ai/v1'
/** Notes shown on the page, newest first. One list call and one call per note stay within Granola's burst limit of 25. */
const PAGE_SIZE = 20
const PARALLEL = 4

export type GranolaProblem = 'invalid_key' | 'not_allowed' | 'busy' | 'unreachable'

export class GranolaError extends Error {
  readonly problem: GranolaProblem

  constructor(problem: GranolaProblem) {
    super(`Granola: ${problem}`)
    this.problem = problem
  }
}

export const isNoteId = (value: string) => /^not_[a-zA-Z0-9]{14}$/.test(value)

interface Person {
  name: string | null
  email: string
}

interface ListedNote {
  id: string
  title: string | null
  created_at: string
  updated_at: string
}

interface FullNote extends ListedNote {
  web_url: string
  calendar_event: {
    scheduled_start_time: string | null
    scheduled_end_time: string | null
    organiser: string | null
    calendar_event_id: string | null
    invitees: { email: string }[]
  } | null
  attendees: Person[]
  owner: Person
  summary_text: string
  summary_markdown: string | null
  /** Only when asked for with include=transcript. */
  transcript?: TranscriptItem[] | null
}

export interface Note {
  id: string
  title: string
  /** When the meeting started. */
  time: string
  /** null: there is no transcript to tell it by. */
  endedAt: string | null
  /** How long it took, from the transcript. */
  actualMinutes: number | null
  /** null: the meeting was not in a calendar. */
  minutes: number | null
  attendees: string[]
  /** The summary, as Markdown. */
  content: string
  url: string
}

async function get<T>(apiKey: string, path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    throw new GranolaError('unreachable')
  }
  if (response.status === 401) throw new GranolaError('invalid_key')
  if (response.status === 403) throw new GranolaError('not_allowed')
  if (response.status === 429) throw new GranolaError('busy')
  if (!response.ok) throw new GranolaError('unreachable')
  return (await response.json()) as T
}

/** Throws a GranolaError when the key does not work. */
export async function checkKey(apiKey: string): Promise<void> {
  await get(apiKey, '/notes?page_size=1')
}

const toNote = (note: FullNote): Note => {
  const start = note.calendar_event?.scheduled_start_time
  const end = note.calendar_event?.scheduled_end_time
  return {
    id: note.id,
    title: note.title ?? 'Untitled meeting',
    time: start ?? note.created_at,
    endedAt: endOf(note.transcript ?? []),
    actualMinutes: lengthOf(note.transcript ?? []),
    minutes: start && end ? Math.round((Date.parse(end) - Date.parse(start)) / 60_000) : null,
    attendees: note.attendees.map((person) => person.name ?? person.email),
    content: note.summary_markdown ?? note.summary_text,
    url: /^https:\/\//.test(note.web_url) ? note.web_url : '',
  }
}

/** A note that has not changed is not asked for again. */
const cache = new Map<string, { updatedAt: string; note: Note }>()
const MAX_CACHED = 500

/** @param workspace Keeps the cached notes of one workspace apart from those of another. */
export async function listNotes(apiKey: string, workspace: string): Promise<Note[]> {
  const { notes } = await get<{ notes: ListedNote[] }>(apiKey, `/notes?page_size=${PAGE_SIZE}`)

  async function read(listed: ListedNote): Promise<Note> {
    const key = `${workspace}:${listed.id}`
    const known = cache.get(key)
    if (known?.updatedAt === listed.updated_at) return known.note
    try {
      // The transcript comes along to tell when the meeting ended. A very long one is refused: read without it.
      const path = `/notes/${encodeURIComponent(listed.id)}`
      const note = toNote(
        await get<FullNote>(apiKey, `${path}?include=transcript`).catch((error: unknown) => {
          if (error instanceof GranolaError && error.problem === 'unreachable') return get<FullNote>(apiKey, path)
          throw error
        }),
      )
      if (cache.size >= MAX_CACHED) cache.clear()
      cache.set(key, { updatedAt: listed.updated_at, note })
      return note
    } catch {
      // Shown without its summary this time; the next refresh asks again.
      return { id: listed.id, title: listed.title ?? 'Untitled meeting', time: listed.created_at, endedAt: null, actualMinutes: null, minutes: null, attendees: [], content: '', url: '' }
    }
  }

  const result: Note[] = []
  for (let start = 0; start < notes.length; start += PARALLEL) {
    result.push(...(await Promise.all(notes.slice(start, start + PARALLEL).map(read))))
  }
  return result
}

/** A meeting with 100 lines a page: 20 pages is several hours, and stays within Granola's rate limit. */
const MAX_PAGES = 20

async function readTranscript(apiKey: string, noteId: string) {
  const items: TranscriptItem[] = []
  let cursor: string | null = null
  for (let page = 0; page < MAX_PAGES; page++) {
    const after: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
    const found: { transcript: TranscriptItem[]; hasMore: boolean; cursor: string | null } = await get(
      apiKey,
      `/notes/${encodeURIComponent(noteId)}/transcript?page_size=100${after}`,
    )
    items.push(...found.transcript)
    cursor = found.hasMore ? found.cursor : null
    if (!cursor) return { items, isCut: false }
  }
  return { items, isCut: true }
}

/** Everything about one meeting. Read from Granola each time; nothing of it is stored. */
export async function readMeeting(apiKey: string, noteId: string) {
  const note = await get<FullNote>(apiKey, `/notes/${encodeURIComponent(noteId)}`)
  let transcript: 'ok' | 'none' | 'off' = 'ok'
  let read: { items: TranscriptItem[]; isCut: boolean } = { items: [], isCut: false }
  try {
    read = await readTranscript(apiKey, noteId)
    if (read.items.length === 0) transcript = 'none'
  } catch (error) {
    // 403 on the transcript only: a Granola workspace admin turned transcripts off for the API.
    if (!(error instanceof GranolaError) || (error.problem !== 'not_allowed' && error.problem !== 'unreachable')) throw error
    transcript = error.problem === 'not_allowed' ? 'off' : 'none'
  }

  // Attendees have names; people who were only invited are added by their email.
  const people = new Map(note.attendees.map((person) => [person.email.toLowerCase(), { name: person.name, email: person.email }]))
  for (const { email } of note.calendar_event?.invitees ?? []) {
    if (!people.has(email.toLowerCase())) people.set(email.toLowerCase(), { name: null, email })
  }
  const { time, minutes } = toNote(note)

  return {
    id: note.id,
    time,
    plannedMinutes: minutes,
    organiser: note.calendar_event?.organiser ?? null,
    eventId: note.calendar_event?.calendar_event_id ?? null,
    people: [...people.values()],
    transcript,
    isCut: read.isCut,
    ...summarise(read.items),
  }
}

/** The newest meetings created after a moment, for the automatic suggestions. */
export async function listNewNotes(apiKey: string, since: string): Promise<{ id: string; title: string }[]> {
  const { notes } = await get<{ notes: ListedNote[] }>(apiKey, `/notes?page_size=30&created_after=${encodeURIComponent(since)}`)
  return notes.map((note) => ({ id: note.id, title: note.title ?? 'Untitled meeting' }))
}

/** What the AI reads of one meeting. */
export async function readForAnalysis(apiKey: string, noteId: string) {
  const note = await get<FullNote>(apiKey, `/notes/${encodeURIComponent(noteId)}`)
  let items: TranscriptItem[] = []
  try {
    items = (await readTranscript(apiKey, noteId)).items
  } catch (error) {
    // Transcripts switched off or deleted: the notes are still worth reading.
    if (!(error instanceof GranolaError) || (error.problem !== 'not_allowed' && error.problem !== 'unreachable')) throw error
  }
  const { title, time, content } = toNote(note)
  return {
    title,
    time,
    endedAt: endOf(items),
    notes: content,
    people: note.attendees.map((person) => ({ name: person.name, email: person.email })),
    lines: summarise(items).lines,
  }
}
