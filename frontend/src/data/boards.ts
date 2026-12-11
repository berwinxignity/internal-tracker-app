/** Stand-in for the boards backend. Kept in memory; changes disappear on refresh. */
import { createStore } from './createStore'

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
const DEFAULT_REMINDER_DAYS = 6

type Sample = Pick<BoardRecord, 'id' | 'name' | 'color' | 'memberIds'> &
  Partial<Pick<BoardRecord, 'isStarred' | 'status' | 'description'>>

// Most recently used first.
const samples: Sample[] = [
  {
    id: 'q4-route-planning',
    name: 'Q4 Route Planning',
    color: 1,
    memberIds: ['tom', 'mei', 'ravi', 'priya'],
    isStarred: true,
    description: 'Lane changes, carrier rates and contingency routes for the peak season.',
  },
  {
    id: 'customer-onboarding',
    name: 'Customer Onboarding',
    color: 2,
    memberIds: ['mei', 'carl', 'priya'],
    isStarred: true,
    description: 'New account setup from signed contract to first shipment.',
  },
  { id: 'warehouse-ops', name: 'Warehouse Ops', color: 3, memberIds: ['tom', 'ravi', 'jae'] },
  { id: 'fleet-maintenance', name: 'Fleet Maintenance', color: 4, memberIds: ['tom', 'ravi'] },
  { id: 'it-systems', name: 'IT & Systems', color: 5, memberIds: [] },
  { id: 'compliance-2027', name: 'Compliance 2027', color: 6, memberIds: ['tom', 'mei'] },
  { id: 'peak-season-2025', name: 'Peak Season 2025', color: 7, memberIds: ['tom'], status: 'archived' },
  { id: 'office-move', name: 'Office Move', color: 7, memberIds: ['mei'], status: 'archived' },
]

/** Colours given to new boards in turn. The seventh is for archived samples only. */
const NEW_BOARD_COLORS = 6

/** Only the sample workspace has boards. */
export const boardStore = createStore<readonly BoardRecord[]>(
  samples.map((sample) => ({
    isStarred: false,
    status: 'active',
    description: '',
    created: '2026-11-29',
    background: null,
    reminderDays: DEFAULT_REMINDER_DAYS,
    ...sample,
    tenantId: '1001',
  })),
)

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
}

export type NewBoard = Pick<BoardRecord, 'name' | 'description' | 'memberIds'>

/** Returns the new board's ID. */
export async function createBoard(tenantId: string, values: NewBoard): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, 400))
  const boards = boardStore.get()
  const slug = values.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')
  const board: BoardRecord = {
    ...values,
    id: `${slug || 'board'}-${boards.length + 1}`,
    tenantId,
    created: new Date().toISOString().slice(0, 10),
    color: (boards.length % NEW_BOARD_COLORS) + 1,
    isStarred: false,
    background: null,
    status: 'active',
    reminderDays: DEFAULT_REMINDER_DAYS,
  }
  boardStore.set([board, ...boards])
  return board.id
}
