import { useId, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { PersonAvatar } from '../../components/PersonAvatar'
import { Select } from '../../components/Select'
import { todayIso } from '../../dates'
import { useBoardPaths } from '../../hooks/useBoardPaths'
import { periodNumbers, twoPeriods, useReports, workload, yearNumbers, type ReportCard, type TimeEntry } from '../../hooks/useReports'
import { formatMinutes } from '../../hours'
import { tabTitle } from '../../text/common'
import { reports as text } from '../../text/reports'

type Report = ReturnType<typeof useReports> & { time: readonly TimeEntry[] }

const panel = 'min-w-0 rounded-panel border border-card-border bg-surface p-4 tablet:p-5'
const note = 'text-13 leading-normal text-muted'
const monthName = (month: number) => new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(new Date(2000, month, 1))

export function ReportsPage() {
  const report = useReports()
  const [tab, setTab] = useState('hours')
  const { time, isFailed } = report

  return (
    <main className="flex w-full max-w-[1100px] flex-col gap-4 px-4 pt-[18px] pb-7 tablet:gap-5 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <div>
        <h1 className="text-18 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
        <p className="mt-1.5 text-14 text-muted max-tablet:hidden">{text.intro}</p>
      </div>
      <Switch label={text.title} options={text.tabs} value={tab} onChange={setTab} />
      {isFailed || !time ? (
        <p className={note}>{isFailed ? text.failed : text.loading}</p>
      ) : tab === 'hours' ? (
        <Hours {...report} time={time} />
      ) : tab === 'compare' ? (
        <Compare {...report} time={time} />
      ) : tab === 'year' ? (
        <Year {...report} time={time} />
      ) : (
        <Workload {...report} time={time} />
      )}
    </main>
  )
}

interface SwitchProps {
  label: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}

function Switch({ label, options, value, onChange }: SwitchProps) {
  const name = useId()

  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-0.5 rounded-box border border-border bg-surface p-[3px] tablet:flex tablet:self-start">
      {options.map((item) => (
        <label
          key={item.value}
          className={`relative flex min-h-8 cursor-pointer items-center justify-center rounded-[7px] px-3 text-center text-13 font-semibold has-focus-visible:outline-2 has-focus-visible:outline-primary pointer-coarse:min-h-10 ${
            item.value === value ? 'bg-primary-soft text-link-strong' : 'text-body hover:text-text'
          }`}
        >
          <input type="radio" name={name} checked={item.value === value} onChange={() => onChange(item.value)} className="sr-only" />
          {item.label}
        </label>
      ))}
    </div>
  )
}

interface Block {
  id: string
  name: string
  minutes: number
}

interface Placed extends Block {
  x: number
  y: number
  w: number
  h: number
}

/** Splits the area in two halves of about equal time, again and again. All numbers are percentages. */
function treemap(blocks: readonly Block[], x = 0, y = 0, w = 100, h = 100): Placed[] {
  if (blocks.length <= 1) return blocks.map((block) => ({ ...block, x, y, w, h }))
  const total = blocks.reduce((sum, block) => sum + block.minutes, 0)
  let split = 1
  let first = (blocks[0]?.minutes ?? 0)
  while (split < blocks.length - 1 && first + (blocks[split]?.minutes ?? 0) / 2 < total / 2) first += blocks[split++]?.minutes ?? 0
  const share = first / total
  const isWide = w > h
  return [
    ...treemap(blocks.slice(0, split), x, y, isWide ? w * share : w, isWide ? h : h * share),
    ...treemap(blocks.slice(split), isWide ? x + w * share : x, isWide ? y : y + h * share, isWide ? w * (1 - share) : w, isWide ? h : h * (1 - share)),
  ]
}

const MAX_BLOCKS = 12

function Hours({ boards, cards, time }: Report) {
  const boardPaths = useBoardPaths()
  const [boardId, setBoardId] = useState('')
  const board = boards.find((item) => item.id === boardId)
  const known = new Set(boards.map((item) => item.id))
  const totals = new Map<string, number>()
  for (const entry of time) {
    if (!known.has(entry.boardId) || (board && entry.boardId !== board.id)) continue
    const key = board ? entry.cardId : entry.boardId
    totals.set(key, (totals.get(key) ?? 0) + entry.minutes)
  }
  const nameOf = (id: string) => (board ? `${id} · ${cards.find((card) => card.id === id)?.title ?? ''}` : (boards.find((item) => item.id === id)?.name ?? ''))
  const sorted = [...totals].map(([id, minutes]) => ({ id, name: nameOf(id), minutes })).sort((a, b) => b.minutes - a.minutes)
  const rest = sorted.slice(MAX_BLOCKS - 1)
  // Small ones are put together, so every block can still be seen.
  const blocks =
    sorted.length > MAX_BLOCKS
      ? [...sorted.slice(0, MAX_BLOCKS - 1), { id: '', name: text.hours.others, minutes: rest.reduce((sum, block) => sum + block.minutes, 0) }]
      : sorted
  const total = sorted.reduce((sum, block) => sum + block.minutes, 0)
  const percent = (minutes: number) => Math.round((minutes / total) * 100)

  if (total === 0) return <p className={note}>{text.hours.none}</p>
  return (
    <section className={`${panel} flex flex-col gap-3`}>
      <p className={note}>{text.hours.note}</p>
      {board && (
        <div className="flex flex-wrap items-center gap-2 text-14">
          <button type="button" onClick={() => setBoardId('')} className="min-h-8 font-semibold text-link hover:text-link-hover pointer-coarse:min-h-10">
            {text.hours.all}
          </button>
          <span className="min-w-0 wrap-anywhere">/ {board.name}</span>
        </div>
      )}
      <div className="relative h-[320px]" aria-hidden="true">
        {treemap(blocks).map((block) => (
          <div key={block.id} className="absolute p-px" style={{ left: `${block.x}%`, top: `${block.y}%`, width: `${block.w}%`, height: `${block.h}%` }}>
            <button
              type="button"
              tabIndex={-1}
              disabled={Boolean(board)}
              data-tooltip={text.hours.block(block.name, formatMinutes(block.minutes), percent(block.minutes))}
              onClick={() => setBoardId(block.id)}
              className="size-full overflow-hidden rounded-[6px] bg-primary-soft p-1.5 text-left text-12 leading-tight font-semibold text-link-strong enabled:hover:outline-2 enabled:hover:outline-primary"
            >
              {block.w > 12 && block.h > 14 && <span className="line-clamp-2 wrap-anywhere">{block.name}</span>}
              {block.w > 12 && block.h > 28 && <span className="block font-normal">{formatMinutes(block.minutes)}</span>}
            </button>
          </div>
        ))}
      </div>
      {/* The same numbers as a list, for the keyboard, screen readers and the small blocks. */}
      <ul className="divide-y divide-divider border-t border-divider">
        {sorted.map((block) => (
          <li key={block.id} className="flex items-center justify-between gap-3 py-2 text-14">
            {board ? (
              <Link to={boardPaths.card(board.id, block.id)} className="min-w-0 font-semibold wrap-anywhere text-link hover:text-link-hover">
                {block.name}
              </Link>
            ) : (
              <button type="button" onClick={() => setBoardId(block.id)} className="min-h-6 min-w-0 text-left font-semibold wrap-anywhere text-link hover:text-link-hover pointer-coarse:min-h-10">
                {block.name}
              </button>
            )}
            <span className="flex-none text-muted tabular-nums">
              {formatMinutes(block.minutes)} · {percent(block.minutes)}%
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const measures = ['created', 'finished', 'hours', 'late', 'days'] as const

function Compare({ cards, time }: Report) {
  const [days, setDays] = useState('7')
  const [current, previous] = twoPeriods(Number(days))
  const now = periodNumbers(cards, time, current)
  const before = periodNumbers(cards, time, previous)
  const rows = measures.map((key) => {
    const latest = now[key]
    const earlier = before[key]
    const change = latest === null || earlier === null ? null : Math.round((latest - earlier) * 10) / 10
    // More late cards or more days is worse; more of the rest is better. New cards are neither.
    const isWorseWhenUp = key === 'late' || key === 'days'
    const verdict = !change || key === 'created' ? null : change > 0 === isWorseWhenUp ? 'worse' : 'better'
    return { key, name: text.compare.rows[key], now: latest, before: earlier, change, verdict }
  })
  const list = (verdict: string) => new Intl.ListFormat('en-GB').format(rows.filter((row) => row.verdict === verdict).map((row) => row.name.toLowerCase()))
  const better = list('better')
  const worse = list('worse')
  const cell = 'border-b border-divider px-2 py-2.5 text-right tabular-nums'

  return (
    <section className={`${panel} flex flex-col gap-3`}>
      <Switch
        label={text.compare.periods}
        options={[
          { value: '7', label: text.compare.week },
          { value: '30', label: text.compare.month },
        ]}
        value={days}
        onChange={setDays}
      />
      <table className="w-full text-14">
        <thead className="text-12 text-muted">
          <tr>
            <th className="border-b border-card-border px-2 py-2 text-left font-semibold">{text.compare.measure}</th>
            <th className={`${cell} font-semibold`}>{text.compare.now}</th>
            <th className={`${cell} font-semibold`}>{text.compare.before}</th>
            <th className={`${cell} font-semibold`}>{text.compare.change}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th className="border-b border-divider px-2 py-2.5 text-left font-medium">{row.name}</th>
              <td className={`${cell} font-bold`}>{row.now ?? text.compare.none}</td>
              <td className={`${cell} text-muted`}>{row.before ?? text.compare.none}</td>
              <td className={`${cell} ${row.verdict === 'worse' ? 'text-danger' : row.verdict === 'better' ? 'text-success' : 'text-muted'}`}>
                {row.change === null ? text.compare.none : row.change > 0 ? `+${row.change}` : row.change}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="text-14 leading-relaxed">
        {better && <p>{text.compare.better(better)}</p>}
        {worse && <p>{text.compare.worse(worse)}</p>}
        {!better && !worse && <p>{text.compare.same}</p>}
      </div>
    </section>
  )
}

function Year({ cards, time, members }: Report) {
  const thisYear = Number(todayIso().slice(0, 4))
  const [year, setYear] = useState(String(thisYear))
  const [userId, setUserId] = useState('')
  const numbers = yearNumbers(cards, time, year, userId)
  const most = Math.max(...numbers.months, 1)
  const busiest = numbers.months.indexOf(Math.max(...numbers.months))
  const tiles = [
    { label: text.year.finished, value: numbers.finished },
    { label: text.year.hours, value: formatMinutes(numbers.minutes) },
    { label: text.year.boards, value: numbers.boards },
    { label: text.year.streak, value: text.year.days(numbers.streak) },
  ]

  return (
    <>
      <div className="flex flex-col gap-2.5 tablet:flex-row">
        <div className="tablet:w-[160px]">
          <Select label={text.year.year} value={year} options={[0, 1, 2].map((back) => ({ value: String(thisYear - back), label: String(thisYear - back) }))} onChange={setYear} />
        </div>
        <div className="tablet:w-[260px]">
          <Select label={text.year.show} value={userId} options={[{ value: '', label: text.year.team }, ...members.map(({ id, name }) => ({ value: id, label: name }))]} onChange={setUserId} />
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2.5 tablet:grid-cols-4">
        {tiles.map(({ label, value }) => (
          <div key={label} className="rounded-panel border border-card-border bg-surface px-3.5 py-3">
            <dt className="text-13 font-medium text-body">{label}</dt>
            <dd className="mt-1.5 text-22 font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <section className={panel}>
        <h2 className="mb-3 text-15 font-bold">{text.year.months}</h2>
        <ol className="flex h-[160px] items-end gap-0.5 tablet:gap-2">
          {numbers.months.map((count, month) => (
            <li key={month} data-tooltip={text.year.month(monthName(month), count)} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
              <span className="text-11 text-muted tabular-nums">{count || ''}</span>
              <span className="w-full max-w-[36px] rounded-t-[4px] bg-primary" style={{ height: `${(count / most) * 70}%` }} />
              <span className="text-11 text-muted">
                <span aria-hidden="true" className="tablet:hidden">
                  {monthName(month).slice(0, 1)}
                </span>
                <span className="max-tablet:sr-only">{monthName(month)}</span>
              </span>
            </li>
          ))}
        </ol>
        {numbers.finished > 0 && <p className="mt-3 text-14">{text.year.busiest(monthName(busiest), numbers.months[busiest] ?? 0)}</p>}
      </section>
      {!userId && numbers.people.length > 0 && (
        <section className={panel}>
          <h2 className="mb-1 text-15 font-bold">{text.year.people}</h2>
          <ul className="divide-y divide-divider">
            {numbers.people.map((person) => (
              <li key={person.id} className="flex justify-between gap-3 py-2 text-14">
                <span className="min-w-0 wrap-anywhere">{members.find((member) => member.id === person.id)?.name ?? text.year.removed}</span>
                <span className="flex-none text-muted tabular-nums">{formatMinutes(person.minutes)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function Workload({ cards, members, giveCard }: Report) {
  const boardPaths = useBoardPaths()
  const { people, moves, unassigned } = workload(cards, members)
  const most = Math.max(...people.map((person) => person.cards.length), 1)
  const cardLink = (card: ReportCard) => (
    <Link to={boardPaths.card(card.board.id, card.id)} className="font-semibold text-link hover:text-link-hover">
      {card.id} · {card.title}
    </Link>
  )

  return (
    <>
      <section className={panel}>
        <p className={note}>{text.workload.note}</p>
        {people.length === 0 && <p className="mt-3 text-14">{text.workload.noPeople}</p>}
        <ul className="mt-2">
          {people.map(({ member, cards: own }) => (
            <li key={member.id} className="flex items-center gap-2.5 py-2">
              <PersonAvatar name={member.name} color={member.color} photo={member.photo} className="size-7 flex-none text-11 font-bold" />
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-3 text-14">
                  <span className="truncate font-medium">{member.name}</span>
                  <span className="flex-none text-muted tabular-nums">{text.workload.open(own.length)}</span>
                </span>
                <span className="mt-1 block h-2 rounded-full bg-inset">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${(own.length / most) * 100}%` }} />
                </span>
              </span>
            </li>
          ))}
        </ul>
        {unassigned > 0 && <p className={`mt-2 ${note}`}>{text.workload.unassigned(unassigned)}</p>}
      </section>
      <section className={panel}>
        <h2 className="mb-1 text-15 font-bold">{text.workload.moves}</h2>
        {moves.length === 0 && <p className={note}>{text.workload.even}</p>}
        <ul className="divide-y divide-divider">
          {moves.map(({ card, from, to }) => (
            <li key={card.id} className="flex items-center gap-3 py-2.5">
              <span className="min-w-0 flex-1 text-14 wrap-anywhere">
                {cardLink(card)}
                <span className="block text-12 text-muted">{text.workload.from(from.name, to.name)}</span>
              </span>
              <Button size="xs" variant="secondary" aria-label={text.workload.moveLabel(card.id, to.name)} onClick={() => giveCard(card, from, to)}>
                {text.workload.move}
              </Button>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
