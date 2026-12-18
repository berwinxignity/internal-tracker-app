import { CountUp } from '../../components/CountUp'
import { useId, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { AddCardButton } from '../../components/AddCardButton'
import { AwayTag } from '../../components/AwayTag'
import { CheckCircleIcon, WarningIcon } from '../../components/icons'
import { PersonAvatar } from '../../components/PersonAvatar'
import { addDays, daysBetween, formatTime, todayIso } from '../../dates'
import { formatShortDate } from '../../formatDate'
import { useBoardAnalytics, type BoardAnalytics, type Health, type Period } from '../../hooks/useBoardAnalytics'
import { useBoards, type Board } from '../../hooks/useBoards'
import { useKanban } from '../../hooks/useKanban'
import { useIsWorkspaceLoaded } from '../../hooks/useIsWorkspaceLoaded'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { boardAnalytics as text } from '../../text/boardAnalytics'
import { leave } from '../../text/leave'
import { WorkspaceNotFoundPage } from './WorkspaceNotFoundPage'
import { tabTitle } from '../../text/common'

type TimelineCard = BoardAnalytics['timeline'][number]
type MemberNumbers = BoardAnalytics['members'][number]

const panel = 'min-w-0 rounded-panel border border-card-border bg-surface p-4 tablet:p-5'
const note = 'text-12 leading-normal text-muted'
// Smaller screens show lists, because the tables do not fit.
const onlyWide = 'relative -mx-5 -mb-5 hidden overflow-x-auto border-t border-divider min-[1360px]:block'
const onlyNarrow = '-mx-4 -mb-4 border-t border-divider tablet:-mx-5 tablet:-mb-5 min-[1360px]:hidden'
const headingBase =
  'border-b border-card-border bg-inset px-3.5 py-2.5 text-12 font-semibold whitespace-nowrap text-muted'
const heading = `${headingBase} text-left`
const numberHeading = `${headingBase} text-right`
const cell = 'border-b border-divider px-3.5 py-3 group-last:border-b-0'
const numberCell = `${cell} text-right tabular-nums`

const listNames = (names: readonly string[]) => new Intl.ListFormat('en-GB').format(names)

export function BoardAnalyticsPage() {
  const { boardId } = useParams()
  const { boards, archived } = useBoards()
  const board = [...boards, ...archived].find((item) => item.id === boardId)
  const isLoaded = useIsWorkspaceLoaded()

  if (!board) return isLoaded ? <WorkspaceNotFoundPage what="board" /> : null
  return <Analytics key={board.id} board={board} />
}

function Analytics({ board }: { board: Board }) {
  const [period, setPeriod] = useState<Period>('90')
  const [openedAt] = useState(() => new Date().toISOString())
  const analytics = useBoardAnalytics(board, period)
  const hasCards = useKanban(board.id).cards.length > 0
  const periodLabel = text.periods.find(({ value }) => value === period)?.label ?? ''

  if (!hasCards) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center gap-3 px-[18px] py-10 text-center">
        <title>{tabTitle(text.pageTitle(board.name))}</title>
        <h2 className="text-20 font-bold">{text.noCards.title}</h2>
        <p className="max-w-[380px] text-15 leading-[1.55] text-body">{text.noCards.intro}</p>
        {board.status === 'active' && <AddCardButton boardId={board.id} />}
      </main>
    )
  }

  return (
    <main className="flex w-full max-w-[1320px] flex-col gap-4 px-4 pt-[18px] pb-7 tablet:gap-5 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle(board.name))}</title>
      <div className="flex flex-wrap items-end justify-between gap-x-3.5 gap-y-2.5">
        <div>
          <h2 className="text-18 font-bold tablet:text-22">{text.title}</h2>
          <p className="mt-1 text-13 text-muted max-tablet:hidden">{text.intro(formatTime(openedAt))}</p>
        </div>
        <PeriodSwitch value={period} onChange={setPeriod} />
      </div>
      <HealthPanel health={analytics.health} openCount={analytics.openCount} />
      <Tiles analytics={analytics} periodLabel={periodLabel} />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(400px,100%),1fr))] gap-4 tablet:gap-5">
        <StageChart byStage={analytics.byStage} />
        <WeekChart weeks={analytics.weeks} />
      </div>
      <Timeline board={board} cards={analytics.timeline} />
      <Members members={analytics.members} intro={text.members.intro(periodLabel, board.name)} />
      <p className={note}>{text.note}</p>
    </main>
  )
}

function PeriodSwitch({ value, onChange }: { value: Period; onChange: (period: Period) => void }) {
  const name = useId()

  return (
    <div
      role="radiogroup"
      aria-label={text.period}
      className="inline-flex gap-0.5 rounded-box border border-border bg-surface p-[3px] max-tablet:w-full"
    >
      {text.periods.map((item) => (
        <label
          key={item.value}
          className={`relative flex h-8 cursor-pointer items-center justify-center rounded-[7px] px-3 text-13 font-semibold whitespace-nowrap has-focus-visible:outline-2 has-focus-visible:outline-primary max-tablet:flex-1 max-tablet:px-1 pointer-coarse:h-10 ${
            item.value === value ? 'bg-primary-soft text-link-strong' : 'text-body hover:text-text'
          }`}
        >
          <input
            type="radio"
            name={name}
            checked={item.value === value}
            onChange={() => onChange(item.value)}
            className="sr-only"
          />
          {item.label}
        </label>
      ))}
    </div>
  )
}

const healthLooks: Record<Health, { color: string; Icon: typeof WarningIcon }> = {
  onTrack: { color: 'bg-success-soft text-success', Icon: CheckCircleIcon },
  atRisk: { color: 'bg-pill-pending text-pill-pending-text', Icon: WarningIcon },
  stuck: { color: 'bg-pill-failed text-pill-failed-text', Icon: WarningIcon },
}

function HealthPanel({ health, openCount }: Pick<BoardAnalytics, 'health' | 'openCount'>) {
  const words = text.health
  const { level, percent, stalledCount, oldest } = health
  const { color, Icon } = healthLooks[level]

  function advice() {
    if (level === 'onTrack' || !oldest) return words.fine
    const reminded = oldest.reminded ? words.reminded(formatShortDate(oldest.reminded)) : ''
    return `${words.oldest(oldest.id, oldest.days)}${reminded}.`
  }

  return (
    <section aria-label={words.title} className={`${panel} flex flex-wrap items-start gap-3.5`}>
      <span
        className={`inline-flex h-[30px] flex-none items-center gap-1.5 rounded-full px-3 text-13 font-bold ${color}`}
      >
        <Icon size={16} />
        {words.label(level)}
      </span>
      <div className="min-w-[min(240px,100%)] flex-1">
        <p className="text-14 leading-[1.55]">
          <b>{words.stalled(stalledCount, openCount)}</b> {words.inactive(percent)} {advice()}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-12 text-muted">
          {words.scale.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
      </div>
    </section>
  )
}

function Tiles({ analytics, periodLabel }: { analytics: BoardAnalytics; periodLabel: string }) {
  const words = text.tiles
  const { createdCount, openCount, doneCount, averageDays, overdueCount, byStage } = analytics
  const share = createdCount > 0 ? Math.round((doneCount / createdCount) * 100) : 0
  const tiles = [
    { label: words.created, value: createdCount, hint: periodLabel },
    { label: words.open, value: openCount, hint: listNames(byStage.map(({ name }) => name)) },
    { label: words.done, value: doneCount, hint: words.doneShare(share) },
    {
      label: words.average,
      value: averageDays === undefined ? text.none : text.averageDays(averageDays),
      hint: words.averageHint,
    },
    { label: words.overdue, value: overdueCount, hint: words.overdueHint },
  ]

  return (
    <dl className="grid grid-cols-2 gap-2.5 tablet:grid-cols-[repeat(auto-fit,minmax(170px,1fr))] tablet:gap-3.5">
      {tiles.map(({ label, value, hint }) => (
        <div
          key={label}
          className="rounded-panel border border-card-border bg-surface px-3.5 py-3 max-tablet:last:col-span-2 tablet:px-[18px] tablet:py-4"
        >
          <dt className="text-13 font-medium text-body">{label}</dt>
          <dd className="mt-1.5 text-22 font-bold tracking-[-.01em] tabular-nums tablet:text-28">
            {typeof value === 'number' ? <CountUp value={value} /> : value}
          </dd>
          <dd className="mt-1 text-12 wrap-anywhere text-muted">{hint}</dd>
        </div>
      ))}
    </dl>
  )
}

interface PanelProps {
  title: string
  /** Right of the title. */
  aside: ReactNode
  children: ReactNode
}

function Panel({ title, aside, children }: PanelProps) {
  const id = useId()

  return (
    <section aria-labelledby={id} className={panel}>
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-2.5">
        <h2 id={id} className="text-16 font-bold">
          {title}
        </h2>
        <div className="text-13 wrap-anywhere text-muted">{aside}</div>
      </div>
      {children}
    </section>
  )
}

function StageChart({ byStage }: Pick<BoardAnalytics, 'byStage'>) {
  const words = text.byStage
  const most = Math.max(0, ...byStage.map(({ count }) => count))
  const fullest = byStage.filter(({ count }) => count === most).map(({ name }) => name)

  return (
    <Panel title={words.title} aside={words.now}>
      {byStage.map(({ id, name, count }) => (
        <div key={id} className="grid grid-cols-[96px_1fr_28px] items-center gap-2.5 py-1.5 text-13">
          <span className="wrap-anywhere text-label">{name}</span>
          <div className="h-[22px] border-l border-input-border">
            {count > 0 && (
              <div
                role="img"
                tabIndex={0}
                aria-label={words.bar(name, count)}
                data-tooltip={words.bar(name, count)}
                className="h-full rounded-r-[4px] bg-primary hover:bg-primary-hover"
                style={{ width: `${(count / most) * 100}%` }}
              />
            )}
          </div>
          <span className="font-semibold tabular-nums">{count}</span>
        </div>
      ))}
      <p className={`mt-3 ${note}`}>
        {words.note} {most > 0 && words.most(listNames(fullest))}
      </p>
    </Panel>
  )
}

/** Keeps one finished card from filling the whole chart. */
const MIN_WEEK_SCALE = 4

function WeekChart({ weeks }: Pick<BoardAnalytics, 'weeks'>) {
  const words = text.weeks
  // The highest bar leaves room for its number.
  const scale = Math.max(MIN_WEEK_SCALE, Math.ceil(Math.max(...weeks.map(({ count }) => count)) * 1.3))
  const average = weeks.reduce((sum, { count }) => sum + count, 0) / weeks.length

  return (
    <Panel title={words.title} aside={words.range}>
      <div
        className="flex h-[170px] items-end gap-1.5 border-b border-input-border px-1 tablet:gap-2.5"
        style={{
          background:
            'repeating-linear-gradient(to top, transparent 0, transparent 41px, var(--color-divider) 41px, var(--color-divider) 42px)',
        }}
      >
        {weeks.map(({ start, count }) => (
          <div key={start} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            {count > 0 && (
              <>
                <span aria-hidden="true" className="mb-1 text-12 font-semibold tabular-nums">
                  {count}
                </span>
                <div
                  role="img"
                  tabIndex={0}
                  aria-label={words.bar(formatShortDate(start), count)}
                  data-tooltip={words.bar(formatShortDate(start), count)}
                  className="w-[min(34px,100%)] flex-none rounded-t-[4px] bg-primary hover:bg-primary-hover"
                  style={{ height: `${(count / scale) * 100}%` }}
                />
              </>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 px-1 pt-1.5 tablet:gap-2.5">
        {weeks.map(({ start }) => (
          <span key={start} className="min-w-0 flex-1 text-center text-11 text-muted">
            {formatShortDate(start)}
          </span>
        ))}
      </div>
      <p className={`mt-3 ${note}`}>{words.note(average.toFixed(1))}</p>
    </Panel>
  )
}

type Filter = keyof typeof text.timeline.filters
const filters: Filter[] = ['all', 'open', 'done']
const TICKS = 5
/** Fewer days would repeat dates above the bars. */
const MIN_SPAN = TICKS - 1

interface Span {
  start: string
  days: number
}

function Timeline({ board, cards }: { board: Board; cards: readonly TimelineCard[] }) {
  const { tenantId } = useTenant()
  const [filter, setFilter] = useState<Filter>('all')
  const words = text.timeline
  const today = todayIso()
  const shown = cards.filter((card) => filter === 'all' || (card.closed === null) === (filter === 'open'))
  const first = cards.reduce((earliest, { created }) => (created < earliest ? created : earliest), today)
  const days = Math.max(MIN_SPAN, daysBetween(first, today))
  const span = { start: addDays(today, -days), days }
  const ticks = Array.from({ length: TICKS }, (_, index) =>
    addDays(span.start, Math.round((days * index) / (TICKS - 1))),
  )
  const scale = (
    <div className="flex justify-between text-11 font-medium text-muted">
      {ticks.map((tick) => (
        <span key={tick}>{formatShortDate(tick)}</span>
      ))}
    </div>
  )

  const rows = shown.map((card) => ({
    card,
    title: (
      <>
        <span className="font-[family-name:ui-monospace,Menlo,monospace] text-12 text-muted">{card.id}</span>
        <Link
          to={paths.workspaceCard(tenantId, board.id, card.id)}
          className="mt-0.5 block font-semibold wrap-anywhere hover:text-link-hover"
        >
          {card.title}
        </Link>
      </>
    ),
    stage: (
      <span
        className={`flex-none rounded-full px-2 py-0.5 text-12 font-semibold whitespace-nowrap ${
          card.closed ? 'bg-success-soft text-success' : 'bg-page-tint text-label'
        }`}
      >
        {card.stage}
      </span>
    ),
    closed: card.closed ? formatShortDate(card.closed) : text.none,
    time: (
      <>
        <b className="font-semibold">{card.closed ? text.days(card.days) : words.soFar(card.days)}</b>{' '}
        {card.isOverdue && (
          <span className="rounded-full bg-pill-failed px-2 py-0.5 text-11 font-semibold whitespace-nowrap text-pill-failed-text">
            {words.overdue}
          </span>
        )}
      </>
    ),
  }))

  const filterButtons = (
    <div className="flex flex-wrap gap-2">
      {filters.map((item) => (
        <button
          key={item}
          type="button"
          aria-pressed={item === filter}
          onClick={() => setFilter(item)}
          className={`h-[30px] rounded-full border px-3 text-13 font-medium pointer-coarse:h-9 ${
            item === filter
              ? 'border-nav-active bg-nav-active text-nav-heading'
              : 'border-input-border bg-surface text-label'
          }`}
        >
          {words.filters[item]}
        </button>
      ))}
    </div>
  )

  return (
    <Panel title={words.title} aside={filterButtons}>
      <div className="-mt-1 mb-3 flex flex-wrap gap-x-4 gap-y-1 text-12 text-body">
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2.5 w-[18px] rounded-[3px] bg-primary" />
          {words.legend.closed}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="h-2.5 w-[18px] rounded-[3px] border-2 border-dashed border-primary bg-surface" />
          {words.legend.open}
        </span>
      </div>
      <ul className={onlyNarrow}>
        {rows.map(({ card, title, stage, closed, time }) => (
          <li
            key={card.id}
            className="flex flex-col gap-2.5 border-b border-divider p-4 text-14 last:border-b-0 tablet:px-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{title}</div>
              {stage}
            </div>
            <dl className="grid grid-cols-[1fr_1fr_1.7fr] gap-3 text-13">
              <Fact label={words.columns.created}>{formatShortDate(card.created)}</Fact>
              <Fact label={words.columns.closed}>{closed}</Fact>
              <Fact label={words.columns.time}>{time}</Fact>
            </dl>
            <div className="flex flex-col gap-1">
              <TimelineBar card={card} span={span} />
              {scale}
            </div>
          </li>
        ))}
        {rows.length === 0 && <li className="p-4 text-14 text-muted tablet:px-5">{words.empty}</li>}
      </ul>
      <div className={onlyWide}>
        <table className="w-full border-collapse text-14">
          <thead>
            <tr>
              <th className={heading}>{words.columns.card}</th>
              <th className={heading}>{words.columns.stage}</th>
              <th className={heading}>{words.columns.created}</th>
              <th className={heading}>{words.columns.closed}</th>
              <th className={numberHeading}>{words.columns.time}</th>
              <th className={`${heading} w-[34%] min-w-[300px]`}>{scale}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ card, title, stage, closed, time }) => (
              <tr key={card.id} className="group">
                <td className={`${cell} min-w-[230px]`}>{title}</td>
                <td className={cell}>{stage}</td>
                <td className={`${cell} whitespace-nowrap text-body`}>{formatShortDate(card.created)}</td>
                <td className={`${cell} whitespace-nowrap text-body`}>{closed}</td>
                <td className={`${numberCell} whitespace-nowrap`}>{time}</td>
                <td className={cell}>
                  <TimelineBar card={card} span={span} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className="group">
                <td colSpan={6} className={`${cell} text-muted`}>
                  {words.empty}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function TimelineBar({ card, span }: { card: TimelineCard; span: Span }) {
  const created = formatShortDate(card.created)
  const tip = card.closed
    ? text.timeline.closedTip(created, formatShortDate(card.closed), card.days)
    : text.timeline.openTip(created, card.days)
  // A card of less than a day still needs a bar that can be seen.
  const width = Math.max(2, (card.days / span.days) * 100)
  const left = Math.min(100 - width, (daysBetween(span.start, card.created) / span.days) * 100)

  return (
    <div
      role="img"
      aria-label={tip}
      data-tooltip={tip}
      className="relative h-3.5"
      style={{
        background:
          'repeating-linear-gradient(to right, transparent 0, transparent calc(25% - 1px), var(--color-border) calc(25% - 1px), var(--color-border) 25%)',
      }}
    >
      <span
        className={`absolute rounded-[4px] ${
          card.closed ? 'top-0.5 h-2.5 bg-primary' : 'top-px h-3 border-2 border-dashed border-primary bg-surface'
        }`}
        style={{ left: `${left}%`, width: `${width}%` }}
      />
    </div>
  )
}

function Members({ members, intro }: { members: readonly MemberNumbers[]; intro: string }) {
  const words = text.members.columns
  const average = ({ averageDays }: MemberNumbers) =>
    averageDays === undefined ? text.none : text.averageDays(averageDays)

  return (
    <Panel title={text.members.title} aside={intro}>
      <ul className={onlyNarrow}>
        {members.map((item) => (
          <li
            key={item.person.id}
            className="flex flex-col gap-3 border-b border-divider p-4 text-14 last:border-b-0 tablet:px-5"
          >
            <Person item={item} />
            <dl className="grid grid-cols-4 gap-2 text-13">
              <Fact label={words.assigned}>{item.assigned}</Fact>
              <Fact label={words.completed}>{item.completed}</Fact>
              <Fact label={words.open}>{item.open}</Fact>
              <Fact label={words.overdue}>{item.overdue}</Fact>
            </dl>
            <dl className="grid grid-cols-2 gap-2 text-13">
              <Fact label={words.completion}>
                <Meter percent={item.percent} />
              </Fact>
              <Fact label={words.average}>{average(item)}</Fact>
            </dl>
          </li>
        ))}
      </ul>
      <div className={onlyWide}>
        <table className="w-full border-collapse text-14">
          <thead>
            <tr>
              <th className={heading}>{words.member}</th>
              <th className={numberHeading}>{words.assigned}</th>
              <th className={numberHeading}>{words.completed}</th>
              <th className={numberHeading}>{words.open}</th>
              <th className={numberHeading}>{words.overdue}</th>
              <th className={heading}>{words.completion}</th>
              <th className={numberHeading}>{words.average}</th>
            </tr>
          </thead>
          <tbody>
            {members.map((item) => (
              <tr key={item.person.id} className="group">
                <td className={cell}>
                  <Person item={item} />
                </td>
                <td className={numberCell}>{item.assigned}</td>
                <td className={numberCell}>{item.completed}</td>
                <td className={numberCell}>{item.open}</td>
                <td className={numberCell}>{item.overdue}</td>
                <td className={`${cell} min-w-[160px]`}>
                  <Meter percent={item.percent} />
                </td>
                <td className={numberCell}>{average(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function Person({ item: { person, away } }: { item: MemberNumbers }) {
  return (
    <div className="flex items-center gap-2.5">
      <PersonAvatar
        name={person.name}
        color={person.color}
        photo={person.photo}
        className="size-[30px] text-11 font-bold"
      />
      <span className="flex min-w-0 flex-col items-start">
        <b className="font-semibold wrap-anywhere">{person.name}</b>
        {away && <AwayTag tooltip={away.notice}>{leave.awayUntil(away.until)}</AwayTag>}
      </span>
    </div>
  )
}

function Meter({ percent }: { percent: number | undefined }) {
  if (percent === undefined) return text.none
  return (
    <div role="img" aria-label={text.members.percent(percent)} className="flex items-center gap-2">
      <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-[4px] bg-border">
        <div className="h-full rounded-[4px] bg-primary" style={{ width: `${percent}%` }} />
      </div>
      <span className="min-w-[38px] text-right text-13 font-semibold">{percent}%</span>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="mb-0.5 text-12 text-muted">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}
