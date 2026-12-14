import { Link, useSearchParams } from 'react-router'
import { Button } from '../../components/Button'
import { BuildingIcon, CheckIcon, ClockIcon, MailIcon, ShieldIcon, WarningIcon } from '../../components/icons'
import { Switch } from '../../components/Switch'
import {
  useAdminNotifications,
  useNotificationPreferences,
  type AdminNotification,
} from '../../hooks/useAdminNotifications'
import { paths } from '../../paths'
import { adminNotifications as text } from '../../text/adminNotifications'
import { tabTitle } from '../../text/common'

type Tab = keyof typeof text.tabs
const tabs: Tab[] = ['all', 'unread', 'read', 'preferences']

export function AdminNotificationsPage() {
  const { notifications, unreadCount, markAllAsRead } = useAdminNotifications()
  // The tab is in the address, so the profile page can link to Preferences.
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = tabs.find((item) => item === searchParams.get('tab')) ?? 'all'
  const counts = { all: notifications.length, unread: unreadCount, read: notifications.length - unreadCount }

  return (
    <main className="flex w-full max-w-[980px] flex-col gap-[18px] px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      <div className="flex min-h-9 items-center justify-between gap-3 tablet:items-end">
        <div>
          <h1 className="text-18 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
          <p className="mt-1.5 text-14 text-muted max-tablet:hidden">{text.intro}</p>
        </div>
        {tab !== 'preferences' && (
          <Button
            variant="secondary"
            size="bar"
            disabled={unreadCount === 0}
            onClick={markAllAsRead}
            className="flex-none max-tablet:h-9 max-tablet:px-3 max-tablet:text-13"
          >
            {text.markAll}
          </Button>
        )}
      </div>
      <nav aria-label={text.title} className="flex flex-wrap gap-x-4 border-b border-border tablet:gap-x-7">
        {tabs.map((item) => (
          <button
            key={item}
            type="button"
            aria-current={item === tab ? 'page' : undefined}
            onClick={() => setSearchParams(item === 'all' ? {} : { tab: item }, { replace: true, preventScrollReset: true })}
            className="-mb-px inline-flex h-10 items-center gap-1.5 border-b-2 border-transparent px-0.5 text-14 font-semibold text-muted aria-[current=page]:border-primary aria-[current=page]:text-text tablet:gap-2 tablet:px-1"
          >
            {text.tabs[item]}
            {item !== 'preferences' && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-pill-inactive px-1.5 text-12 text-pill-inactive-text">
                {counts[item]}
              </span>
            )}
          </button>
        ))}
      </nav>
      {tab === 'preferences' ? (
        <Preferences />
      ) : (
        <NotificationList
          items={notifications.filter((item) => tab === 'all' || item.isUnread === (tab === 'unread'))}
        />
      )}
    </main>
  )
}

const card = 'overflow-hidden rounded-panel border border-card-border bg-surface'

const kinds: Record<AdminNotification['kind'], { color: string; Icon: typeof CheckIcon }> = {
  failed: { color: 'bg-pill-failed text-pill-failed-text', Icon: WarningIcon },
  activated: { color: 'bg-success-soft text-success', Icon: CheckIcon },
  security: { color: 'bg-pill-pending text-pill-pending-text', Icon: ShieldIcon },
  workspace: { color: 'bg-avatar text-avatar-text', Icon: BuildingIcon },
  expired: { color: 'bg-page-tint text-label', Icon: ClockIcon },
  sent: { color: 'bg-avatar text-avatar-text', Icon: MailIcon },
}

function NotificationList({ items }: { items: readonly AdminNotification[] }) {
  const { markAsRead } = useAdminNotifications()

  if (items.length === 0) return <div className={`${card} p-12 text-center text-14 text-muted`}>{text.empty}</div>

  return (
    <ul className={card}>
      {items.map((item) => {
        const { color, Icon } = kinds[item.kind]
        return (
          <li
            key={item.id}
            className={`flex items-start gap-3.5 border-b border-divider px-4 py-4 last:border-b-0 tablet:px-5 ${
              item.isUnread ? 'bg-unread' : ''
            }`}
          >
            <span className={`grid size-[38px] flex-none place-items-center rounded-box ${color}`}>
              <Icon size={19} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-x-3.5 gap-y-1 tablet:flex-row">
              <div className="min-w-0 wrap-anywhere tablet:flex-1">
                <p className="text-14 leading-normal">
                  <b>{item.title}</b> — {item.body}
                </p>
                <p className="mt-1 text-12 text-muted">
                  {item.time} ·{' '}
                  <Link
                    to={item.workspaceId ? paths.adminWorkspace(item.workspaceId) : paths.adminAuditLog}
                    className="text-primary hover:text-primary-hover"
                  >
                    {item.linkText}
                  </Link>
                </p>
              </div>
              {item.isUnread && (
                <button
                  type="button"
                  onClick={() => markAsRead(item.id)}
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
      })}
    </ul>
  )
}

function Preferences() {
  const { preferences, togglePreference } = useNotificationPreferences()
  const words = text.preferences
  const heading =
    'border-b border-card-border bg-inset px-3 py-3 text-left text-12 font-semibold tracking-[.04em] text-body uppercase tablet:px-5'
  const cell = 'border-b border-divider px-3 py-3.5 tablet:px-5'

  return (
    <div className={card}>
      <table className="w-full border-collapse text-14">
        <thead>
          <tr>
            <th className={heading}>{words.notification}</th>
            <th className={`${heading} w-16 tablet:w-[110px]`}>{words.inApp}</th>
            <th className={`${heading} w-16 tablet:w-[110px]`}>{words.email}</th>
          </tr>
        </thead>
        <tbody>
          {preferences.map((item) => (
            <tr key={item.label}>
              <td className={cell}>
                <b className="block font-semibold">{item.label}</b>
                <span className="text-13 text-muted">{item.description}</span>
              </td>
              {(['inApp', 'email'] as const).map((channel) => (
                <td key={channel} className={cell}>
                  <Switch
                    label={`${words[channel]}: ${item.label}`}
                    isOn={item[channel]}
                    disabled={item.isLocked}
                    onToggle={() => togglePreference(item.label, channel)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="bg-inset px-4 py-3.5 text-13 text-muted tablet:px-5">{words.note}</p>
    </div>
  )
}
