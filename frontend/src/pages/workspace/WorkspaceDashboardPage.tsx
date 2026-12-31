import { CountUp } from '../../components/CountUp'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AddCardButton } from '../../components/AddCardButton'
import { HelpRequests } from '../../components/HelpRequests'
import { ButtonLink } from '../../components/ButtonLink'
import { ArrowUpIcon, ClockIcon, PlusIcon } from '../../components/icons'
import { PageHeading } from '../../components/PageHeading'
import { PersonAvatar } from '../../components/PersonAvatar'
import { TextLink } from '../../components/TextLink'
import { formatToday } from '../../dates'
import { useBoards } from '../../hooks/useBoards'
import { useTenant } from '../../hooks/useTenant'
import { useWorkspaceSession } from '../../hooks/useWorkspaceAuth'
import { useWorkspaceDashboard } from '../../hooks/useWorkspaceDashboard'
import { formatDate } from '../../formatDate'
import { paths } from '../../paths'
import { workspaceDashboard as text } from '../../text/workspaceDashboard'
import { tabTitle } from '../../text/common'

const card = 'min-w-0 rounded-panel border border-card-border bg-surface p-4 tablet:p-5'
const row = 'flex items-center gap-3 border-t border-divider py-3 text-14 hover:bg-row-hover'
const MAX_ROWS = 10
const MAX_BOARDS = 3

const sectionIds = { mine: 'my-open-cards', overdue: 'overdue', highPriority: 'high-priority', inactive: 'inactive' }

export function WorkspaceDashboardPage() {
  const { tenantId } = useTenant()
  const { session } = useWorkspaceSession()
  const { overdue } = useWorkspaceDashboard()

  return (
    <main className="flex flex-col gap-[22px] px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      {/* The two add buttons share one row: the card in the left corner, the board in the right. */}
      <div className="flex items-center justify-between gap-2">
        <AddCardButton />
        <ButtonLink variant="secondary" to={paths.workspaceCreateBoard(tenantId)} className="rounded-full">
          <PlusIcon size={18} />
          {text.createBoard}
        </ButtonLink>
      </div>
      <PageHeading
        title={text.welcome(session?.name.split(' ')[0] ?? '')}
        intro={text.intro(formatToday(), overdue.length)}
      />
      <HelpRequests />
      <CardNumbers />
      <PeopleNumbers />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(340px,100%),1fr))] gap-4">
        <MyOpenCards />
        <Overdue />
        <HighPriority />
        <YourBoards />
      </div>
      <InactiveMembers />
    </main>
  )
}

interface NumberCardProps {
  /** An address, or "#section" of this page. */
  to: string
  label: string
  value: number
  icon?: ReactNode
  note?: string
  isAlert?: boolean
}

function NumberCard({ to, label, value, icon, note, isAlert }: NumberCardProps) {
  const className = `min-w-0 rounded-panel border bg-surface p-4 hover:border-card-hover tablet:p-5 ${
    isAlert ? 'border-danger-border' : 'border-card-border'
  }`
  const content = (
    <>
      <div
        className={`flex items-center gap-2 text-13 font-medium ${isAlert ? 'text-alert-card-text' : 'text-body'}`}
      >
        {icon}
        {label}
      </div>
      <div className="mt-1.5 text-28 font-bold tracking-[-.02em]">
        <CountUp value={value} />
      </div>
      {note && <div className="mt-0.5 text-12 text-muted">{note}</div>}
    </>
  )

  // The router also handles "#section", so the address always shows the section that was chosen.
  return (
    <Link to={to} className={className}>
      {content}
    </Link>
  )
}

function Dot({ className }: { className: string }) {
  return <span className={`size-2 flex-none rounded-full ${className}`} />
}

function CardNumbers() {
  const { tenantId } = useTenant()
  const { boards } = useBoards()
  const { myCards, overdue, highPriority } = useWorkspaceDashboard()
  const boardsPath = paths.workspaceBoards(tenantId)

  return (
    <div className="grid grid-cols-2 gap-3 tablet:grid-cols-[repeat(auto-fit,minmax(190px,1fr))] tablet:gap-4">
      <NumberCard to={boardsPath} label={text.kpi.boards} value={boards.length} />
      <NumberCard to={`#${sectionIds.mine}`} label={text.kpi.myOpenCards} value={myCards.length} />
      <NumberCard
        to={`#${sectionIds.overdue}`}
        label={text.kpi.overdue}
        value={overdue.length}
        icon={<ClockIcon size={16} />}
        isAlert={overdue.length > 0}
      />
      <NumberCard
        to={`#${sectionIds.highPriority}`}
        label={text.kpi.highPriority}
        value={highPriority.length}
        icon={
          <span className="text-danger">
            <ArrowUpIcon size={16} />
          </span>
        }
      />
    </div>
  )
}

function PeopleNumbers() {
  const { tenantId } = useTenant()
  const { people, inactiveMembers } = useWorkspaceDashboard()
  const peoplePath = paths.workspacePeople(tenantId)
  const words = text.people

  return (
    <section className="flex flex-col gap-3.5">
      <h2 className="flex items-center gap-2.5 text-12 font-bold tracking-[.08em] text-muted uppercase">
        {words.title}
        <span className="rounded-[6px] bg-primary-soft px-2 py-0.5 font-medium tracking-normal text-link-strong normal-case">
          {words.tag}
        </span>
      </h2>
      <div className="grid grid-cols-2 gap-3 tablet:grid-cols-3 tablet:gap-4 min-[1280px]:grid-cols-6">
        <NumberCard to={peoplePath} label={words.total} value={people.active + people.inactive} />
        <NumberCard to={peoplePath} label={words.active} value={people.active} icon={<Dot className="bg-active" />} />
        <NumberCard
          to={peoplePath}
          label={words.inactive}
          value={people.inactive}
          icon={<Dot className="bg-inactive" />}
        />
        <NumberCard
          to={paths.workspaceInvitations(tenantId)}
          label={words.pending}
          value={people.pendingInvitations}
          icon={<Dot className="bg-pending" />}
        />
        <NumberCard to={peoplePath} label={words.unassigned} value={people.unassigned} note={words.unassignedNote} />
        <NumberCard
          to={`#${sectionIds.inactive}`}
          label={words.signedOut}
          value={inactiveMembers.length}
          icon={<ClockIcon size={15} />}
          note={words.signedOutNote}
        />
      </div>
    </section>
  )
}

interface PanelProps {
  id?: string
  title: string
  aside: ReactNode
  /** Shown when there are no rows. */
  emptyText: string
  children: readonly ReactNode[]
}

function Panel({ id, title, aside, emptyText, children }: PanelProps) {
  return (
    <section id={id} className={card}>
      <div className="mb-2 flex items-center justify-between gap-3 text-13 text-muted">
        <h2 className="text-16 font-semibold text-text">{title}</h2>
        {aside}
      </div>
      {children.length > 0 ? children : <p className="border-t border-divider pt-3 text-14 text-muted">{emptyText}</p>}
    </section>
  )
}

function MyOpenCards() {
  const { tenantId } = useTenant()
  const { myCards } = useWorkspaceDashboard()
  const words = text.mine

  return (
    <Panel id={sectionIds.mine} title={words.title} aside={words.count(myCards.length)} emptyText={words.none}>
      {myCards.map((item) => (
        <Link key={item.id} to={paths.workspaceCard(tenantId, item.boardId, item.id)} className={row}>
          <span className="font-[family-name:ui-monospace,Menlo,monospace] text-12 text-muted">{item.id}</span>
          <span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>
          <span className="text-12 whitespace-nowrap text-muted">{item.due ? formatDate(item.due) : ''}</span>
        </Link>
      ))}
    </Panel>
  )
}

function Overdue() {
  const { tenantId } = useTenant()
  const { overdue } = useWorkspaceDashboard()
  const words = text.overdue

  return (
    <Panel id={sectionIds.overdue} title={words.title} aside={words.count(overdue.length)} emptyText={words.none}>
      {overdue.slice(0, MAX_ROWS).map((item) => (
        <Link key={item.id} to={paths.workspaceCard(tenantId, item.boardId, item.id)} className={row}>
          <span className="font-[family-name:ui-monospace,Menlo,monospace] text-12 text-muted">{item.id}</span>
          <span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>
          <span className="text-12 font-semibold whitespace-nowrap text-danger">{words.days(item.daysOverdue)}</span>
        </Link>
      ))}
    </Panel>
  )
}

function HighPriority() {
  const { tenantId } = useTenant()
  const { highPriority } = useWorkspaceDashboard()
  const words = text.highPriority

  return (
    <Panel
      id={sectionIds.highPriority}
      title={words.title}
      aside={words.count(highPriority.length)}
      emptyText={words.none}
    >
      {highPriority.slice(0, MAX_ROWS).map((item) => (
        <Link key={item.id} to={paths.workspaceCard(tenantId, item.boardId, item.id)} className={row}>
          <span className="rounded-[6px] bg-pill-failed px-2 py-0.5 text-12 font-semibold text-pill-failed-text">
            {words.tag}
          </span>
          <span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>
          {item.assignee && (
            <PersonAvatar
              name={item.assignee.name}
              color={item.assignee.color}
              className="size-[26px] text-[10px] font-bold"
            />
          )}
        </Link>
      ))}
    </Panel>
  )
}

function YourBoards() {
  const { tenantId } = useTenant()
  const { boards, starred, recent } = useBoards()
  const words = text.boards
  const shown = [...starred, ...recent, ...boards].filter((board, index, all) => all.indexOf(board) === index)

  return (
    <Panel
      title={words.title}
      emptyText={words.none}
      aside={
        <TextLink to={paths.workspaceBoards(tenantId)} className="font-semibold">
          {words.viewAll}
        </TextLink>
      }
    >
      {shown.slice(0, MAX_BOARDS).map((board) => (
        <Link key={board.id} to={paths.workspaceBoard(tenantId, board.id)} className={row}>
          <span
            className="size-2.5 flex-none rounded-[3px]"
            style={{ background: `var(--color-board-${board.color})` }}
          />
          <span className="w-[150px] min-w-0 truncate">{board.name}</span>
          <span
            data-tooltip={words.done(board.doneCards, board.cards)}
            className="h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-border"
          >
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${board.cards ? (board.doneCards / board.cards) * 100 : 0}%` }}
            />
          </span>
          <span className="w-11 text-right text-12 text-muted">
            {board.doneCards}/{board.cards}
          </span>
        </Link>
      ))}
    </Panel>
  )
}

function InactiveMembers() {
  const { tenantId } = useTenant()
  const { inactiveMembers } = useWorkspaceDashboard()
  const words = text.inactive
  const peoplePath = paths.workspacePeople(tenantId)

  return (
    <section id={sectionIds.inactive} className={card}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div>
          <h2 className="text-16 font-semibold">{words.title}</h2>
          <p className="mt-1 text-13 text-muted">{words.intro}</p>
        </div>
        <TextLink to={peoplePath} className="text-13 font-semibold">
          {words.openPeople}
        </TextLink>
      </div>
      {inactiveMembers.map((member) => (
        <Link key={member.email} to={peoplePath} className={row}>
          <PersonAvatar name={member.name} color={member.color} className="size-[26px] text-[10px] font-bold" />
          <span className="flex min-w-0 flex-1 flex-col gap-x-3 gap-y-1 desktop:flex-row desktop:items-center">
            <span className="min-w-0 flex-1 wrap-anywhere">
              <b className="font-semibold">{member.name}</b>{' '}
              <span className="text-13 text-muted max-tablet:block">
                <span className="max-tablet:hidden">· </span>
                {member.email}
              </span>
            </span>
            <span className="flex flex-wrap gap-x-3 text-13 text-body">
              <span className="desktop:w-[170px]">{words.lastActive(member.lastActive)}</span>
              <span className="desktop:w-[150px]">{words.signedOut(member.signedOut)}</span>
            </span>
          </span>
        </Link>
      ))}
      {inactiveMembers.length === 0 && (
        <p className="border-t border-divider pt-3 text-14 text-muted">{words.none}</p>
      )}
    </section>
  )
}
