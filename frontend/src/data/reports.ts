import { api } from '../api'
import { toDay } from '../dates'

/** One entry of time on a card. */
export interface TimeEntry {
  boardId: string
  cardId: string
  userId: string
  minutes: number
  /** Year-month-day. */
  day: string
}

export async function readTime(): Promise<TimeEntry[]> {
  const rows = await api<(Omit<TimeEntry, 'day'> & { at: string })[]>('GET', '/workspace/reports/time')
  return rows.map(({ at, ...entry }) => ({ ...entry, day: toDay(at) }))
}
