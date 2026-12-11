/** Stand-in for the backend that holds stages and cards. Kept in memory; changes disappear on refresh. */
import { addDays, todayIso } from '../dates'
import { createStore } from './createStore'

export type Priority = 'Low' | 'Medium' | 'High'

export interface Stage {
  id: string
  name: string
  /** Exactly one stage of a board is the Done stage. */
  isDone: boolean
}

export interface Card {
  id: string
  title: string
  stageId: string
  priority: Priority
  labels: readonly string[]
  /** Year-month-day. */
  due: string | null
  assigneeIds: readonly string[]
  /** Year-month-day. */
  created: string
  /** Day it was moved to Done, year-month-day. null when it is open. */
  closed: string | null
}

export interface Kanban {
  stages: readonly Stage[]
  /** The order of the cards of one stage is their order in this list. */
  cards: readonly Card[]
}

/** Colour of each label: the number of a --color-client colour in colors.css. */
export const labelColors: Readonly<Record<string, number>> = { Planning: 4, Carriers: 1, Compliance: 2, Docs: 5, Risk: 6 }

const toDo: Stage = { id: 'to-do', name: 'To Do', isDone: false }
const inProgress: Stage = { id: 'in-progress', name: 'In Progress', isDone: false }
const review: Stage = { id: 'review', name: 'Review', isDone: false }
const done: Stage = { id: 'done', name: 'Done', isDone: true }

/** What every new board starts with. */
export const newKanban: Kanban = { stages: [toDo, inProgress, done], cards: [] }

/** Due dates are days from today, so the samples are always overdue or not in the same way. */
function card(
  id: number,
  title: string,
  { id: stageId }: Stage,
  priority: Priority,
  dueInDays: number | null,
  assigneeIds: string[],
  ...labels: string[]
): Card {
  const today = todayIso()
  // Samples with higher numbers are newer. Finished ones took at least ten days and were closed on their due date.
  const age = Math.max(160 - id, stageId === done.id ? 10 - (dueInDays ?? 0) : 1)
  return {
    id: `HF-${id}`,
    title,
    stageId,
    priority,
    labels,
    due: dueInDays === null ? null : addDays(today, dueInDays),
    assigneeIds,
    created: addDays(today, -age),
    closed: stageId === done.id ? addDays(today, dueInDays ?? 0) : null,
  }
}

const samples: Record<string, Kanban> = {
  'q4-route-planning': {
    stages: [toDo, inProgress, review, done],
    cards: [
      card(152, 'Map alternative lanes for Malaysia corridor', toDo, 'Medium', 10, ['mei', 'priya'], 'Planning'),
      card(155, 'Collect fuel surcharge quotes from 3 carriers', toDo, 'Low', 16, ['mei'], 'Carriers'),
      card(158, 'Draft peak-week staffing plan', toDo, 'Medium', null, ['priya']),
      card(128, 'Renew customs broker contract', inProgress, 'High', -4, ['lena'], 'Compliance'),
      card(146, 'Port strike contingency routes', inProgress, 'High', 7, ['lena', 'mei'], 'Planning', 'Risk'),
      card(150, 'Q4 carrier rate review', inProgress, 'Medium', -1, ['mei'], 'Carriers'),
      card(149, 'Update route SLA document for clients', review, 'Medium', 3, ['ravi'], 'Docs'),
      card(142, 'Route audit Q4', done, 'Medium', -7, ['lena'], 'Planning'),
      card(137, 'Sign Kuala Lumpur cross-dock agreement', done, 'High', -12, ['mei', 'tom'], 'Carriers'),
    ],
  },
  'customer-onboarding': {
    stages: newKanban.stages,
    cards: [
      card(153, 'Send welcome pack to Orion Foods', toDo, 'Medium', 6, ['mei', 'priya']),
      card(144, 'Onboard Atlas Retail account', inProgress, 'High', 4, ['mei'], 'Planning'),
      card(136, 'Set up Vega Parts portal', done, 'Medium', -9, ['mei'], 'Docs'),
    ],
  },
  'warehouse-ops': {
    stages: [toDo, inProgress, review, done],
    cards: [
      card(156, 'Relabel cold storage racks', toDo, 'Medium', 8, ['ravi']),
      card(151, 'Count safety stock', toDo, 'Low', null, ['jae']),
      card(141, 'Fix pallet scanner firmware', inProgress, 'High', -2, ['tom']),
      card(139, 'Repair loading dock 3', done, 'Medium', -6, ['ravi']),
    ],
  },
  'fleet-maintenance': {
    stages: newKanban.stages,
    cards: [
      card(154, 'Replace brake sensors on truck 12', toDo, 'Medium', 6, ['tom']),
      card(147, 'Book annual inspection', inProgress, 'Medium', 12, ['ravi'], 'Compliance'),
      card(131, 'Fit winter tyres', done, 'Low', -15, ['tom']),
    ],
  },
  'it-systems': {
    stages: newKanban.stages,
    cards: [
      card(148, 'Reset scanner passwords', toDo, 'Medium', 5, ['lena']),
      card(130, 'Move file server', done, 'Medium', -20, ['ana']),
    ],
  },
  'compliance-2027': {
    stages: newKanban.stages,
    cards: [
      card(157, 'Submit customs audit documents', toDo, 'High', 9, ['lena'], 'Compliance'),
      card(143, 'Renew safety certificates', inProgress, 'Medium', 14, ['mei'], 'Compliance'),
    ],
  },
  'peak-season-2025': {
    stages: newKanban.stages,
    cards: [card(64, 'Close out peak season report', done, 'Medium', -300, ['tom'])],
  },
  'office-move': { stages: newKanban.stages, cards: [card(51, 'Hand back old office keys', done, 'Low', -320, ['mei'])] },
}

export const toKanbanKey = (tenantId: string, boardId: string) => `${tenantId}/${boardId}`

/** Boards that were never changed and have no samples are not in it: they use newKanban. */
export const kanbanStore = createStore<Readonly<Record<string, Kanban>>>(
  Object.fromEntries(Object.entries(samples).map(([boardId, kanban]) => [toKanbanKey('1001', boardId), kanban])),
)

function change(key: string, getChanges: (kanban: Kanban) => Partial<Kanban>) {
  const all = kanbanStore.get()
  const kanban = all[key] ?? newKanban
  kanbanStore.set({ ...all, [key]: { ...kanban, ...getChanges(kanban) } })
}

/** Card numbers are never used twice. */
let nextCardNumber = 160

export function addCard(key: string, prefix: string, values: Pick<Card, 'title' | 'stageId' | 'assigneeIds'>): Card {
  const added: Card = {
    ...values,
    id: `${prefix}-${nextCardNumber}`,
    priority: 'Medium',
    labels: [],
    due: null,
    created: todayIso(),
    closed: null,
  }
  nextCardNumber += 1
  change(key, ({ stages, cards }) => ({ cards: [...cards, putInStage(added, added.stageId, stages)] }))
  return added
}

export function updateCard(
  key: string,
  cardId: string,
  changes: Partial<Pick<Card, 'title' | 'priority' | 'due' | 'labels' | 'assigneeIds'>>,
) {
  change(key, ({ cards }) => ({ cards: cards.map((item) => (item.id === cardId ? { ...item, ...changes } : item)) }))
}

/** Remembers the day a card was finished, and forgets it when the card is opened again. */
function putInStage(item: Card, stageId: string, stages: readonly Stage[]): Card {
  const isDone = stages.some((stage) => stage.id === stageId && stage.isDone)
  return { ...item, stageId, closed: isDone ? (item.closed ?? todayIso()) : null }
}

/** @param beforeId The card it goes above. null puts it at the end of the stage. */
export function moveCard(key: string, cardId: string, stageId: string, beforeId: string | null) {
  if (cardId === beforeId) return
  change(key, ({ stages, cards }) => {
    const moved = cards.find((item) => item.id === cardId)
    if (!moved) return {}
    const others = cards.filter((item) => item.id !== cardId)
    const index = others.findIndex((item) => item.id === beforeId)
    return { cards: others.toSpliced(index < 0 ? others.length : index, 0, putInStage(moved, stageId, stages)) }
  })
}

/**
 * Takes a card off one board and puts it at the end of a stage of another board.
 * Comments, steps and activity stay with the card: they are kept by card ID.
 */
export function moveCardToBoard(fromKey: string, toKey: string, cardId: string, stageId: string, assigneeIds: readonly string[]) {
  const moved = (kanbanStore.get()[fromKey] ?? newKanban).cards.find((item) => item.id === cardId)
  if (!moved || fromKey === toKey) return
  change(fromKey, ({ cards }) => ({ cards: cards.filter((item) => item.id !== cardId) }))
  change(toKey, ({ stages, cards }) => ({ cards: [...cards, putInStage({ ...moved, assigneeIds }, stageId, stages)] }))
}

/** The board a card is on now, for links saved before it was moved. */
export function findCardBoard(tenantId: string, cardId: string) {
  const found = Object.entries(kanbanStore.get()).find(
    ([key, kanban]) => key.startsWith(`${tenantId}/`) && kanban.cards.some((item) => item.id === cardId),
  )
  return found?.[0].slice(tenantId.length + 1)
}

/** @param replacementId Gets the cards that are not done. null gives them to nobody. */
export function replaceAssignee(key: string, memberId: string, replacementId: string | null) {
  change(key, ({ stages, cards }) => {
    const doneId = stages.find((stage) => stage.isDone)?.id
    return {
      cards: cards.map((item) => {
        if (!item.assigneeIds.includes(memberId)) return item
        const others = item.assigneeIds.filter((id) => id !== memberId && id !== replacementId)
        const isOpen = item.stageId !== doneId
        return { ...item, assigneeIds: replacementId && isOpen ? [...others, replacementId] : others }
      }),
    }
  })
}

let nextStageNumber = 1

export function addStage(key: string, name: string) {
  const stage: Stage = { id: `stage-${nextStageNumber}`, name, isDone: false }
  nextStageNumber += 1
  change(key, ({ stages }) => ({ stages: [...stages, stage] }))
}

export function moveStage(key: string, stageId: string, direction: -1 | 1) {
  change(key, ({ stages }) => {
    const from = stages.findIndex((stage) => stage.id === stageId)
    const stage = stages[from]
    const to = from + direction
    if (!stage || to < 0 || to >= stages.length) return {}
    return { stages: stages.toSpliced(from, 1).toSpliced(to, 0, stage) }
  })
}

/** Moves the cards of the stage to another one, then deletes it. */
export function deleteStage(key: string, stageId: string, targetId: string) {
  change(key, ({ stages, cards }) => ({
    stages: stages.filter((stage) => stage.id !== stageId),
    cards: [
      ...cards.filter((item) => item.stageId !== stageId),
      ...cards.filter((item) => item.stageId === stageId).map((item) => putInStage(item, targetId, stages)),
    ],
  }))
}
