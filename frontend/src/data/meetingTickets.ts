/** Meetings read by the AI and the tickets it suggests. The backend does the reading. */
import { api } from '../api'
import { createStore } from './createStore'

export type Warning = 'no_owner' | 'no_board' | 'no_evidence' | 'speaker_unknown' | 'may_exist'
export type TicketType = 'bug' | 'feature' | 'improvement' | 'feedback' | 'support' | 'task'

export interface Suggestion {
  id: string
  title: string
  description: string
  type: TicketType
  priority: 'Low' | 'Medium' | 'High'
  /** Year-month-day. */
  due: string | null
  ownerId: string | null
  /** As said in the meeting. */
  ownerName: string
  boardId: string | null
  /** An open card that seems to be about the same work. */
  existingCard: string | null
  quotes: readonly { speaker: string; text: string }[]
  warnings: readonly Warning[]
  status: 'pending' | 'approved' | 'rejected'
  /** The card it became. */
  card: string | null
  cardBoardId: string | null
}

export interface ReadMeeting {
  noteId: string
  title: string
  status: 'queued' | 'processing' | 'done' | 'failed'
  /** Why it failed. */
  error: string
  summary: string
  decisions: readonly string[]
  questions: readonly string[]
  suggestions: readonly Suggestion[]
}

export interface MeetingTickets {
  auto: boolean
  /** false: the AI has no key or sign-in, so automatic reading cannot be switched on. */
  aiReady: boolean
  since: string | null
  lastCheckedAt: string | null
  lastError: string | null
  hasWebhookSecret: boolean
  webhookPath: string
  meetings: readonly ReadMeeting[]
}

export const meetingTicketStore = createStore<MeetingTickets | null>(null)

const PATH = '/workspace/meeting-tickets'

export const loadMeetingTickets = async () => meetingTicketStore.set(await api<MeetingTickets>('GET', PATH))

const thenReload = async (request: Promise<unknown>) => {
  await request
  await loadMeetingTickets()
}

export const saveMeetingSettings = (changes: { auto?: boolean; webhookSecret?: string }) => thenReload(api('POST', `${PATH}/settings`, changes))

export const analyseMeeting = (noteId: string) => thenReload(api('POST', `${PATH}/analyse`, { noteId }))

export const decideSuggestion = (id: string, decision: 'approved' | 'rejected', cardId?: string) =>
  thenReload(api('POST', `${PATH}/suggestions/${id}/decide`, { decision, cardId }))
