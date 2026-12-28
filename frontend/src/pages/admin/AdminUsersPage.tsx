import { useId, useRef, useState, type SubmitEvent } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { CheckCircleIcon } from '../../components/icons'
import { PageHeading } from '../../components/PageHeading'
import { TextField } from '../../components/TextField'
import { formatDate } from '../../formatDate'
import { useAdminSession } from '../../hooks/useAdminSession'
import { usePending } from '../../hooks/usePending'
import { useAdminUsers, type ActionResult, type AdminUser } from '../../hooks/useAdminUsers'
import { showNotice } from '../../notice'
import { paths } from '../../paths'
import { adminUsers as text } from '../../text/adminUsers'
import { validateEmail } from '../../validation'
import { common, tabTitle } from '../../text/common'

type Action = keyof typeof text.actions
type ConfirmAction = keyof typeof text.confirm

const pillColors: Record<AdminUser['status'], string> = {
  Active: 'bg-success-soft text-success',
  Invited: 'bg-pill-pending text-pill-pending-text',
  Inactive: 'bg-pill-inactive text-pill-inactive-text',
}

export function AdminUsersPage() {
  const navigate = useNavigate()
  const { session } = useAdminSession()
  const { users, invite, resend, revokeInvitation, deactivate, reactivate, resetMfa } = useAdminUsers()
  const [isInviting, setIsInviting] = useState(false)
  const [confirming, setConfirming] = useState<{ action: ConfirmAction; user: AdminUser }>()
  const [notice, setNotice] = useState<string>()

  function getActions(user: AdminUser): Action[] {
    if (user.status === 'Invited') return ['resend', 'revoke']
    if (user.status === 'Inactive') return ['reactivate']
    // Nobody can deactivate themselves, so at least one admin always stays active.
    return [user.email === session?.email ? 'edit' : 'deactivate', 'resetMfa']
  }

  /** The green message, only for what was really saved. */
  function report(result: ActionResult, message: string) {
    if (result === 'done') setNotice(message)
    else if (result === 'no_mail') showNotice(common.emailNotSent)
  }

  function start(action: Action, user: AdminUser) {
    setNotice(undefined)
    if (action === 'edit') {
      navigate(paths.adminProfile)
    } else if (action === 'resend') {
      void resend(user.email).then((result) => report(result, text.done.resent(user.name)))
    } else if (action === 'reactivate') {
      void reactivate(user.email).then((result) => report(result, text.done.reactivate(user.name)))
    } else {
      setConfirming({ action, user })
    }
  }

  function confirm(action: ConfirmAction, user: AdminUser) {
    const run = { deactivate, resetMfa, revoke: revokeInvitation }[action]
    void run(user.email).then((result) => report(result, text.done[action](user.name)))
    setConfirming(undefined)
  }

  const rows = users.map((user) => ({
    user,
    mfa: user.mfaSince ? text.enrolled(formatDate(user.mfaSince)) : text.notEnrolled,
    lastSignIn: user.lastSignIn ?? text.none,
    buttons: getActions(user).map((action) => (
      <button
        key={action}
        type="button"
        aria-label={text.actionFor(text.actions[action], user.name)}
        onClick={() => start(action, user)}
        className="rounded-[6px] px-2 py-1.5 text-13 font-semibold text-link hover:bg-primary-soft pointer-coarse:min-h-11"
      >
        {text.actions[action]}
      </button>
    )),
  }))

  const heading =
    'border-b border-card-border bg-inset px-4 py-3 text-12 font-semibold tracking-[.04em] whitespace-nowrap text-body uppercase'
  const cell = 'border-b border-divider px-4 py-3.5 whitespace-nowrap'

  return (
    <main className="flex flex-col gap-5 px-4 pt-[18px] pb-7 tablet:px-6 tablet:pt-6 tablet:pb-9 desktop:px-8 desktop:pt-7 desktop:pb-10">
      <title>{tabTitle(text.pageTitle)}</title>
      <PageHeading title={text.title} intro={text.intro} addLabel={text.invite} onAdd={() => setIsInviting(true)} />

      {notice && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-panel border border-success-box-border bg-success-box px-[18px] py-3.5 text-14 text-success"
        >
          <CheckCircleIcon size={20} />
          {notice}
        </div>
      )}

      <div className="overflow-hidden rounded-panel border border-card-border bg-surface">
        {/* Phones and tablets show a list, because the table does not fit. */}
        <ul className="desktop:hidden">
          {rows.map(({ user, mfa, lastSignIn, buttons }) => (
            <li key={user.email} className="flex flex-col gap-3 border-b border-divider px-4 pt-4 pb-2 last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <Person user={user} />
                <StatusPill status={user.status} />
              </div>
              <dl className="grid grid-cols-2 gap-x-4 text-13">
                <div>
                  <dt className="text-12 text-muted">{text.columns.mfa}</dt>
                  <dd>{mfa}</dd>
                </div>
                <div>
                  <dt className="text-12 text-muted">{text.columns.lastSignIn}</dt>
                  <dd>{lastSignIn}</dd>
                </div>
              </dl>
              <div className="-mx-2 flex gap-2">{buttons}</div>
            </li>
          ))}
        </ul>
        <table className="hidden w-full border-collapse text-14 desktop:table">
          <thead>
            <tr>
              <th className={`${heading} text-left`}>{text.columns.name}</th>
              <th className={`${heading} text-left`}>{text.columns.status}</th>
              <th className={`${heading} text-left`}>{text.columns.mfa}</th>
              <th className={`${heading} text-left`}>{text.columns.lastSignIn}</th>
              <th className={`${heading} text-right`}>{text.columns.actions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ user, mfa, lastSignIn, buttons }) => (
              <tr key={user.email}>
                <td className={cell}>
                  <Person user={user} />
                </td>
                <td className={cell}>
                  <StatusPill status={user.status} />
                </td>
                <td className={`${cell} text-13 text-body`}>{mfa}</td>
                <td className={`${cell} text-body`}>{lastSignIn}</td>
                <td className={`${cell} text-right`}>{buttons}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isInviting && (
        <InviteDialog
          existingEmails={users.map((user) => user.email)}
          onClose={() => setIsInviting(false)}
          onInvite={async (name, email) => {
            setNotice(undefined)
            const result = await invite(name, email)
            if (result === 'email_used') return text.inviteDialog.emailUsed
            if (result === 'failed') return common.serverError
            report(result, text.done.invited(name))
            setIsInviting(false)
          }}
        />
      )}
      {confirming && (
        <ConfirmDialog
          action={confirming.action}
          name={confirming.user.name}
          onClose={() => setConfirming(undefined)}
          onConfirm={() => confirm(confirming.action, confirming.user)}
        />
      )}
    </main>
  )
}

function StatusPill({ status }: { status: AdminUser['status'] }) {
  return (
    <span className={`inline-flex flex-none rounded-full px-2.5 py-[3px] text-12 font-semibold ${pillColors[status]}`}>
      {status}
    </span>
  )
}

function Person({ user }: { user: AdminUser }) {
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')

  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden="true"
        className={`grid size-9 flex-none place-items-center rounded-full text-13 font-semibold ${
          user.status === 'Active' ? 'bg-avatar text-avatar-text' : pillColors[user.status]
        }`}
      >
        {initials}
      </span>
      <span className="min-w-0 wrap-anywhere">
        <b className="block text-14 font-semibold">{user.name}</b>
        <span className="text-13 text-muted">{user.email}</span>
      </span>
    </div>
  )
}

const dialogBody = 'flex flex-col gap-[18px] px-[18px] py-6 tablet:px-7 tablet:py-[26px]'
const dialogButtons = 'flex flex-col-reverse justify-end gap-2.5 tablet:flex-row'

interface ConfirmDialogProps {
  action: ConfirmAction
  name: string
  onClose: () => void
  onConfirm: () => void
}

function ConfirmDialog({ action, name, onClose, onConfirm }: ConfirmDialogProps) {
  const titleId = useId()
  const words = text.confirm[action]

  return (
    <Dialog size="sm" labelledBy={titleId} onClose={onClose}>
      <div className={dialogBody}>
        <h2 id={titleId} className="text-19 font-bold wrap-anywhere">
          {words.title(name)}
        </h2>
        <p className="text-14 leading-[1.6] text-body">{words.body}</p>
        <div className={dialogButtons}>
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button variant="danger" size="bar" onClick={onConfirm}>
            {words.submit}
          </Button>
        </div>
      </div>
    </Dialog>
  )
}

interface InviteDialogProps {
  existingEmails: string[]
  onClose: () => void
  /** Returns what is wrong with the email, if the server refused it. */
  onInvite: (name: string, email: string) => Promise<string | undefined>
}

function InviteDialog({ existingEmails, onClose, onInvite }: InviteDialogProps) {
  const titleId = useId()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({})
  const nameRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const { isPending, run } = usePending()

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    const found = {
      name: name.trim() ? undefined : text.inviteDialog.nameRequired,
      email: validateEmail(email) ?? (existingEmails.includes(cleanEmail) ? text.inviteDialog.duplicate : undefined),
    }
    setErrors(found)
    if (found.name) return nameRef.current?.focus()
    if (found.email) return emailRef.current?.focus()
    if (isPending) return
    const refused = await run(() => onInvite(name.trim(), cleanEmail))
    if (refused) setErrors({ email: refused })
  }

  return (
    <Dialog size="md" labelledBy={titleId} onClose={onClose}>
      <form noValidate onSubmit={handleSubmit} className={dialogBody}>
        <div>
          <h2 id={titleId} className="text-19 font-bold">
            {text.inviteDialog.title}
          </h2>
          <p className="mt-1.5 text-14 text-muted">{text.inviteDialog.intro}</p>
        </div>
        <div className="grid items-start gap-3.5 tablet:grid-cols-2">
          <TextField
            ref={nameRef}
            fieldSize="sm"
            label={text.inviteDialog.name}
            autoComplete="off"
            value={name}
            error={errors.name}
            onChange={(event) => {
              setName(event.target.value)
              setErrors((current) => ({ ...current, name: undefined }))
            }}
          />
          <TextField
            ref={emailRef}
            fieldSize="sm"
            label={text.inviteDialog.email}
            type="email"
            autoComplete="off"
            value={email}
            error={errors.email}
            onChange={(event) => {
              setEmail(event.target.value)
              setErrors((current) => ({ ...current, email: undefined }))
            }}
          />
        </div>
        <div className={dialogButtons}>
          <Button variant="secondary" size="bar" onClick={onClose}>
            {text.cancel}
          </Button>
          <Button type="submit" size="bar" disabled={isPending}>
            {text.inviteDialog.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
