/** Stand-in for the boards backend. Kept in memory; changes disappear on refresh. */
import { api } from '../api'
import { createStore } from './createStore'
import { reloadKanban } from './kanban'

export const boardBackgrounds = {
  solid: ['s1', 's2', 's3', 's4', 's5', 's6'],
  gradient: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'],
} as const

export type BoardBackground = (typeof boardBackgrounds)['solid' | 'gradient'][number]

export interface BoardRecord {
  id: string
  tenantId: string
  name: string
  description: string
  /** Users with access. Workspace Admins always have access and are not listed. */
  memberIds: readonly string[]
  /** Year-month-day. */
  created: string
  /** Number of a --color-board colour in colors.css. */
  color: number
  isStarred: boolean
  background: BoardBackground | null
  status: 'active' | 'archived' | 'deleted'
  /** Assignees get a reminder after this many days without activity. 0 is off. */
  reminderDays: number
}

/** Days a board's reminder rule can be set to. 0 is off. */
export const reminderOptions = [0, 3, 6, 10, 14] as const


export const boardStore = createStore<readonly BoardRecord[]>([])

/** The boards this person may open, from the backend. */
export async function reloadBoards() {
  boardStore.set(await api<BoardRecord[]>('GET', '/workspace/boards'))
}

/**
 * The screen changes at once, and the backend saves it. If saving fails, the real list is loaded again,
 * so the screen never keeps a change that was not saved.
 */
export function updateBoard(
  tenantId: string,
  id: string,
  changes: Partial<
    Pick<
      BoardRecord,
      'isStarred' | 'background' | 'status' | 'name' | 'description' | 'memberIds' | 'reminderDays'
    >
  >,
) {
  boardStore.set(
    boardStore
      .get()
      .map((board) => (board.tenantId === tenantId && board.id === id ? { ...board, ...changes } : board)),
  )
  api('PATCH', `/workspace/boards/${id}`, changes).catch(() => reloadBoards().catch(() => undefined))
}

export type NewBoard = Pick<BoardRecord, 'name' | 'description' | 'memberIds'>

/** Returns the new board's ID. The backend gives it its first stages, so the stages are loaded too. */
export async function createBoard(values: NewBoard): Promise<string> {
  const board = await api<BoardRecord>('POST', '/workspace/boards', values)
  boardStore.set([board, ...boardStore.get().filter((item) => item.id !== board.id)])
  await reloadKanban()
  return board.id
}
