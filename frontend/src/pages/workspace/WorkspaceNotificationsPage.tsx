import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../components/Button'
import { ButtonLink } from '../../components/ButtonLink'
import { ArchiveIcon, ArrowUpIcon, BellIcon, CheckIcon, ClockIcon, CommentIcon, LockIcon } from '../../components/icons'
import { PersonAvatar } from '../../components/PersonAvatar'
import { TextLink } from '../../components/TextLink'
import { getTimeZone, toLocalDate, todayIso } from '../../dates'
import { useTenant } from '../../hooks/useTenant'
import {
  useWorkspaceNotifications,
  type NotificationKind,
  type WorkspaceNotificationItem,
} from '../../hooks/useWorkspaceNotifications'
import { paths } from '../../paths'
import { workspaceNotifications as text } from '../../text/workspaceNotifications'
import { tabTitle } from '../../text/common'

type Tab = keyof typeof text.tabs
const tabs: Tab[] = ['all', 'unread', 'read']
const DAY_MS = 24 * 60 * 60 * 1000

export function WorkspaceNotificationsPage() {
  const { tenantId } = useTenant()
  const { notifications, markAllAsRead } = useWorkspaceNotifications()
  const [tab, setTab] = useState<Tab>('all')
  const [openedAt] = useState(() => Date.now())
  const isRecent = (item: WorkspaceNotificationItem) => openedAt - Date.parse(item.time) < DAY_MS
  const unread = notifications.filter((item) => item.isUnread)
  const read = notifications.filter((item) => !item.isUnread)
  const lists = { all: notifications, unread, read }
  const shown = lists[tab]
  const groups = [
    { title: text.today, items: shown.filter(isRecent) },
    { title: text.earlier, items: shown.filter((item) => !isRecent(item)) },
  ].filter((group) => group.items.length > 0)
  const smallOnPhones = 'max-tablet:h-9 max-tablet:px-2.5 max-tablet:text-12'

  return (
    <main className="flex w-full max-w-[920px] flex-col gap-[18px] px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-x-3 gap-y-2 tablet:items-end">
        <div>
          <h1 className="text-18 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
          <p className="mt-1.5 text-14 text-muted max-tablet:hidden">{text.intro}</p>
        </div>
        <div className="flex gap-2">
          <ButtonLink
            variant="secondary"
            to={`${paths.workspaceSettings(tenantId)}#notifications`}
            className={smallOnPhones}
          >
            {text.preferences}
          </ButtonLink>
          <Button
            variant="secondary"
            size="bar"
            disabled={unread.length === 0}
            onClick={markAllAsRead}
            className={`${smallOnPhones} hover:bg-inset`}
          >
            {text.markAll}
          </Button>
        </div>
      </div>
      <nav aria-label={text.title} className="flex gap-5 border-b border-border">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            aria-current={item === tab ? 'page' : undefined}
            onClick={() => setTab(item)}
            className="-mb-px inline-flex h-10 items-center gap-2 border-b-2 border-transparent px-1 text-14 font-semibold text-muted aria-[current=page]:border-primary aria-[current=page]:text-text"
          >
            {text.tabs[item]}
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pill-inactive px-1.5 text-12 text-pill-inactive-text">
              {lists[item].length}
            </span>
          </button>
        ))}
      </nav>
      <div className="overflow-hidden rounded-panel border border-card-border bg-surface">
        {groups.map(({ title, items }) => (
          <section key={title} className="group">
            <h2 className="border-b border-divider bg-inset px-4 py-2.5 text-12 font-bold tracking-[.06em] text-muted uppercase tablet:px-5">
              {title}
            </h2>
            <ul className="group-last:[&>li:last-child]:border-b-0">
              {items.map((item) => (
                <Notification key={item.id} item={item} />
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && (
          <div className="flex flex-col items-center gap-2 p-8 text-center text-14 text-muted tablet:p-12">
            <p>{text.empty[tab]}</p>
            <TextLink to={`${paths.workspaceSettings(tenantId)}#notifications`} className="font-semibold">
              {text.emptyLink}
            </TextLink>
          </div>
        )}
      </div>
    </main>
  )
}

/** '08:45', 'Yesterday 17:20' or '1 Dec, 09:00'. */
function formatWhen(iso: string) {
  const date = new Date(iso)
  const time = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: getTimeZone() })
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (toLocalDate(date) === todayIso()) return time
  if (date.toDateString() === yesterday.toDateString()) return text.yesterday(time)
  const day = date
    .toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: getTimeZone() })
    .replace('Sept', 'Sep')
  return `${day}, ${time}`
}

/** Used when the notification is not about something a person did. */
const icons: Record<NotificationKind, { color: string; Icon: typeof CheckIcon }> = {
  overdue: { color: 'bg-pill-failed text-pill-failed-text', Icon: ClockIcon },
  highPriority: { color: 'bg-pill-failed text-pill-failed-text', Icon: ArrowUpIcon },
  dueSoon: { color: 'bg-pill-pending text-pill-pending-text', Icon: ClockIcon },
  reminder: { color: 'bg-pill-pending text-pill-pending-text', Icon: BellIcon },
  handedOver: { color: 'bg-avatar text-avatar-text', Icon: CheckIcon },
  access: { color: 'bg-avatar text-avatar-text', Icon: CheckIcon },
  assigned: { color: 'bg-avatar text-avatar-text', Icon: CheckIcon },
  mentioned: { color: 'bg-avatar text-avatar-text', Icon: CommentIcon },
  commented: { color: 'bg-avatar text-avatar-text', Icon: CommentIcon },
}
const lostIcon = { color: 'bg-pill-inactive text-pill-inactive-text', Icon: ArchiveIcon }

function Notification({ item }: { item: WorkspaceNotificationItem }) {
  const { tenantId } = useTenant()
  const { markAsRead } = useWorkspaceNotifications()
  const { board, card, member, hasAccess } = item
  const { color, Icon } = hasAccess ? icons[item.kind] : lostIcon
  const boardName = board?.name ?? text.deletedBoard
  const boardLabel = board?.status === 'archived' ? text.archived(boardName) : boardName
  const reference =
    'mt-2 inline-flex max-w-full items-center gap-1.5 rounded-control border border-border px-2.5 py-1.5 text-13'
  const open = () => markAsRead(item.id)

  return (
    <li
      className={`flex items-start gap-3 border-b border-divider px-4 py-4 tablet:gap-3.5 tablet:px-5 ${
        item.isUnread ? 'bg-unread' : ''
      }`}
    >
      {hasAccess && member ? (
        <PersonAvatar name={member.name} color={member.color} photo={member.photo} className="size-[38px] text-12 font-bold" />
      ) : (
        <span className={`grid size-[38px] flex-none place-items-center rounded-full ${color}`}>
          <Icon size={18} />
        </span>
      )}
      <div className="flex min-w-0 flex-1 flex-col items-start gap-x-3.5 gap-y-1 tablet:flex-row">
        <div className="min-w-0 max-w-full wrap-anywhere tablet:flex-1">
          <p className="text-14 leading-normal">
            {text.messages[item.kind](member?.name ?? text.formerMember, boardName)}
          </p>
          <p className="mt-0.5 text-12 text-muted">
            {formatWhen(item.time)} ·{' '}
            {hasAccess && board ? (
              <Link to={paths.workspaceBoard(tenantId, board.id)} onClick={open} className="hover:text-text hover:underline">
                {boardLabel}
              </Link>
            ) : (
              boardLabel
            )}
          </p>
          {hasAccess && board && card && (
            <Link
              to={paths.workspaceCard(tenantId, board.id, card.id)}
              onClick={open}
              className={`${reference} bg-surface text-label hover:border-card-hover hover:text-text`}
            >
              <span className="flex-none font-[family-name:ui-monospace,Menlo,monospace] text-12 text-muted">{card.id}</span>
              {card.title}
            </Link>
          )}
          {!hasAccess && (
            <span className={`${reference} bg-inset text-muted`}>
              <LockIcon size={14} />
              {text.noAccess}
            </span>
          )}
        </div>
        {item.isUnread && (
          <button
            type="button"
            onClick={open}
            className="rounded-[6px] px-1.5 py-1 text-13 font-semibold whitespace-nowrap text-primary hover:bg-primary-soft max-tablet:-ml-1.5 pointer-coarse:min-h-11"
          >
            {text.markOne}
          </button>
        )}
      </div>
      {item.isUnread && (
        <span role="img" aria-label={text.unread} className="mt-2 size-2 flex-none rounded-full bg-primary" />
      )}
    </li>
  )
}
