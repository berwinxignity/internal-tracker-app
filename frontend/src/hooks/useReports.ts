import { useEffect, useState } from 'react'
import { addDays, daysBetween, todayIso } from '../dates'
import { changeCard, toKanbanKey } from '../data/kanban'
import * as data from '../data/reports'
import { useBoards, type Board } from './useBoards'
import { getKanban, useAllKanbans, type Card } from './useKanban'
import { usePeople, type Member } from './usePeople'
import { useTenant } from './useTenant'

export type TimeEntry = data.TimeEntry

export interface ReportCard extends Card {
  board: Board
  isDone: boolean
}

/** Cards of every board that is not deleted, the time logged on them, and the people. */
export function useReports() {
  const { tenantId } = useTenant()
  const { boards, archived } = useBoards()
  const kanbans = useAllKanbans()
  const { members } = usePeople()
  const [time, setTime] = useState<readonly TimeEntry[]>()
  const [isFailed, setIsFailed] = useState(false)
  useEffect(() => {
    data.readTime().then(setTime, () => setIsFailed(true))
  }, [])

  const all = [...boards, ...archived]
  const cards: ReportCard[] = all.flatMap((board) => {
    const kanban = getKanban(kanbans, tenantId, board.id)
    const done = kanban.stages.find((stage) => stage.isDone)?.id
    return kanban.cards.map((card) => ({ ...card, board, isDone: card.stageId === done }))
  })

  return {
    boards: all,
    cards,
    time,
    isFailed,
    members,
    /** Hands an open card from one person to another. */
    giveCard(card: ReportCard, from: Member, to: Member) {
      const assigneeIds = [...card.assigneeIds.filter((id) => id !== from.id && id !== to.id), to.id]
      changeCard(toKanbanKey(tenantId, card.board.id), card.id, { assigneeIds }, { assigneeIds })
    },
  }
}

export interface Period {
  from: string
  to: string
}

/** The last `days` days, and the same number of days before them. */
export function twoPeriods(days: number): [Period, Period] {
  const today = todayIso()
  const from = addDays(today, 1 - days)
  return [
    { from, to: today },
    { from: addDays(from, -days), to: addDays(from, -1) },
  ]
}

const within = (day: string | null, { from, to }: Period) => day !== null && day >= from && day <= to
const sum = (entries: readonly TimeEntry[]) => entries.reduce((total, entry) => total + entry.minutes, 0)

/** What happened in a period. Late cards are those late on its last day. */
export function periodNumbers(cards: readonly ReportCard[], time: readonly TimeEntry[], period: Period) {
  const finished = cards.filter((card) => within(card.closed, period))
  return {
    created: cards.filter((card) => within(card.created, period)).length,
    finished: finished.length,
    hours: Math.round(sum(time.filter((entry) => within(entry.day, period))) / 6) / 10,
    late: cards.filter((card) => card.due && card.due < period.to && card.created <= period.to && (!card.closed || card.closed > period.to)).length,
    days: finished.length
      ? Math.round((finished.reduce((total, card) => total + daysBetween(card.created, card.closed ?? card.created), 0) / finished.length) * 10) / 10
      : null,
  }
}

/** A year of the whole team, or of one person (their cards and their time). */
export function yearNumbers(cards: readonly ReportCard[], time: readonly TimeEntry[], year: string, userId: string) {
  const finished = cards.filter((card) => card.closed?.startsWith(year) && (!userId || card.assigneeIds.includes(userId)))
  const logged = time.filter((entry) => entry.day.startsWith(year) && (!userId || entry.userId === userId))
  const days = [...new Set([...finished.map((card) => card.closed ?? ''), ...logged.map((entry) => entry.day)])].sort()
  let streak = 0
  let run = 0
  days.forEach((day, index) => {
    run = index && addDays(days[index - 1] ?? day, 1) === day ? run + 1 : 1
    streak = Math.max(streak, run)
  })
  return {
    finished: finished.length,
    minutes: sum(logged),
    boards: new Set([...finished.map((card) => card.board.id), ...logged.map((entry) => entry.boardId)]).size,
    streak,
    months: Array.from({ length: 12 }, (_, month) => finished.filter((card) => Number(card.closed?.slice(5, 7)) === month + 1).length),
    people: [...new Set(logged.map((entry) => entry.userId))]
      .map((id) => ({ id, minutes: sum(logged.filter((entry) => entry.userId === id)) }))
      .sort((a, b) => b.minutes - a.minutes),
  }
}

const rank = { Low: 0, Medium: 1, High: 2 }

export interface Move {
  card: ReportCard
  from: Member
  to: Member
}

/**
 * Open cards per person on active boards, and moves that would even them out: from the busiest to the person
 * with the fewest who can open the board, the least urgent card first.
 */
export function workload(cards: readonly ReportCard[], members: readonly Member[]) {
  const open = cards.filter((card) => !card.isDone && card.board.status === 'active')
  const people = members
    .filter((member) => member.status === 'Active')
    .map((member) => ({ member, cards: open.filter((card) => card.assigneeIds.includes(member.id)) }))
    // Workspace Admins are listed only when they have open cards.
    .filter((person) => person.member.role === 'User' || person.cards.length > 0)
    .sort((a, b) => b.cards.length - a.cards.length)

  const counts = new Map(people.map((person) => [person.member.id, person.cards.length]))
  const count = (id: string) => counts.get(id) ?? 0
  const moved = new Set<string>()
  const moves: Move[] = []
  for (const person of people) {
    const wanted = [...person.cards].sort((a, b) => rank[a.priority] - rank[b.priority] || (b.due ?? '9999').localeCompare(a.due ?? '9999'))
    for (const card of wanted) {
      if (moves.length === 8 || moved.has(card.id)) continue
      const to = people
        .map((other) => other.member)
        .filter((other) => !card.assigneeIds.includes(other.id) && (other.role === 'Workspace Admin' || card.board.memberIds.includes(other.id)))
        .sort((a, b) => count(a.id) - count(b.id))[0]
      // Only when it leaves the two closer than before.
      if (!to || count(person.member.id) - count(to.id) < 2) continue
      moves.push({ card, from: person.member, to })
      moved.add(card.id)
      counts.set(person.member.id, count(person.member.id) - 1)
      counts.set(to.id, count(to.id) + 1)
    }
  }
  return { people, moves, unassigned: open.filter((card) => card.assigneeIds.length === 0).length }
}
