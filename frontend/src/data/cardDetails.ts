/** Stand-in for the backend that holds descriptions, comments and activity. Kept in memory. */
import { fromText, type RichContent } from '../richContent'
import { createStore } from './createStore'
import { kanbanStore, type Card } from './kanban'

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

const HOUR_MS = 60 * 60 * 1000
const hoursAgo = (hours: number) => new Date(Date.now() - hours * HOUR_MS).toISOString()

const lena = { name: 'Lena Okafor', color: 8 }
const mei = { name: 'Mei Kwan', color: 7 }
const tom = { name: 'Tom Briggs', color: 3 }
const ravi = { name: 'Ravi Shah', color: 6 }

let nextCommentId = 1

function sampleComment(author: Author, hours: number, text: string, more: Partial<Comment> = {}): Comment {
  return { id: nextCommentId++, author, time: hoursAgo(hours), text: fromText(text), likes: [], reactions: {}, ...more }
}

const created: ActivityEntry = { time: hoursAgo(240), who: lena.name, action: 'created the card' }

/** A sample card that nobody has written on. */
const untouched: CardDetails = { description: fromText(''), steps: [], comments: [], activity: [created] }

const samples: Record<string, CardDetails> = {
  'HF-146': {
    description: fromText(
      'If the port workers’ strike goes ahead on 15 Dec, we need ready-to-go routes for the top 12 lanes.\n- Shortlist two alternative ports per lane\n- Confirm trucking capacity with Kestrel and Atlas\n- Draft client notice for affected shipments',
    ),
    steps: [],
    comments: [
      sampleComment(mei, 20, 'Atlas can cover lanes 3, 7 and 9 from Penang. Waiting on Kestrel for the rest.', {
        likes: [lena.name],
        reactions: { '👀': [tom.name] },
      }),
      sampleComment(tom, 3, '', {
        text: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'mention', attrs: { id: 'lena', label: lena.name } },
                {
                  type: 'text',
                  text: ' the client notice draft is in the shared drive — can you review before Friday?',
                },
              ],
            },
          ],
        },
      }),
      sampleComment(lena, 2, 'Great — please confirm Kestrel by Thursday so we can lock the routes.', {
        replyTo: 1,
        isEdited: true,
        likes: [mei.name],
      }),
      sampleComment(mei, 1, 'Kestrel confirmed lanes 1, 2 and 5. Updating the sheet now.', {
        replyTo: 3,
        reactions: { '🎉': [lena.name, tom.name] },
      }),
      sampleComment(mei, 0.6, 'Draft route map for the strike plan. I pinned the three spots I am not sure about.', {
        image: {
          src: '/samples/route-map.svg',
          pins: [
            { x: 30, y: 40, note: 'Penang: Atlas confirmed, 2 trucks a day' },
            { x: 51.9, y: 62, note: 'Port Klang is the fallback if Penang fills up. Check the cost.' },
            { x: 71.9, y: 79, note: 'Singapore lane not covered yet. Who can call Kestrel?' },
          ],
        },
      }),
    ],
    activity: [
      { time: hoursAgo(2), who: lena.name, action: 'changed priority Medium →', result: 'High' },
      { time: hoursAgo(22), who: lena.name, action: 'moved the card To Do →', result: 'In Progress' },
      { time: hoursAgo(100), who: mei.name, action: 'was assigned' },
      { time: hoursAgo(120), who: lena.name, action: 'created the card' },
    ],
  },
  'HF-128': {
    ...untouched,
    comments: [sampleComment(lena, 200, 'The broker sent the new terms. Checking them with legal.')],
  },
  'HF-149': {
    ...untouched,
    comments: [
      sampleComment(ravi, 50, 'First version is ready for review.'),
      sampleComment(lena, 26, 'Looks good. Please add the new delivery times.'),
    ],
  },
  // Without this, two cards of the sample board would have stalled.
  'HF-150': {
    ...untouched,
    activity: [{ time: hoursAgo(40), who: mei.name, action: 'changed the description' }, created],
  },
  'HF-152': { ...untouched, comments: [sampleComment(mei, 70, 'Starting with the Penang lanes.')] },
}

/** Makes the activity of a sample agree with the dates of its card. */
function withCardDates(details: CardDetails, card: Card): CardDetails {
  const atNine = (date: string) => new Date(`${date}T09:00`).toISOString()
  const finished: ActivityEntry[] = card.closed
    ? [{ time: atNine(card.closed), who: lena.name, action: 'moved the card In Progress →', result: 'Done' }]
    : []
  return {
    ...details,
    activity: [...details.activity.slice(0, -1), ...finished, { ...created, time: atNine(card.created) }],
  }
}

/** ISO time of the last work on a card. Reminders are in the activity, but do not count. */
export const getLastActivity = ({ activity, comments }: CardDetails) =>
  [...activity.filter((entry) => !entry.isReminder), ...comments].map(({ time }) => time).sort().at(-1)

export const toDetailsKey = (tenantId: string, cardId: string) => `${tenantId}/${cardId}`

export const detailsStore = createStore<Readonly<Record<string, CardDetails>>>(
  Object.fromEntries(
    Object.values(kanbanStore.get())
      .flatMap(({ cards }) => cards)
      .map((card) => [toDetailsKey('1001', card.id), withCardDates(samples[card.id] ?? untouched, card)]),
  ),
)

export const getDetails = (key: string) => detailsStore.get()[key] ?? untouched

function change(key: string, getChanges: (details: CardDetails) => Partial<CardDetails>) {
  const details = getDetails(key)
  detailsStore.set({ ...detailsStore.get(), [key]: { ...details, ...getChanges(details) } })
}

export function startDetails(key: string, who: string) {
  detailsStore.set({
    ...detailsStore.get(),
    [key]: { ...untouched, activity: [{ time: new Date().toISOString(), who, action: 'created the card' }] },
  })
}

export function addActivity(key: string, entry: Omit<ActivityEntry, 'time'>) {
  change(key, ({ activity }) => ({ activity: [{ ...entry, time: new Date().toISOString() }, ...activity] }))
}

export const setDescription = (key: string, description: RichContent) => change(key, () => ({ description }))

export function addComment(key: string, author: Author, text: RichContent, replyTo?: number, image?: CommentImage) {
  const comment: Comment = {
    id: nextCommentId++,
    author,
    time: new Date().toISOString(),
    text,
    image,
    replyTo,
    likes: [],
    reactions: {},
  }
  change(key, ({ comments }) => ({ comments: [...comments, comment] }))
}

function changeComment(key: string, id: number, getChanges: (comment: Comment) => Partial<Comment>) {
  change(key, ({ comments }) => ({
    comments: comments.map((comment) => (comment.id === id ? { ...comment, ...getChanges(comment) } : comment)),
  }))
}

const toggle = (names: readonly string[], name: string) =>
  names.includes(name) ? names.filter((item) => item !== name) : [...names, name]

export const editComment = (key: string, id: number, text: RichContent) =>
  changeComment(key, id, () => ({ text, isEdited: true }))

/** Keeps the place of the comment, so replies to it still make sense. */
export const deleteComment = (key: string, id: number) =>
  changeComment(key, id, () => ({ text: fromText(''), image: undefined, isDeleted: true, likes: [], reactions: {} }))

export const toggleLike = (key: string, id: number, name: string) =>
  changeComment(key, id, ({ likes }) => ({ likes: toggle(likes, name) }))

export const toggleReaction = (key: string, id: number, emoji: string, name: string) =>
  changeComment(key, id, ({ reactions }) => ({
    reactions: { ...reactions, [emoji]: toggle(reactions[emoji] ?? [], name) },
  }))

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

let nextStepId = 1

export const addStep = (key: string, text: string) =>
  change(key, ({ steps }) => ({ steps: [...steps, { id: nextStepId++, text, isDone: false }] }))

export const updateStep = (key: string, id: number, changes: Partial<Omit<Step, 'id'>>) =>
  change(key, ({ steps }) => ({ steps: steps.map((step) => (step.id === id ? { ...step, ...changes } : step)) }))

export const deleteStep = (key: string, id: number) =>
  change(key, ({ steps }) => ({ steps: steps.filter((step) => step.id !== id) }))
