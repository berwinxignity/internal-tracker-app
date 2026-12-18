import { useConfirmStatus } from '../../hooks/useConfirmStatus'
import { useRef, useState, type ReactNode, type SubmitEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { ChevronRightIcon, ComputerIcon, KeyIcon, LockIcon, PhoneIcon } from '../../components/icons'
import { ChangePasswordDialog, RecoveryCodesDialog, ReplaceDeviceDialog } from '../../components/SecurityDialogs'
import { SuccessMessage } from '../../components/SuccessMessage'
import { TextField } from '../../components/TextField'
import { TimeZoneSelect } from '../../components/TimeZoneSelect'
import { UploadButton } from '../../components/UploadButton'
import { toDay } from '../../dates'
import { formatDate } from '../../formatDate'
import { useAdminProfile } from '../../hooks/useAdminProfile'
import { useAdminSession } from '../../hooks/useAdminSession'
import { useAuthenticatorSetup } from '../../hooks/useAuthenticatorSetup'
import { usePasswordChanged } from '../../hooks/usePasswordChanged'
import { usePlatformSettings } from '../../hooks/usePlatformSettings'
import { paths } from '../../paths'
import { adminProfile as text } from '../../text/adminProfile'
import { findTimeZone } from '../../timeZones'
import { tabTitle } from '../../text/common'

const card = 'flex min-w-0 flex-col rounded-panel border border-card-border bg-surface p-[18px] tablet:p-6'

export function AdminProfilePage() {
  return (
    <main className="px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      <h1 className="text-22 font-bold tracking-[-.01em] tablet:text-26">{text.title}</h1>
      <p className="mt-1.5 text-14 text-muted">{text.intro}</p>
      <div className="mt-5 grid grid-cols-[repeat(auto-fit,minmax(min(400px,100%),1fr))] items-start gap-5 desktop:mt-7">
        <Details />
        <div className="flex min-w-0 flex-col gap-5">
          <Security />
          <Sessions />
          <Link
            to={`${paths.adminNotifications}?tab=preferences`}
            className="flex items-center gap-4 rounded-panel border border-card-border bg-surface p-[18px] tablet:px-6"
          >
            <span className="flex-1">
              <b className="block text-14">{text.preferences.title}</b>
              <span className="text-13 text-muted">{text.preferences.intro}</span>
            </span>
            <span className="text-muted">
              <ChevronRightIcon size={20} />
            </span>
          </Link>
          <SignOut />
        </div>
      </div>
    </main>
  )
}

function Details() {
  const { session, rename } = useAdminSession()
  const { profile, updateProfile } = useAdminProfile()
  const { settings } = usePlatformSettings()
  const [name, setName] = useState(session?.name ?? '')
  const [photo, setPhoto] = useState(profile.photo)
  const [timeZone, setTimeZone] = useState(profile.timeZone)
  const [errors, setErrors] = useState<{ name?: string; photo?: string }>({})
  const [isSaved, setIsSaved] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  const platformZone = findTimeZone(settings.timeZone)

  const confirm = useConfirmStatus()

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setErrors({ name: text.nameRequired })
      return nameRef.current?.focus()
    }
    void confirm.run(() => {
      rename(name.trim())
      updateProfile({ photo, timeZone })
    })
    setErrors({})
    setIsSaved(true)
  }

  function changePhoto(next: string | null) {
    setPhoto(next)
    setErrors({ ...errors, photo: undefined })
    setIsSaved(false)
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={`${card} gap-4`}>
      <div className="flex items-center gap-[18px]">
        <Avatar name={name} photo={photo} className="size-[72px] text-24" />
        <div className="flex flex-wrap gap-2">
          <UploadButton
            label={text.changePhoto}
            types={['image/png', 'image/jpeg', 'image/webp']}
            errorText={text.photoError}
            onPick={changePhoto}
            onError={(message) => setErrors({ ...errors, photo: message })}
          />
          <button type="button" onClick={() => changePhoto(null)} className="h-10 px-4 text-14 font-semibold text-body">
            {text.remove}
          </button>
        </div>
      </div>
      {errors.photo && (
        <p role="alert" className="text-13 font-medium text-danger">
          {errors.photo}
        </p>
      )}
      <TextField
        ref={nameRef}
        fieldSize="sm"
        label={text.name}
        autoComplete="name"
        maxLength={100}
        value={name}
        error={errors.name}
        onChange={(event) => {
          setName(event.target.value)
          setErrors({ ...errors, name: undefined })
          setIsSaved(false)
        }}
      />
      <TextField fieldSize="sm" label={text.email} value={session?.email ?? ''} hint={text.emailHint} readOnly />
      <TextField fieldSize="sm" label={text.role} value={text.roleValue} readOnly />
      <div className="flex flex-col gap-1.5">
        <span className="text-13 font-semibold text-label">{text.timeZone}</span>
        <TimeZoneSelect
          label={text.timeZone}
          value={timeZone}
          defaultLabel={text.timeZoneDefault(
            platformZone ? `(${platformZone.offset}) ${platformZone.name}` : settings.timeZone,
          )}
          onChange={(next) => {
            setTimeZone(next)
            setIsSaved(false)
          }}
        />
      </div>
      {isSaved && <SuccessMessage>{text.saved}</SuccessMessage>}
      <div className="flex justify-end">
        <Button type="submit" size="bar" status={confirm.status}>
          {text.save}
        </Button>
      </div>
    </form>
  )
}

interface ItemProps {
  icon: ReactNode
  iconColor: string
  title: string
  badge?: ReactNode
  detail: string
  action?: ReactNode
}

function Item({ icon, iconColor, title, badge, detail, action }: ItemProps) {
  return (
    <div className="flex items-center gap-3 border-t border-divider py-3.5 last:pb-0 tablet:gap-3.5">
      <span className={`grid size-10 flex-none place-items-center rounded-box ${iconColor}`}>{icon}</span>
      <div className="min-w-0 flex-1">
        <b className="mr-2 text-14">{title}</b>
        {badge}
        <div className="mt-0.5 text-13 text-muted">{detail}</div>
      </div>
      {action}
    </div>
  )
}

function Security() {
  const { profile, isPasswordAllowed, changePassword, replaceDevice, regenerateRecoveryCodes } = useAdminProfile()
  const passwordChangedAt = usePasswordChanged()
  const { verifyCode } = useAdminSession()
  const { qrPath, setupKey } = useAuthenticatorSetup()
  const [dialog, setDialog] = useState<'password' | 'replace' | 'codes'>()
  const close = () => setDialog(undefined)
  const words = text.security

  const openButton = (label: string, name: typeof dialog) => (
    <Button
      variant="secondary"
      size="bar"
      className="flex-none hover:bg-inset max-tablet:h-9 max-tablet:px-3 max-tablet:text-13"
      onClick={() => setDialog(name)}
    >
      {label}
    </Button>
  )

  return (
    <section className={card}>
      <h2 className="text-17 font-semibold">{words.title}</h2>
      <p className="mt-0.5 mb-3.5 text-13 text-muted">{words.intro}</p>
      <Item
        icon={<LockIcon size={20} />}
        iconColor="bg-primary-soft text-link-strong"
        title={words.password}
        detail={passwordChangedAt ? words.passwordChanged(formatDate(toDay(passwordChangedAt))) : ''}
        action={openButton(words.change, 'password')}
      />
      <Item
        icon={<PhoneIcon size={20} />}
        iconColor="bg-success-soft text-success"
        title={words.authenticator}
        badge={
          <span className="inline-flex rounded-full bg-success-soft px-2 py-0.5 text-11 font-semibold text-success">
            {words.on}
          </span>
        }
        detail={words.enrolled(formatDate(profile.mfaSince))}
        action={openButton(words.replace, 'replace')}
      />
      <Item
        icon={<KeyIcon size={20} />}
        iconColor="bg-pill-pending text-pill-pending-text"
        title={words.codes}
        detail={words.unused(profile.unusedRecoveryCodes)}
        action={openButton(words.regenerate, 'codes')}
      />
      {dialog === 'password' && (
        <ChangePasswordDialog isAllowed={isPasswordAllowed} onChange={changePassword} onClose={close} />
      )}
      {dialog === 'replace' && (
        <ReplaceDeviceDialog
          qrPath={qrPath}
          setupKey={setupKey}
          verifyCode={verifyCode}
          onReplace={replaceDevice}
          onClose={close}
        />
      )}
      {dialog === 'codes' && (
        <RecoveryCodesDialog verifyCode={verifyCode} onRegenerate={regenerateRecoveryCodes} onClose={close} />
      )}
    </section>
  )
}

function Sessions() {
  const { profile, signOutDevices } = useAdminProfile()
  const words = text.sessions
  const others = profile.devices.filter((device) => !device.isCurrent)

  return (
    <section className={card}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-17 font-semibold">{words.title}</h2>
        {others.length > 0 && (
          <button
            type="button"
            onClick={() => signOutDevices(others.map((device) => device.id))}
            className="-my-3 py-3 text-right text-14 font-semibold text-danger"
          >
            {words.signOutOthers}
          </button>
        )}
      </div>
      {profile.devices.map((device) => (
        <Item
          key={device.id}
          icon={device.kind === 'phone' ? <PhoneIcon size={20} /> : <ComputerIcon size={20} />}
          iconColor="bg-page-tint text-label"
          title={device.name}
          badge={device.isCurrent && <span className="text-12 font-semibold text-success">{words.thisDevice}</span>}
          detail={device.detail}
          action={
            !device.isCurrent && (
              <Button
                variant="secondary"
                size="xs"
                className="flex-none whitespace-nowrap"
                aria-label={words.signOutDevice(device.name)}
                onClick={() => signOutDevices([device.id])}
              >
                {words.signOut}
              </Button>
            )
          }
        />
      ))}
    </section>
  )
}

function SignOut() {
  const navigate = useNavigate()
  const { signOut } = useAdminSession()

  return (
    <section className="flex items-center gap-4 rounded-panel border border-card-border bg-surface p-[18px] tablet:p-6">
      <div className="min-w-0 flex-1">
        <h2 className="text-17 font-semibold">{text.signOut.title}</h2>
        <p className="mt-0.5 text-13 text-muted">{text.signOut.intro}</p>
      </div>
      <Button
        variant="dangerOutline"
        size="bar"
        className="flex-none"
        onClick={() => {
          signOut()
          navigate(paths.adminSignIn)
        }}
      >
        {text.signOut.title}
      </Button>
    </section>
  )
}
