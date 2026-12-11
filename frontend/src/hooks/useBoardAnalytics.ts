import { useSyncExternalStore } from 'react'
import { detailsStore, getDetails, getLastActivity, toDetailsKey } from '../data/cardDetails'
import { addDays, daysBetween, todayIso, toLocalDate } from '../dates'
import { useAway } from './useAway'
import type { Board } from './useBoards'
import { useKanban, type Card } from './useKanban'
import { usePeople } from './usePeople'
import { useTenant } from './useTenant'

export type Period = '30' | '90' | 'all'
export type Health = 'onTrack' | 'atRisk' | 'stuck'

/** A card without activity for this many days has stalled. */
const STALLED_DAYS = 6
const WEEKS = 8

function getHealth(share: number): Health {
  if (share < 0.1) return 'onTrack'
  return share <= 0.25 ? 'atRisk' : 'stuck'
}

/** Days from created to closed, on average. undefined when no card is closed. */
function getAverageDays(cards: readonly Card[]) {
  const times = cards.flatMap(({ created, closed }) => (closed ? [daysBetween(created, closed)] : []))
  return times.length > 0 ? times.reduce((sum, days) => sum + days, 0) / times.length : undefined
}

/** Monday of the week of a date. */
const toMonday = (date: string) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7))

/** Numbers of one board. The backend must work them out, and only for Workspace Admins. */
export function useBoardAnalytics(board: Board, period: Period) {
  const { tenantId } = useTenant()
  const { stages, cards } = useKanban(board.id)
  const { getBoardPeople } = usePeople()
  const { getAway } = useAway()
  useSyncExternalStore(detailsStore.subscribe, detailsStore.get)
  const today = todayIso()
  const thisWeek = toMonday(today)

  const isOverdue = (card: Card) => !card.closed && card.due !== null && card.due < today
  const open = cards.filter((card) => !card.closed)
  const inPeriod = cards.filter((card) => period === 'all' || card.created > addDays(today, -Number(period)))
  const done = inPeriod.filter((card) => card.closed)
  const people = getBoardPeople(board.memberIds)

  const stalled = open
    .map((card) => {
      const last = getLastActivity(getDetails(toDetailsKey(tenantId, card.id)))
      const lastDay = last ? toLocalDate(new Date(last)) : card.created
      return { card, lastDay, days: daysBetween(lastDay, today) }
    })
    .filter(({ days }) => days >= STALLED_DAYS)
    .sort((a, b) => b.days - a.days)
  const oldest = stalled[0]
  const isReminded =
    oldest &&
    board.status === 'active' &&
    board.reminderDays > 0 &&
    oldest.days >= board.reminderDays &&
    // People on leave get no reminders.
    people.some((person) => oldest.card.assigneeIds.includes(person.id) && !getAway(person))
  const share = open.length > 0 ? stalled.length / open.length : 0

  return {
    health: {
      level: getHealth(share),
      percent: Math.round(share * 100),
      stalledCount: stalled.length,
      oldest: oldest && {
        id: oldest.card.id,
        days: oldest.days,
        /** Day of the last automatic reminder. */
        reminded: isReminded
          ? addDays(oldest.lastDay, Math.floor(oldest.days / board.reminderDays) * board.reminderDays)
          : undefined,
      },
    },
    createdCount: inPeriod.length,
    openCount: open.length,
    doneCount: done.length,
    averageDays: getAverageDays(done),
    overdueCount: open.filter(isOverdue).length,
    byStage: stages
      .filter((stage) => !stage.isDone)
      .map(({ id, name }) => ({ id, name, count: open.filter((card) => card.stageId === id).length })),
    /** Cards finished in each of the last weeks, oldest first. */
    weeks: Array.from({ length: WEEKS }, (_, index) => {
      const start = addDays(thisWeek, (index - WEEKS + 1) * 7)
      const end = addDays(start, 7)
      return { start, count: cards.filter(({ closed }) => closed && closed >= start && closed < end).length }
    }),
    /** Open cards first, then newest first. */
    timeline: inPeriod
      .map((card) => ({
        ...card,
        stage: stages.find(({ id }) => id === card.stageId)?.name ?? '',
        days: daysBetween(card.created, card.closed ?? today),
        isOverdue: isOverdue(card),
      }))
      .sort((a, b) => Number(a.closed !== null) - Number(b.closed !== null) || b.created.localeCompare(a.created)),
    members: people.map((person) => {
      const assigned = inPeriod.filter((card) => card.assigneeIds.includes(person.id))
      const completed = assigned.filter((card) => card.closed)
      return {
        person,
        away: getAway(person),
        assigned: assigned.length,
        completed: completed.length,
        open: assigned.length - completed.length,
        overdue: assigned.filter(isOverdue).length,
        /** undefined without cards. */
        percent: assigned.length > 0 ? Math.round((completed.length / assigned.length) * 100) : undefined,
        averageDays: getAverageDays(completed),
      }
    }),
  }
}

export type BoardAnalytics = ReturnType<typeof useBoardAnalytics>
