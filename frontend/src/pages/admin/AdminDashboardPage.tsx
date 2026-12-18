import { CountUp } from '../../components/CountUp'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ButtonLink } from '../../components/ButtonLink'
import { ClockIcon, WarningIcon } from '../../components/icons'
import { PageHeading } from '../../components/PageHeading'
import { TextLink } from '../../components/TextLink'
import { useAdminDashboard, useLoadAdminDashboard, type AttentionItem, type InactiveUser } from '../../hooks/useAdminDashboard'
import { useAdminSession } from '../../hooks/useAdminSession'
import { paths } from '../../paths'
import { adminDashboard as text } from '../../text/adminDashboard'
import { adminLayout } from '../../text/adminLayout'
import { tabTitle } from '../../text/common'

const card = 'rounded-panel border border-card-border bg-surface p-5'
const twoColumns = 'grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] gap-4'
const INACTIVE_SECTION_ID = 'inactive'

export function AdminDashboardPage() {
  const { session } = useAdminSession()
  const firstName = session?.name.split(' ')[0] ?? ''
  const status = useLoadAdminDashboard()

  // Nothing is drawn until the real numbers arrive, so no made-up figures flash on screen.
  if (status !== 'ready') {
    return (
      <main className="px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 desktop:px-8 desktop:pt-7">
        <title>{tabTitle(text.pageTitle)}</title>
        <p className="text-15 text-muted" role="status">
          {status === 'loading' ? text.loading : text.loadFailed}
        </p>
      </main>
    )
  }

  return (
    <main className="flex flex-col gap-6 px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      <PageHeading
        title={text.greeting(new Date().getHours(), firstName)}
        intro={text.intro}
        addLabel={adminLayout.createWorkspace}
        addTo={paths.adminCreateWorkspace}
      />
      <Numbers />
      <div className={twoColumns}>
        <GrowthChart />
        <ClientStatus />
      </div>
      <div className={twoColumns}>
        <NeedsAttention />
        <RecentActivity />
      </div>
      <InactiveUsers />
    </main>
  )
}

function Dot({ className }: { className: string }) {
  return <span className={`size-2 flex-none rounded-full ${className}`} />
}

function Numbers() {
  const { clients, invitations, inactiveUsers } = useAdminDashboard()
  const admins = inactiveUsers.filter((user) => user.type === 'admin').length
  const label = 'flex items-center gap-2 text-13 font-medium text-body'
  const clientCards = [
    { label: text.kpi.total, count: clients.active + clients.pending + clients.inactive, note: text.kpi.totalNote },
    { label: text.kpi.active, count: clients.active, note: text.kpi.activeNote, dot: 'bg-active' },
    { label: text.kpi.pending, count: clients.pending, note: text.kpi.pendingNote, dot: 'bg-pending' },
    { label: text.kpi.inactive, count: clients.inactive, note: text.kpi.inactiveNote, dot: 'bg-inactive' },
  ]

  return (
    <div className="grid grid-cols-2 gap-4 tablet:grid-cols-[repeat(auto-fit,minmax(190px,1fr))]">
      {clientCards.map((item) => (
        <div key={item.label} className={card}>
          <div className={label}>
            {item.dot && <Dot className={item.dot} />}
            {item.label}
          </div>
          <NumberAndNote note={item.note}>{item.count}</NumberAndNote>
        </div>
      ))}
      <Link to={`${paths.adminWorkspaces}?status=Pending`} className="rounded-panel border border-danger-border bg-alert-card p-5">
        <div className="flex items-center gap-2 text-13 font-medium text-alert-card-text">
          <WarningIcon size={16} />
          {text.kpi.invitations}
        </div>
        <NumberAndNote
          noteClassName="text-alert-card-text"
          note={text.kpi.invitationsNote(invitations.failed, invitations.expired)}
        >
          {invitations.failed + invitations.expired}
        </NumberAndNote>
      </Link>
      <a href={`#${INACTIVE_SECTION_ID}`} className={card}>
        <div className={label}>
          <ClockIcon size={16} />
          {text.kpi.inactiveUsers}
        </div>
        <NumberAndNote note={text.kpi.inactiveUsersNote(admins, inactiveUsers.length - admins)}>
          {inactiveUsers.length}
        </NumberAndNote>
      </a>
    </div>
  )
}

interface NumberAndNoteProps {
  children: ReactNode
  note: string
  noteClassName?: string
}

function NumberAndNote({ children, note, noteClassName = 'text-muted' }: NumberAndNoteProps) {
  return (
    <>
      <div className="mt-2 text-30 font-bold tracking-[-.02em]">
        {typeof children === 'number' ? <CountUp value={children} /> : children}
      </div>
      <div className={`mt-1 text-12 ${noteClassName}`}>{note}</div>
    </>
  )
}

function GrowthChart() {
  const { year, months } = useAdminDashboard().growth
  const highest = Math.max(1, ...months.map((month) => month.count))
  const total = months.reduce((sum, month) => sum + month.count, 0)

  // Keeps the popup of the first and last bars inside the screen on phones.
  function tooltipPosition(index: number) {
    if (index < 4) return 'left-0'
    return index >= months.length - 4 ? 'right-0' : ''
  }

  return (
    <section className={`flex flex-col gap-4 ${card}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-16 font-semibold">{text.growth.title}</h2>
        <span className="text-13 text-muted">{text.growth.total(year, total)}</span>
      </div>
      <div className="relative flex h-[200px] items-end gap-1 border-b border-input-border pt-6 tablet:gap-2">
        <div className="absolute inset-x-0 top-6 border-t border-dashed border-border" />
        <div className="absolute inset-x-0 top-28 border-t border-dashed border-border" />
        {months.map((month, index) => (
          <div
            key={month.name}
            role="img"
            aria-label={text.growth.tooltip(month.name, month.count)}
            className="group relative flex h-full flex-1 flex-col items-center justify-end"
          >
            <span
              className={`absolute bottom-[calc(100%+6px)] z-[2] hidden rounded-[6px] bg-tooltip px-2 py-[5px] text-12 whitespace-nowrap text-on-tooltip group-hover:block ${tooltipPosition(index)}`}
            >
              {text.growth.tooltip(month.name, month.count)}
            </span>
            <div
              className="w-3/5 max-w-7 rounded-t-[4px] bg-primary group-hover:bg-primary-hover"
              style={{ height: `${Math.round((month.count / highest) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="-mt-2 flex gap-1 tablet:gap-2">
        {months.map((month) => (
          <span key={month.name} className="min-w-0 flex-1 text-center text-11 text-muted">
            {month.name.slice(0, 3)}
          </span>
        ))}
      </div>
    </section>
  )
}

function ClientStatus() {
  const { active, pending, inactive, recentlyActivated } = useAdminDashboard().clients
  const total = active + pending + inactive
  const rows = [
    { label: text.status.active, count: active, color: 'bg-active' },
    { label: text.status.pending, count: pending, color: 'bg-pending' },
    { label: text.status.inactive, count: inactive, color: 'bg-inactive' },
  ]

  return (
    <section className={`flex flex-col gap-[18px] ${card}`}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-16 font-semibold">{text.status.title}</h2>
        <span className="text-13 text-muted">{text.status.total(total)}</span>
      </div>
      <div role="img" aria-label={text.status.chartLabel(active, pending, inactive)} className="flex h-7 gap-0.5">
        {rows.map((item) => (
          <div
            key={item.label}
            data-tooltip={`${item.label}: ${item.count}`}
            className={`first:rounded-l-[4px] last:rounded-r-[4px] ${item.color}`}
            style={{ flex: item.count }}
          />
        ))}
      </div>
      <div className="flex flex-col gap-3 text-14">
        {rows.map((item) => (
          <div key={item.label} className="flex items-center gap-2.5">
            <Dot className={item.color} />
            {item.label}
            <span className="flex-1" />
            <b>{item.count}</b>
            <span className="w-11 text-right text-muted">{total ? Math.round((item.count / total) * 100) : 0}%</span>
          </div>
        ))}
      </div>
      <div className="mt-auto border-t border-divider pt-3.5 text-13 text-body">
        {text.status.recent(recentlyActivated)}
      </div>
    </section>
  )
}

const listRow = 'flex items-start gap-3 border-b border-divider py-3 text-14 last:border-b-0'

const pillColors: Record<AttentionItem['status'], string> = {
  Failed: 'bg-pill-failed text-pill-failed-text',
  Expired: 'bg-pill-pending text-pill-pending-text',
  Pending: 'bg-pill-pending text-pill-pending-text',
}

function NeedsAttention() {
  const { attention } = useAdminDashboard()

  return (
    <section className={card}>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <h2 className="text-16 font-semibold">{text.attention.title}</h2>
        <TextLink to={`${paths.adminWorkspaces}?status=Pending`} className="text-13 font-semibold">
          {text.attention.viewAll}
        </TextLink>
      </div>
      {attention.map((item) => (
        <div key={item.client} className={listRow}>
          <span
            className={`inline-flex flex-none rounded-full px-2.5 py-[3px] text-12 font-semibold ${pillColors[item.status]}`}
          >
            {item.status}
          </span>
          <div className="min-w-0 flex-1 wrap-anywhere">
            <b>{item.client}</b>
            <div className="text-13 text-muted">{item.detail}</div>
          </div>
          <ButtonLink to={paths.adminWorkspace(item.workspaceId)} variant="secondary" size="sm">
            {item.status === 'Pending' ? text.attention.view : text.attention.resend}
          </ButtonLink>
        </div>
      ))}
    </section>
  )
}

function RecentActivity() {
  const { activity } = useAdminDashboard()

  return (
    <section className={card}>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <h2 className="text-16 font-semibold">{text.activity.title}</h2>
        <TextLink to={paths.adminAuditLog} className="text-13 font-semibold">
          {text.activity.openLog}
        </TextLink>
      </div>
      {activity.map((item) => (
        <div key={item.event} className={listRow}>
          <span
            className={`grid size-[30px] flex-none place-items-center rounded-full text-11 font-semibold ${
              item.isSystem ? 'bg-success-soft text-success' : 'bg-avatar text-avatar-text'
            }`}
          >
            {item.initials}
          </span>
          <div className="min-w-0 flex-1 wrap-anywhere">
            {item.actor} <b>{item.action}</b> {item.target}
            <div className="font-[family-name:ui-monospace,Menlo,monospace] text-12 text-muted">{item.event}</div>
          </div>
        </div>
      ))}
    </section>
  )
}

type Filter = 'all' | InactiveUser['type']

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: text.inactive.all },
  { value: 'admin', label: text.inactive.admins },
  { value: 'client', label: text.inactive.clients },
]

function TypeTag({ type }: { type: InactiveUser['type'] }) {
  return (
    <span
      className={`inline-flex flex-none rounded-[6px] px-[9px] py-0.5 text-12 font-semibold ${
        type === 'admin' ? 'bg-tag-admin text-tag-admin-text' : 'bg-tag-client text-tag-client-text'
      }`}
    >
      {text.inactive[type]}
    </span>
  )
}

function InactiveUsers() {
  const { inactiveUsers } = useAdminDashboard()
  const [filter, setFilter] = useState<Filter>('all')
  const usersFor = (value: Filter) =>
    value === 'all' ? inactiveUsers : inactiveUsers.filter((user) => user.type === value)
  const cell = 'border-b border-divider px-5 py-3 whitespace-nowrap'

  return (
    <section id={INACTIVE_SECTION_ID} className="overflow-hidden rounded-panel border border-card-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-[18px]">
        <div>
          <h2 className="text-16 font-semibold">{text.inactive.title}</h2>
          <p className="mt-1 text-13 text-muted">{text.inactive.intro}</p>
        </div>
        <div className="flex max-w-full flex-wrap gap-1 rounded-box bg-tabs p-1">
          {filters.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`h-8 rounded-control border px-2 text-13 font-semibold whitespace-nowrap tablet:px-3 ${
                filter === value ? 'border-input-border bg-surface text-text' : 'border-transparent text-body'
              }`}
            >
              {label} <span className="font-medium text-muted">{usersFor(value).length}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Phones show a list, because the table does not fit. */}
      <ul className="border-t border-card-border tablet:hidden">
        {usersFor(filter).map((user) => (
          <li key={user.id} className="flex flex-col gap-2 border-b border-divider px-5 py-3 text-13 wrap-anywhere last:border-b-0">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <b className="block text-14 font-semibold">{user.name}</b>
                <span className="text-12 text-muted">{user.id}</span>
              </div>
              <TypeTag type={user.type} />
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
              {[user.workspace, user.lastActive, user.signedOut].map((value, index) => (
                <div key={text.inactive.columns[index + 2]} className="first:col-span-2">
                  <dt className="text-12 text-muted">{text.inactive.columns[index + 2]}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
      <div className="relative hidden overflow-x-auto tablet:block" tabIndex={0} role="region" aria-label={text.inactive.title}>
        <table className="w-full border-collapse text-14">
          <thead>
            <tr>
              {text.inactive.columns.map((column) => (
                <th
                  key={column}
                  className="border-y border-card-border bg-inset px-5 py-2.5 text-left text-12 font-semibold tracking-[.04em] whitespace-nowrap text-body uppercase"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {usersFor(filter).map((user) => (
              <tr key={user.id}>
                <td className={cell}>
                  <b className="block font-semibold">{user.name}</b>
                  <span className="text-12 text-muted">{user.id}</span>
                </td>
                <td className={cell}>
                  <TypeTag type={user.type} />
                </td>
                <td className={cell}>{user.workspace}</td>
                <td className={`${cell} text-body`}>{user.lastActive}</td>
                <td className={`${cell} text-body`}>{user.signedOut}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
