/** Stand-in for the backend that holds stages and cards. Kept in memory; changes disappear on refresh. */
import type { RichContent } from '../richContent'
import { toDay, todayIso } from '../dates'
import { api } from '../api'
import { MAX_CARD_TITLE } from '../validation'
import { createStore } from './createStore'

export type Priority = 'Low' | 'Medium' | 'High'

export interface Stage {
  id: string
  name: string
  /** Exactly one stage of a board is the Done stage. */
  isDone: boolean
  /** Colour 1 to 6, kept when the stage is moved. The Done stage has none. */
  tone?: number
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
  /** Time spent on it, in minutes. */
  minutes: number
  /** What the reviewer should check, and who wrote it. Missing on a card just made. */
  reviewNote?: string
  reviewBy?: string | null
  /** The line left when work was paused, with who and when. */
  stoppedNote?: string
  stoppedBy?: string | null
  stoppedAt?: string | null
  /** A request for help: none while the note is empty. helpFrom is the person asked, helpBy who asked. */
  helpNote?: string
  helpFrom?: string | null
  helpBy?: string | null
  helpTaken?: boolean
  /** The card this one is part of. */
  parentId?: string | null
}

export interface Kanban {
  stages: readonly Stage[]
  /** The order of the cards of one stage is their order in this list. */
  cards: readonly Card[]
}

/** Colour of each label: the number of a --color-client colour in colors.css. */
export const labelColors: Readonly<Record<string, number>> = { Planning: 4, Carriers: 1, Compliance: 2, Docs: 5, Risk: 6 }

const toDo: Stage = { id: 'to-do', name: 'To Do', isDone: false, tone: 1 }
const inProgress: Stage = { id: 'in-progress', name: 'In Progress', isDone: false, tone: 2 }
const done: Stage = { id: 'done', name: 'Done', isDone: true }

/** What every new board starts with. */
export const newKanban: Kanban = { stages: [toDo, inProgress, done], cards: [] }

export const toKanbanKey = (tenantId: string, boardId: string) => `${tenantId}/${boardId}`
const boardIdOf = (key: string) => key.slice(key.indexOf('/') + 1)

/** Boards that were never changed and have no cards are not in it: they use newKanban. */
export const kanbanStore = createStore<Readonly<Record<string, Kanban>>>({})

/** The backend sends moments; the screens work with days, in the chosen time zone. */
const toLocalCard = (card: Card): Card => ({ ...card, created: toDay(card.created), closed: card.closed && toDay(card.closed) })

/** The stages and cards of every board this person may open, from the backend. */
export async function reloadKanban() {
  const byBoard = await api<Record<string, Kanban>>('GET', '/workspace/kanban')
  const tenantId = kanbanTenant
  kanbanStore.set(Object.fromEntries(Object.entries(byBoard).map(([boardId, { stages, cards }]) => [toKanbanKey(tenantId(), boardId), { stages, cards: cards.map(toLocalCard) }])))
}

/** Set by sign-in: the workspace number the keys of the store start with. */
let kanbanTenant = () => ''
export const setKanbanTenant = (read: () => string) => {
  kanbanTenant = read
}
export const getKanbanTenant = () => kanbanTenant()

/** If saving a change fails, the real cards are loaded again, so the screen never keeps what was not saved. */
const resync = () => reloadKanban().catch(() => undefined)

function change(key: string, getChanges: (kanban: Kanban) => Partial<Kanban>) {
  const all = kanbanStore.get()
  const kanban = all[key] ?? newKanban
  kanbanStore.set({ ...all, [key]: { ...kanban, ...getChanges(kanban) } })
}

/** The backend gives the card its number (AL-1, AL-2...), so this waits for it. */
export async function addCard(
  key: string,
  values: Pick<Card, 'title' | 'stageId' | 'assigneeIds'> & { description?: RichContent; fromCard?: string },
): Promise<Card> {
  // The backend refuses a longer title.
  const body = { ...values, title: values.title.slice(0, MAX_CARD_TITLE) }
  const added = toLocalCard(await api<Card>('POST', `/workspace/boards/${boardIdOf(key)}/cards`, body))
  change(key, ({ cards }) => ({ cards: [...cards, added] }))
  return added
}

export function updateCard(
  key: string,
  cardId: string,
  changes: Partial<Pick<Card, 'title' | 'priority' | 'due' | 'labels' | 'assigneeIds' | 'reviewNote' | 'reviewBy'>>,
) {
  change(key, ({ cards }) => ({ cards: cards.map((item) => (item.id === cardId ? { ...item, ...changes } : item)) }))
  api('PATCH', `/workspace/cards/${cardId}`, changes).catch(resync)
}

export async function deleteCard(key: string, cardId: string) {
  await api('POST', `/workspace/cards/${cardId}/delete`)
  change(key, ({ cards }) => ({ cards: cards.filter((item) => item.id !== cardId).map((item) => (item.parentId === cardId ? { ...item, parentId: null } : item)) }))
}

export interface DeletedCard {
  id: string
  title: string
  at: string
  by: string | null
}

export const readDeletedCards = (boardId: string) => api<DeletedCard[]>('GET', `/workspace/boards/${boardId}/deleted-cards`)
export const restoreCard = (cardId: string) => api('POST', `/workspace/cards/${cardId}/restore`)

/** Changes where the screen and the backend name things differently. */
export function changeCard(key: string, cardId: string, shown: Partial<Card>, sent: object) {
  change(key, ({ cards }) => ({ cards: cards.map((item) => (item.id === cardId ? { ...item, ...shown } : item)) }))
  api('PATCH', `/workspace/cards/${cardId}`, sent).catch(resync)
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
  api('POST', `/workspace/cards/${cardId}/move`, { stageId, beforeId }).catch(resync)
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
  api('POST', `/workspace/cards/${cardId}/move-board`, { boardId: boardIdOf(toKey), stageId }).catch(resync)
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

export async function addStage(key: string, name: string) {
  const stage = await api<Stage>('POST', `/workspace/boards/${boardIdOf(key)}/stages`, { name })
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
  api('POST', `/workspace/boards/${boardIdOf(key)}/stages/${stageId}/move`, { direction }).catch(resync)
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
  api('POST', `/workspace/boards/${boardIdOf(key)}/stages/${stageId}/delete`, { targetId }).catch(resync)
}
