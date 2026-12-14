import type { Health, Period } from '../hooks/useBoardAnalytics'

const days = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`

const periods: { value: Period; label: string }[] = [
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: 'all', label: 'All time' },
]

const levels: Record<Health, string> = { onTrack: 'On track', atRisk: 'At risk', stuck: 'Stuck' }

export const boardAnalytics = {
  crumb: 'Analytics',
  pageTitle: (board: string) => `${board} · Analytics`,
  noCards: { title: 'No cards yet', intro: 'Health, totals and charts appear once this board has cards.' },
  back: 'Back to board',
  backTitle: 'Back to the board',
  title: 'Board analytics',
  intro: (time: string) => `Only Workspace Admins can see this page · updated ${time}`,
  period: 'Period',
  periods,
  none: '—',
  days,
  averageDays: (count: number) => `${count.toFixed(1)} days`,
  health: {
    title: 'Board health',
    label: (level: Health) => `Board health: ${levels[level]}`,
    stalled: (count: number, open: number) => `${count} of ${open} open ${open === 1 ? 'card' : 'cards'}`,
    inactive: (percent: number) => `have had no activity for 6 days or more (${percent}%).`,
    fine: 'Nothing needs attention.',
    oldest: (id: string, count: number) => `${id} has had no activity for ${days(count)}`,
    reminded: (date: string) => `; its assignee got an automatic reminder on ${date}`,
    scale: ['On track: under 10%', 'At risk: 10–25%', 'Stuck: over 25%'],
  },
  tiles: {
    created: 'Cards created',
    open: 'Open now',
    done: 'Done',
    doneShare: (percent: number) => `${percent}% of cards created`,
    average: 'Average time to finish',
    averageHint: 'From created to Done',
    overdue: 'Overdue now',
    overdueHint: 'Past their due date',
  },
  byStage: {
    title: 'Open cards by stage',
    now: 'Right now',
    bar: (stage: string, count: number) => `${stage} · ${count} open ${count === 1 ? 'card' : 'cards'}`,
    note: 'Done is left out.',
    most: (stages: string) => `Most open cards sit in ${stages}.`,
  },
  weeks: {
    title: 'Cards finished per week',
    range: 'Last 8 weeks',
    bar: (date: string, count: number) => `Week of ${date} · ${count} finished`,
    note: (average: string) => `Average ${average} cards a week. Hover a bar for its number.`,
  },
  timeline: {
    title: 'Card timeline',
    filters: { all: 'All', open: 'Open', done: 'Done' },
    legend: { closed: 'Created → closed', open: 'Still open (created → today)' },
    columns: { card: 'Card', stage: 'Stage', created: 'Created', closed: 'Closed', time: 'Time taken' },
    soFar: (count: number) => `${days(count)} so far`,
    overdue: 'Overdue',
    openTip: (created: string, count: number) => `Created ${created}, still open after ${days(count)}`,
    closedTip: (created: string, closed: string, count: number) =>
      `Created ${created}, closed ${closed} (${days(count)})`,
    empty: 'No cards.',
  },
  members: {
    title: 'Member performance on this board',
    intro: (period: string, board: string) => `${period} · only cards on ${board}`,
    columns: {
      member: 'Member',
      assigned: 'Assigned',
      completed: 'Completed',
      open: 'Open',
      overdue: 'Overdue',
      completion: 'Completion',
      average: 'Avg time to finish',
    },
    percent: (percent: number) => `${percent}% completed`,
  },
  note: 'Counts include cards created in the selected period. A card counts for every member assigned to it. Cards handed over during leave count for the person who finishes them.',
}
