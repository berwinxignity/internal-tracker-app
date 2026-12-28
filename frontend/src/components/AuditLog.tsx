import { useId, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Dialog } from './Dialog'
import { CalendarIcon, CloseIcon, DownloadIcon, LockIcon, SearchIcon, ShieldCheckIcon } from './icons'
import { Select } from './Select'
import { getTimeZone, isYesterday } from '../dates'
import { downloadFile } from '../downloadFile'
import { type AuditCategory, type AuditCheck, type AuditEvent } from '../hooks/useAuditLog'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { adminAuditLog as text } from '../text/adminAuditLog'
import { tabTitle } from '../text/common'

const ROWS_PER_PAGE = 50
const DAY = 24 * 60 * 60 * 1000
const ALL = 'all'
const mono = 'font-[family-name:ui-monospace,Menlo,Consolas,monospace] text-12'

const categoryColors: Record<AuditCategory, string> = {
  'Sign-in & passwords': 'bg-audit-sign-in',
  Platform: 'bg-audit-platform',
  Workspaces: 'bg-audit-workspaces',
  Invitations: 'bg-audit-invitations',
  People: 'bg-audit-people',
  'Boards & stages': 'bg-audit-boards',
  'Card activity': 'bg-audit-cards',
  'Account settings': 'bg-audit-account',
}

const typeOptions = [
  { value: ALL, label: text.allTypes },
  ...Object.keys(categoryColors).map((category) => ({ value: category, label: category })),
]

const daysByPeriod = { week: 7, month: 30, quarter: 90, all: Infinity }
type Period = keyof typeof daysByPeriod
const periodOptions: { value: Period; label: string }[] = [
  { value: 'week', label: text.periods.week },
  { value: 'month', label: text.periods.month },
  { value: 'quarter', label: text.periods.quarter },
  { value: 'all', label: text.periods.all },
]

const formatTime = (time: number) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: getTimeZone() })
const formatDay = (time: number) =>
  new Date(time)
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: getTimeZone() })
    .replace('Sept', 'Sep')
const formatFull = (time: number) => `${formatDay(time)}, ${new Date(time).toLocaleTimeString('en-GB', { timeZone: getTimeZone() })}`

function formatWhen(time: number) {
  if (formatDay(time) === formatDay(Date.now())) return text.today(formatTime(time))
  if (isYesterday(time)) return text.yesterday(formatTime(time))
  return `${formatDay(time)} ${formatTime(time)}`
}

/** "today at 02:00": the check runs on UTC days. */
function checkedWhen(time: number) {
  const date = new Date(time)
  const clock = date.toISOString().slice(11, 16)
  const isToday = date.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10)
  return isToday ? text.checkedToday(clock) : text.checkedOn(formatDay(time), clock)
}

/** A client's own log has no workspace column. */
const getColumns = (isWorkspace: boolean) =>
  Object.values(text.columns).filter((column) => !isWorkspace || column !== text.columns.workspace)

function toCsv(events: readonly AuditEvent[], isWorkspace: boolean) {
  const header = [...getColumns(isWorkspace), text.details.target, text.details.change, text.details.userAgent]
  const rows = events.map((event) => [
    new Date(event.time).toISOString(),
    `${event.name} (${event.id})`,
    `${event.actor} (${event.email})`,
    ...(isWorkspace ? [] : [event.workspace]),
    event.ip,
    event.target,
    event.change,
    event.userAgent,
  ])
  // A leading ' stops Excel from running a value as a formula.
  const cell = (value: string) => `"${value.replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`
  // The first character tells Excel that the file is UTF-8.
  return '﻿' + [header, ...rows].map((row) => row.map(cell).join(',')).join('\r\n')
}

interface AuditLogProps {
  events: readonly AuditEvent[]
  /** The log of one client, shown inside another page: without title and workspaces. */
  isWorkspace?: boolean
  /** Platform Admin only: the last integrity check. */
  check?: AuditCheck | null
  /** Told how many records were exported. */
  onExport?: (count: number) => void
}

export function AuditLog({ events, isWorkspace = false, check, onExport }: AuditLogProps) {
  const isBroken = check?.ok === false
  const [openedAt] = useState(() => Date.now())
  const [filters, setFilters] = useState({ search: '', workspace: ALL, type: ALL, period: 'month' as Period })
  const [page, setPage] = useState(0)
  const [selectedSeq, setSelectedSeq] = useState<number>()
  // Wide screens show the details beside the table; others open them in a popup.
  const isWide = useMediaQuery('(min-width: 1400px)')
  const hasSidePanel = isWide && !isWorkspace

  function changeFilters(changes: Partial<typeof filters>) {
    setFilters({ ...filters, ...changes })
    setPage(0)
    setSelectedSeq(undefined)
  }

  const query = filters.search.trim().toLowerCase()
  const found = events.filter(
    (event) =>
      (filters.workspace === ALL || event.workspace === filters.workspace) &&
      (filters.type === ALL || event.category === filters.type) &&
      openedAt - event.time <= daysByPeriod[filters.period] * DAY &&
      [event.actor, event.email, event.ip, event.name, event.id, event.target, event.change].some((value) => value.toLowerCase().includes(query)),
  )
  const pageCount = Math.max(1, Math.ceil(found.length / ROWS_PER_PAGE))
  const rows = found.slice(page * ROWS_PER_PAGE, (page + 1) * ROWS_PER_PAGE)
  const clicked = rows.find((event) => event.seq === selectedSeq)
  const picked = hasSidePanel ? (clicked ?? rows[0]) : clicked
  // The details must not call the chain intact when the check failed.
  const selected = picked && isBroken ? { ...picked, hash: undefined } : picked

  const workspaceNames = [...new Set(events.map((event) => event.workspace))].filter(
    (name) => name !== text.platformWide,
  )
  const workspaceOptions = [
    { value: ALL, label: text.allWorkspaces },
    { value: text.platformWide, label: text.platformWideOption },
    ...workspaceNames.map((name) => ({ value: name, label: name })),
  ]

  const exportCsv = () => {
    downloadFile(isWorkspace ? text.workspaceFileName : text.fileName, toCsv(found, isWorkspace), 'text/csv')
    onExport?.(found.length)
  }

  function changePage(next: number) {
    setPage(next)
    setSelectedSeq(undefined)
  }

  return (
    <div className="flex min-w-0 flex-1">
      <Content isWorkspace={isWorkspace}>
        {!isWorkspace && (
          <div className="flex flex-wrap items-start justify-between gap-3 tablet:flex-nowrap tablet:gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <h1 className="text-22 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-12 font-semibold ${
                    isBroken ? 'bg-pill-failed text-pill-failed-text' : 'bg-success-soft text-success'
                  }`}
                >
                  <LockIcon size={14} />
                  {isBroken ? text.checkFailedPill : text.tamperProof}
                </span>
              </div>
              <p className="mt-1.5 max-w-[640px] text-14 text-muted">
                {text.intro}
                {check && ` ${(check.ok ? text.verified : text.checkFailed)(checkedWhen(check.time))}`}
              </p>
            </div>
            <Button
              variant="secondary"
              size="bar"
              className="flex-none gap-2 hover:bg-inset max-tablet:hidden"
              onClick={exportCsv}
            >
              <DownloadIcon size={18} />
              {text.export}
            </Button>
          </div>
        )}

        {/* Phones: search on its own row, then two rows of two. */}
        <div className="grid grid-cols-2 items-center gap-2 tablet:flex tablet:flex-wrap tablet:gap-2.5">
          <label className="col-span-2 flex h-10 flex-[1_1_100%] items-center gap-2 rounded-control border border-border bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-focus desktop:max-w-[340px] desktop:flex-[1_1_220px]">
            <SearchIcon size={16} />
            <input
              type="search"
              aria-label={text.search}
              placeholder={text.searchPlaceholder}
              value={filters.search}
              onChange={(event) => changeFilters({ search: event.target.value })}
              className="min-w-0 flex-1 bg-transparent text-14 text-text outline-none placeholder:text-muted pointer-coarse:text-16"
            />
          </label>
          {!isWorkspace && (
            <Select
              label={text.workspace}
              value={filters.workspace}
              options={workspaceOptions}
              onChange={(workspace) => changeFilters({ workspace })}
              className="w-full tablet:w-auto tablet:flex-1 desktop:w-52 desktop:flex-none"
            />
          )}
          <Select
            label={text.type}
            value={filters.type}
            options={typeOptions}
            onChange={(type) => changeFilters({ type })}
            className="w-full tablet:w-auto tablet:flex-1 desktop:w-48 desktop:flex-none"
          />
          <Select
            label={text.period}
            icon={<CalendarIcon size={16} />}
            value={filters.period}
            options={periodOptions}
            onChange={(period) => changeFilters({ period })}
            className="w-full tablet:w-auto tablet:flex-1 desktop:w-44 desktop:flex-none"
          />
          <Button variant="secondary" size="bar" className={`gap-2 hover:bg-inset ${isWorkspace ? 'max-tablet:col-start-2 max-tablet:h-9 max-tablet:justify-self-end max-tablet:text-13 desktop:ml-auto' : 'tablet:hidden'}`} onClick={exportCsv}>
            <DownloadIcon size={16} />
            {text.export}
          </Button>
        </div>

        <div className="overflow-hidden rounded-panel border border-card-border bg-surface">
          <div aria-live="polite" className="border-b border-card-border px-4 py-3 text-13 text-body">
            {text.showing}
            <b>{rows.length}</b>
            {text.ofRecords(found.length)}
          </div>
          {rows.length === 0 && <p className="border-b border-divider p-4 text-14 text-muted desktop:hidden">{text.noResults}</p>}
          <EventList rows={rows} isWorkspace={isWorkspace} onSelect={setSelectedSeq} />
          <EventTable rows={rows} isWorkspace={isWorkspace} selectedSeq={selected?.seq} onSelect={setSelectedSeq} />
          {pageCount > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-13 text-muted">
              <span>{text.pages(page + 1, pageCount)}</span>
              <div className="flex gap-1.5">
                <Button variant="secondary" size="xs" disabled={page === 0} onClick={() => changePage(page - 1)}>
                  {text.previous}
                </Button>
                <Button variant="secondary" size="xs" disabled={page + 1 >= pageCount} onClick={() => changePage(page + 1)}>
                  {text.next}
                </Button>
              </div>
            </div>
          )}
        </div>
      </Content>

      {hasSidePanel && selected && (
        <aside aria-label={text.details.title} className="w-[340px] flex-none border-l border-card-border bg-surface">
          <div className="sticky top-0 flex max-h-dvh min-h-[calc(100dvh-65px)] flex-col gap-4 overflow-y-auto p-[22px]">
            <EventDetails event={selected} />
          </div>
        </aside>
      )}
      {!hasSidePanel && selected && <DetailsDialog event={selected} onClose={() => setSelectedSeq(undefined)} />}
    </div>
  )
}

function Content({ isWorkspace, children }: { isWorkspace: boolean; children: ReactNode }) {
  // Inside another page, that page already has a <main> and a title.
  if (isWorkspace) return <div className="flex min-w-0 flex-1 flex-col gap-[18px]">{children}</div>

  return (
    <main className="flex min-w-0 flex-1 flex-col gap-[18px] px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      {children}
    </main>
  )
}

function EventName({ event }: { event: AuditEvent }) {
  return (
    <span className="flex min-w-0 items-center text-left">
      <span className={`mr-2 size-2 flex-none rounded-[2px] ${categoryColors[event.category]}`} />
      <span className="min-w-0 wrap-anywhere">
        <b className="block font-semibold">{event.name}</b>
        <span className={`${mono} text-muted`}>{event.id}</span>
      </span>
    </span>
  )
}

function WorkspaceTag({ name }: { name: string }) {
  return (
    <span className="inline-flex rounded-[6px] bg-page-tint px-2 py-0.5 text-12 font-medium text-label">{name}</span>
  )
}

/** The log on phones and tablets, where the table does not fit. */
interface EventListProps {
  rows: readonly AuditEvent[]
  isWorkspace: boolean
  onSelect: (seq: number) => void
}

function EventList({ rows, isWorkspace, onSelect }: EventListProps) {
  return (
    <ul className="desktop:hidden">
      {rows.map((event) => (
        <li key={event.seq} className="border-b border-divider">
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => onSelect(event.seq)}
            className="flex w-full flex-col gap-2 px-4 py-3 text-left text-14 -outline-offset-2 hover:bg-inset"
          >
            <span className="flex w-full items-start justify-between gap-3">
              <EventName event={event} />
              <span className="flex-none text-12 text-muted">{formatWhen(event.time)}</span>
            </span>
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-13 text-body">
              <span>{event.actor}</span>
              {!isWorkspace && <WorkspaceTag name={event.workspace} />}
              <span className={mono}>{event.ip}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

interface EventTableProps extends EventListProps {
  selectedSeq?: number
}

function EventTable({ rows, isWorkspace, selectedSeq, onSelect }: EventTableProps) {
  return (
    <div className="relative hidden overflow-x-auto desktop:block" tabIndex={0} role="region" aria-label={text.title}>
      <table className="w-full border-collapse text-14">
        <thead>
          <tr>
            {getColumns(isWorkspace).map((column) => (
              <th
                key={column}
                className="border-b border-card-border bg-inset px-4 py-3 text-left text-12 font-semibold tracking-[.04em] whitespace-nowrap text-body uppercase"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={getColumns(isWorkspace).length} className="border-b border-divider p-4 text-14 text-muted">
                {text.noResults}
              </td>
            </tr>
          )}
          {rows.map((event) => {
            const cell = `border-b border-divider px-4 py-3 whitespace-nowrap ${
              event.seq === selectedSeq ? 'bg-primary-soft' : 'group-hover:bg-inset'
            }`
            return (
              <tr key={event.seq} onClick={() => onSelect(event.seq)} className="group cursor-pointer">
                <td className={`${cell} text-body`}>{formatWhen(event.time)}</td>
                <td className={cell}>
                  {/* A button, so the row also works with the keyboard. */}
                  <button type="button" aria-pressed={event.seq === selectedSeq}>
                    <EventName event={event} />
                  </button>
                </td>
                <td className={cell}>
                  <b className="block font-medium">{event.actor}</b>
                  <span className="text-12 text-muted">{event.email}</span>
                </td>
                {!isWorkspace && (
                  <td className={cell}>
                    <WorkspaceTag name={event.workspace} />
                  </td>
                )}
                <td className={`${cell} ${mono} text-label`}>{event.ip}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function DetailsDialog({ event, onClose }: { event: AuditEvent; onClose: () => void }) {
  const titleId = useId()

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <div className="flex flex-col gap-4 p-[18px] tablet:p-[22px]">
        <EventDetails event={event} titleId={titleId} onClose={onClose} />
      </div>
    </Dialog>
  )
}

function EventDetails({ event, titleId, onClose }: { event: AuditEvent; titleId?: string; onClose?: () => void }) {
  const rows = [
    [text.columns.when, formatFull(event.time)],
    [text.columns.actor, event.actor, event.email],
    [text.columns.workspace, event.workspace],
    [text.details.target, event.target],
    [text.details.change, event.change],
    [text.columns.ip, event.ip],
    [text.details.userAgent, event.userAgent],
  ]

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-16 font-semibold">
          {text.details.title}
        </h2>
        <span className="flex items-center gap-2">
          <span className={`${mono} text-muted`}>#{event.seq}</span>
          {onClose && (
            <button
              type="button"
              aria-label={text.details.close}
              onClick={onClose}
              className="-my-2 -mr-2 grid size-10 place-items-center rounded-control text-body hover:bg-page-tint hover:text-text"
            >
              <CloseIcon size={20} />
            </button>
          )}
        </span>
      </div>
      <div className="rounded-box border border-border bg-inset p-3.5 wrap-anywhere">
        <b className="block text-15">{event.name}</b>
        <span className={`${mono} text-muted`}>{event.id}</span>
      </div>
      <dl className="flex flex-col gap-2.5 text-13">
        {rows.map(([label, value, extra]) => (
          <div key={label} className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-3">
            <dt className="text-muted">{label}</dt>
            <dd className={`wrap-anywhere ${label === text.columns.ip ? `${mono} text-label` : ''}`}>
              {value}
              {extra && <span className="block text-muted">{extra}</span>}
            </dd>
          </div>
        ))}
      </dl>
      {event.hash && (
        <div className="mt-auto flex gap-2 rounded-box bg-success-box px-3.5 py-3 text-12 leading-normal text-success">
          <ShieldCheckIcon size={16} />
          <span>
            {text.details.hashStart}
            <span className={mono}>{`${event.hash.slice(0, 4)}…${event.hash.slice(-4)}`}</span>
            {text.details.hashEnd}
          </span>
        </div>
      )}
    </>
  )
}
