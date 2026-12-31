/** Stand-in for the backend that holds descriptions, comments and activity. Kept in memory. */
import { fromText, type RichContent } from '../richContent'
import { api } from '../api'
import { createStore } from './createStore'
import { getKanbanTenant } from './kanban'

export interface Author {
  name: string
  /** Number of a --color-client colour in colors.css. */
  color: number
}

/** A numbered note on a picture. */
export interface Pin {
  /** Place on the picture in percent, so it is right at any size. */
  x: number
  y: number
  note: string
}

export interface CommentImage {
  src: string
  pins: readonly Pin[]
}

export interface Comment {
  id: number
  author: Author
  time: string
  text: RichContent
  image?: CommentImage
  replyTo?: number
  isEdited?: boolean
  isDeleted?: boolean
  /** Names of people. */
  likes: readonly string[]
  /** Names of people, for each emoji. */
  reactions: Readonly<Record<string, readonly string[]>>
}

export interface ActivityEntry {
  time: string
  who: string
  action: string
  /** Shown in bold after the action. */
  result?: string
  /** A reminder is not work on the card, so it does not restart the board's reminder rule. */
  isReminder?: boolean
}

export interface Step {
  id: number
  text: string
  isDone: boolean
}

export interface CardDetails {
  description: RichContent
  steps: readonly Step[]
  /** Oldest first. */
  comments: readonly Comment[]
  /** Newest first. The last one is the creation of the card. */
  activity: readonly ActivityEntry[]
}

/** A card that nobody has written on. */
const untouched: CardDetails = { description: fromText(''), steps: [], comments: [], activity: [] }

/** ISO time of the last work on a card. Reminders are in the activity, but do not count. */
export const getLastActivity = ({ activity, comments }: CardDetails) =>
  [...activity.filter((entry) => !entry.isReminder), ...comments].map(({ time }) => time).sort().at(-1)

export const toDetailsKey = (tenantId: string, cardId: string) => `${tenantId}/${cardId}`

export const detailsStore = createStore<Readonly<Record<string, CardDetails>>>({})

export const getDetails = (key: string) => detailsStore.get()[key] ?? untouched

function change(key: string, getChanges: (details: CardDetails) => Partial<CardDetails>) {
  const details = getDetails(key)
  detailsStore.set({ ...detailsStore.get(), [key]: { ...details, ...getChanges(details) } })
}

/** The card's name in the address of a request: the key is "workspace number/AL-146". */
const cardIdOf = (key: string) => encodeURIComponent(key.slice(key.indexOf('/') + 1))
const path = (key: string, rest: string) => `/workspace/cards/${cardIdOf(key)}${rest}`

interface ServerDetails extends Omit<CardDetails, 'description'> {
  /** null: nobody wrote a description. */
  description: RichContent | null
}

/** Descriptions, steps, comments and activity of every card this person may open, from the backend. */
export async function reloadDetails() {
  const byCard = await api<Record<string, ServerDetails>>('GET', '/workspace/details')
  const tenantId = getKanbanTenant()
  detailsStore.set(
    Object.fromEntries(
      Object.entries(byCard).map(([cardId, details]) => [
        toDetailsKey(tenantId, cardId),
        { ...details, description: details.description ?? fromText('') },
      ]),
    ),
  )
}

/** The screen changes at once and the backend saves it. If saving fails, the real data is loaded again. */
const resync = () => reloadDetails().catch(() => undefined)

/** The backend writes "created the card" itself when it makes the card, so this only shows it at once. */
export function startDetails(key: string, who: string, description = untouched.description) {
  detailsStore.set({
    ...detailsStore.get(),
    [key]: { ...untouched, description, activity: [{ time: new Date().toISOString(), who, action: 'created the card' }] },
  })
}

/** Shows a line at once. The backend writes its own line for what it saves, so nothing is sent. */
export function addActivity(key: string, entry: Omit<ActivityEntry, 'time'>) {
  change(key, ({ activity }) => ({ activity: [{ ...entry, time: new Date().toISOString() }, ...activity] }))
}

/** false: not saved (a message says why), for example because someone else saved first. */
export async function setDescription(key: string, description: RichContent, previous: RichContent) {
  change(key, () => ({ description }))
  try {
    await api('PATCH', path(key, '/description'), { description, previous })
    return true
  } catch {
    await resync()
    return false
  }
}

/** The backend numbers the comment and keeps a picture, so this shows it when the backend answers. */
export async function addComment(key: string, text: RichContent, replyTo?: number, image?: CommentImage) {
  try {
    const comment = await api<Comment>('POST', path(key, '/comments'), { text, replyTo, image })
    change(key, ({ comments }) => ({ comments: [...comments, comment] }))
    return comment
  } catch {
    await resync()
    return undefined
  }
}

function changeComment(key: string, id: number, getChanges: (comment: Comment) => Partial<Comment>) {
  change(key, ({ comments }) => ({
    comments: comments.map((comment) => (comment.id === id ? { ...comment, ...getChanges(comment) } : comment)),
  }))
}

const toggle = (names: readonly string[], name: string) =>
  names.includes(name) ? names.filter((item) => item !== name) : [...names, name]

export function editComment(key: string, id: number, text: RichContent) {
  changeComment(key, id, () => ({ text, isEdited: true }))
  api('PATCH', path(key, `/comments/${id}`), { text }).catch(resync)
}

/** Keeps the place of the comment, so replies to it still make sense. */
export function deleteComment(key: string, id: number) {
  changeComment(key, id, () => ({ text: fromText(''), image: undefined, isDeleted: true, likes: [], reactions: {} }))
  api('POST', path(key, `/comments/${id}/delete`)).catch(resync)
}

export function toggleLike(key: string, id: number, name: string) {
  changeComment(key, id, ({ likes }) => ({ likes: toggle(likes, name) }))
  api('POST', path(key, `/comments/${id}/like`)).catch(resync)
}

export function toggleReaction(key: string, id: number, emoji: string, name: string) {
  changeComment(key, id, ({ reactions }) => ({
    reactions: { ...reactions, [emoji]: toggle(reactions[emoji] ?? [], name) },
  }))
  api('POST', path(key, `/comments/${id}/reaction`), { emoji }).catch(resync)
}

/** Changes a person's name in everything they wrote or liked. */
export function renamePerson(tenantId: string, oldName: string, newName: string) {
  const swap = (name: string) => (name === oldName ? newName : name)
  const rename = (details: CardDetails): CardDetails => ({
    ...details,
    activity: details.activity.map((entry) => ({ ...entry, who: swap(entry.who) })),
    comments: details.comments.map((comment) => ({
      ...comment,
      author: { ...comment.author, name: swap(comment.author.name) },
      likes: comment.likes.map(swap),
      reactions: Object.fromEntries(
        Object.entries(comment.reactions).map(([emoji, names]) => [emoji, names.map(swap)]),
      ),
    })),
  })
  detailsStore.set(
    Object.fromEntries(
      Object.entries(detailsStore.get()).map(([key, details]) => [
        key,
        key.startsWith(toDetailsKey(tenantId, '')) ? rename(details) : details,
      ]),
    ),
  )
}

/** The backend numbers the step, so this shows it when the backend answers. */
export async function addStep(key: string, text: string) {
  try {
    const step = await api<Step>('POST', path(key, '/steps'), { text })
    change(key, ({ steps }) => ({ steps: [...steps, step] }))
    return true
  } catch {
    await resync()
    return false
  }
}

export function updateStep(key: string, id: number, changes: Partial<Omit<Step, 'id'>>) {
  change(key, ({ steps }) => ({ steps: steps.map((step) => (step.id === id ? { ...step, ...changes } : step)) }))
  api('PATCH', path(key, `/steps/${id}`), changes).catch(resync)
}

export function deleteStep(key: string, id: number) {
  change(key, ({ steps }) => ({ steps: steps.filter((step) => step.id !== id) }))
  api('POST', path(key, `/steps/${id}/delete`)).catch(resync)
}
