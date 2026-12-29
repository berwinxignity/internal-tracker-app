import { useConfirmStatus } from '../../hooks/useConfirmStatus'
import { useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { Button } from '../../components/Button'
import { LeaveDialog } from '../../components/LeaveDialog'
import { PersonAvatar } from '../../components/PersonAvatar'
import { ChangePasswordDialog, ReplaceDeviceDialog } from '../../components/SecurityDialogs'
import { Switch } from '../../components/Switch'
import { TextField } from '../../components/TextField'
import { TimeZoneSelect } from '../../components/TimeZoneSelect'
import { UploadButton } from '../../components/UploadButton'
import { toDay } from '../../dates'
import { formatDate } from '../../formatDate'
import { useSessions } from '../../hooks/useAccountSecurity'
import { useLeave } from '../../hooks/useLeave'
import { usePasswordChanged } from '../../hooks/usePasswordChanged'
import { usePeople } from '../../hooks/usePeople'
import { useIsWorkspaceLoaded } from '../../hooks/useIsWorkspaceLoaded'
import { useShowMessage } from '../../hooks/useShowMessage'
import { useTheme, type Theme } from '../../hooks/useTheme'
import { useWorkspaceSession } from '../../hooks/useWorkspaceAuth'
import { useWorkspaceProfile, useWorkspaceSettings } from '../../hooks/useWorkspaceProfile'
import { workspaceSettings as text } from '../../text/workspaceSettings'
import { findTimeZone } from '../../timeZones'
import { tabTitle } from '../../text/common'

const card = 'flex min-w-0 flex-col gap-3.5 rounded-panel border border-card-border bg-surface p-[18px] tablet:p-[22px]'
const heading = 'text-17 font-semibold'
const description = 'mt-0.5 text-13 text-muted'
const badge = 'inline-flex rounded-[6px] px-2.5 py-[3px] text-12 font-semibold'

/** Profile & Settings. A User has no workspace settings, sets their own leave and chooses only emails. */
export function WorkspaceSettingsPage() {
  const loaded = String(useIsWorkspaceLoaded())
  const isUser = useWorkspaceSession().session?.role === 'User'

  return (
    <main className="px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.title)}</title>
      <h1 className="text-22 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
      <p className="mt-1.5 text-14 text-muted">{isUser ? text.userIntro : text.intro}</p>
      <div className="mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(min(420px,100%),1fr))] items-start gap-5 tablet:mt-6 desktop:mt-7">
        <div className="flex min-w-0 flex-col gap-5">
          <Profile key={loaded} />
          {isUser && <Leave />}
          <Security />
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {!isUser && <WorkspaceSection key={loaded} />}
          <Appearance />
          {isUser ? <EmailNotifications /> : <Notifications />}
          <SignOut />
        </div>
      </div>
    </main>
  )
}

/** '(UTC+08:00) Singapore (SGT)'. */
function zoneLabel(id: string) {
  const zone = findTimeZone(id)
  return zone ? `(${zone.offset}) ${zone.name}` : id
}

function Profile() {
  const { session } = useWorkspaceSession()
  const { currentPerson } = usePeople()
  const { profile, saveProfile } = useWorkspaceProfile()
  const { timeZone: workspaceZone, platformTimeZone } = useWorkspaceSettings()
  const showMessage = useShowMessage()
  const [name, setName] = useState(session?.name ?? '')
  const [photo, setPhoto] = useState(profile.photo)
  const [timeZone, setTimeZone] = useState(profile.timeZone)
  const [errors, setErrors] = useState<{ name?: string; photo?: string }>({})
  const nameRef = useRef<HTMLInputElement>(null)
  const words = text.profile
  const confirm = useConfirmStatus()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setErrors({ name: words.nameRequired })
      return nameRef.current?.focus()
    }
    void confirm.run(() => saveProfile(trimmed, { photo, timeZone }))
    setName(trimmed)
    setErrors({})
    showMessage(words.saved)
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={card}>
      <h2 className={heading}>{words.title}</h2>
      <div className="flex items-center gap-4">
        <PersonAvatar name={name.trim() || (session?.name ?? '')} photo={photo} color={currentPerson.color} className="size-16 text-22 font-semibold" />
        <UploadButton
          label={words.changePhoto}
          types={['image/png', 'image/jpeg', 'image/webp']}
          errorText={words.photoError}
          onPick={(picture) => {
            setPhoto(picture)
            setErrors({ ...errors, photo: undefined })
          }}
          onError={(message) => setErrors({ ...errors, photo: message })}
        />
      </div>
      {errors.photo && (
        <p role="alert" className="text-13 font-medium text-danger">
          {errors.photo}
        </p>
      )}
      <TextField
        ref={nameRef}
        fieldSize="sm"
        label={words.name}
        autoComplete="name"
        maxLength={100}
        value={name}
        error={errors.name}
        onChange={(event) => {
          setName(event.target.value)
          setErrors({ ...errors, name: undefined })
        }}
      />
      <TextField fieldSize="sm" label={words.email} value={session?.email ?? ''} readOnly />
      <div className="flex flex-col gap-1.5">
        <span className="text-13 font-semibold text-label">{words.timeZone}</span>
        <TimeZoneSelect
          label={words.timeZone}
          value={timeZone}
          defaultLabel={words.timeZoneDefault(
            workspaceZone ? zoneLabel(workspaceZone) : text.workspace.platformDefault(zoneLabel(platformTimeZone)),
          )}
          onChange={setTimeZone}
        />
      </div>
      <div className="flex justify-end">
        <Button type="submit" size="bar" status={confirm.status}>
          {words.save}
        </Button>
      </div>
    </form>
  )
}

interface ItemProps {
  icon?: ReactNode
  title: string
  badge?: ReactNode
  detail: string
  action?: ReactNode
}

function Item({ icon, title, badge, detail, action }: ItemProps) {
  return (
    <div className="flex items-center gap-3 border-t border-divider py-3 last:pb-0 tablet:gap-3.5">
      {icon}
      <div className="min-w-0 flex-1">
        <b className="mr-2 text-14">{title}</b>
        {badge}
        <div className={description}>{detail}</div>
      </div>
      {action}
    </div>
  )
}

const itemButton = 'flex-none hover:bg-inset max-tablet:h-9 max-tablet:px-3 max-tablet:text-13'

/** A User's own leave. An admin can also set it for them on Members. */
function Leave() {
  const { me } = usePeople()
  const { getLeave, getOpenCards } = useLeave()
  const showMessage = useShowMessage()
  const [isOpen, setIsOpen] = useState(false)
  const words = text.leave
  if (!me) return null
  const found = getLeave(me.id)

  return (
    <section className={card}>
      <div>
        <h2 className={heading}>{words.title}</h2>
        <p className={description}>{words.intro}</p>
      </div>
      <div
        role={found ? 'status' : undefined}
        className={`flex flex-wrap items-center gap-3 text-14 ${found ? 'rounded-box border border-notice-border bg-notice px-3.5 py-3 text-notice-text' : ''}`}
      >
        <span className={`min-w-[200px] flex-1 ${found ? '' : 'text-body'}`}>
          {found ? (
            <>
              <b>{words.away(formatDate(found.start), formatDate(found.end))}</b> {words.handed(found.handovers.length, found.shouldGiveBack)}
            </>
          ) : (
            words.available(getOpenCards(me.id).length)
          )}
        </span>
        <Button variant="secondary" size="bar" className={itemButton} onClick={() => setIsOpen(true)}>
          {found ? words.edit : words.set}
        </Button>
      </div>
      {isOpen && (
        <LeaveDialog
          member={me}
          onClose={() => setIsOpen(false)}
          onDone={(message) => {
            showMessage(message)
            setIsOpen(false)
          }}
        />
      )}
    </section>
  )
}

function EmailNotifications() {
  const { session } = useWorkspaceSession()
  const { profile, togglePreference } = useWorkspaceProfile()
  const words = text.emailNotifications

  return (
    <section id="notifications" className={`${card} gap-0!`}>
      <h2 className={heading}>{words.title}</h2>
      <p className={`${description} mb-2.5 wrap-anywhere`}>{words.intro(session?.email ?? '')}</p>
      {words.rows.map((row) => {
        const item = profile.preferences.find(({ label }) => label === row.key)
        return (
          <Item
            key={row.key}
            title={row.label}
            detail={row.detail}
            action={
              <Switch label={`${text.notifications.email}: ${row.label}`} isOn={item?.email ?? false} onToggle={() => togglePreference(row.key, 'email')} />
            }
          />
        )
      })}
    </section>
  )
}

function Security() {
  const { isPasswordAllowed, changePassword } = useWorkspaceProfile()
  const { sessions, signOut } = useSessions()
  const hasOthers = sessions.some((item) => !item.isCurrent)
  const passwordChangedAt = usePasswordChanged()
  const showMessage = useShowMessage()
  const [dialog, setDialog] = useState<'password' | 'replace'>()
  const close = () => setDialog(undefined)
  const words = text.security

  return (
    <section className={`${card} gap-0!`}>
      <h2 className={heading}>{words.title}</h2>
      <p className={`${description} mb-2.5`}>{words.intro}</p>
      <Item
        title={words.password}
        detail={passwordChangedAt ? words.passwordSet(formatDate(toDay(passwordChangedAt))) : ''}
        action={
          <Button variant="secondary" size="bar" className={itemButton} onClick={() => setDialog('password')}>
            {words.change}
          </Button>
        }
      />
      <Item
        title={words.authenticator}
        badge={
          <span className="inline-flex rounded-full bg-success-soft px-2 py-0.5 text-11 font-semibold text-success">
            {words.on}
          </span>
        }
        detail={words.required}
        action={
          <Button variant="secondary" size="bar" className={itemButton} onClick={() => setDialog('replace')}>
            {words.replace}
          </Button>
        }
      />
      <Item
        title={words.sessions}
        detail={sessions.map((item) => (item.isCurrent ? words.thisDevice(item.name) : item.name)).join(' · ')}
        action={
          <Button
            variant="secondary"
            size="bar"
            className={itemButton}
            disabled={!hasOthers}
            onClick={() => void signOut().then(() => showMessage(words.signedOutOthers))}
          >
            {words.signOutOthers}
          </Button>
        }
      />
      <Item title={words.auto} detail={words.autoIntro} />
      {dialog === 'password' && (
        <ChangePasswordDialog isAllowed={isPasswordAllowed} onChange={changePassword} onClose={close} />
      )}
      {dialog === 'replace' && <ReplaceDeviceDialog onClose={close} />}
    </section>
  )
}

function WorkspaceSection() {
  const { session } = useWorkspaceSession()
  const { timeZone, platformTimeZone, saveTimeZone } = useWorkspaceSettings()
  const showMessage = useShowMessage()
  const [draft, setDraft] = useState(timeZone)
  const words = text.workspace
  const confirm = useConfirmStatus()

  return (
    <section className={card}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={heading}>{words.title}</h2>
          <p className={description}>{words.intro(session?.workspaceName ?? '')}</p>
        </div>
        <span className={`${badge} bg-avatar text-avatar-text`}>{words.badge}</span>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-13 font-semibold text-label">{words.timeZone}</span>
        <TimeZoneSelect
          label={words.timeZone}
          value={draft}
          defaultLabel={words.timeZoneDefault(zoneLabel(platformTimeZone))}
          onChange={setDraft}
        />
        <span className="text-12 text-muted">{words.hint}</span>
      </div>
      <div className="flex justify-end">
        <Button
          size="bar"
          status={confirm.status}
          onClick={() => {
            void confirm.run(() => saveTimeZone(draft))
            showMessage(words.saved)
          }}
        >
          {words.save}
        </Button>
      </div>
    </section>
  )
}

const themes: { value: Theme; side: string; page: string; box: string }[] = [
  { value: 'light', side: 'bg-preview-light-box', page: 'bg-preview-light', box: 'bg-preview-light-line' },
  { value: 'dark', side: 'bg-preview-dark-box', page: 'bg-preview-dark', box: 'bg-preview-dark-line' },
  {
    value: 'system',
    side: 'bg-linear-to-b from-preview-light-box from-50% to-preview-dark-box to-50%',
    page: 'bg-linear-to-r from-preview-light from-50% to-preview-dark to-50%',
    box: 'bg-linear-to-r from-preview-light-line from-50% to-preview-dark-line to-50%',
  },
]

function Appearance() {
  const { theme, setTheme } = useTheme()
  const words = text.appearance

  return (
    <section className={card}>
      <div>
        <h2 className={heading}>{words.title}</h2>
        <p className={description}>{words.intro}</p>
      </div>
      <fieldset className="grid grid-cols-3 gap-2 tablet:gap-3">
        <legend className="sr-only">{words.label}</legend>
        {themes.map(({ value, side, page, box }) => (
          <label
            key={value}
            className="relative min-w-0 cursor-pointer rounded-panel border border-input-border bg-surface p-1.5 has-checked:border-primary has-checked:ring-2 has-checked:ring-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus tablet:p-2"
          >
            <input
              type="radio"
              name="theme"
              className="sr-only"
              checked={theme === value}
              onChange={() => setTheme(value)}
            />
            <span className="flex h-[74px] overflow-hidden rounded-control border border-border">
              <span className={`w-[30%] ${side}`} />
              <span className={`flex flex-1 gap-[5px] p-2 ${page}`}>
                <span className={`flex-1 rounded-[4px] ${box}`} />
                <span className={`flex-1 rounded-[4px] ${box}`} />
              </span>
            </span>
            <span className="block px-0.5 pt-2 text-14 font-semibold">{words[value]}</span>
          </label>
        ))}
      </fieldset>
    </section>
  )
}

function Notifications() {
  const { profile, togglePreference } = useWorkspaceProfile()
  const words = text.notifications
  const headCell =
    'border-b border-card-border py-2 text-left text-12 font-semibold tracking-[.04em] text-body uppercase'
  const cell = 'border-b border-divider py-2.5'

  return (
    // The Preferences button of the Notifications page links here.
    <section id="notifications" className={card}>
      <div>
        <h2 className={heading}>{words.title}</h2>
        <p className={description}>{words.intro}</p>
      </div>
      <table className="w-full border-collapse text-14">
        <thead>
          <tr>
            <th className={headCell}>{words.event}</th>
            <th className={`${headCell} w-20`}>{words.inApp}</th>
            <th className={`${headCell} w-[70px]`}>{words.email}</th>
          </tr>
        </thead>
        <tbody>
          {profile.preferences.map((item) => (
            <tr key={item.label}>
              <td className={`${cell} pr-3`}>{item.label}</td>
              {(['inApp', 'email'] as const).map((channel) => (
                <td key={channel} className={cell}>
                  <Switch
                    label={`${words[channel]}: ${item.label}`}
                    isOn={item[channel]}
                    onToggle={() => togglePreference(item.label, channel)}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function SignOut() {
  const { signOut } = useWorkspaceSession()

  return (
    <section className={`${card} flex-row! items-center gap-4!`}>
      <div className="min-w-0 flex-1">
        <h2 className={heading}>{text.signOut.title}</h2>
        <p className={description}>{text.signOut.intro}</p>
      </div>
      {/* The layout then shows the sign-in page. */}
      <Button variant="dangerOutline" size="bar" className="flex-none" onClick={signOut}>
        {text.signOut.title}
      </Button>
    </section>
  )
}
