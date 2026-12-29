import { useId, useRef, useState, type SubmitEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { Dialog } from '../../components/Dialog'
import { WarningIcon } from '../../components/icons'
import { TextField } from '../../components/TextField'
import { useBoards } from '../../hooks/useBoards'
import { useInvitations } from '../../hooks/useInvitations'
import { ApiError } from '../../api'
import { common } from '../../text/common'
import type { Member } from '../../hooks/usePeople'
import { useShowMessage } from '../../hooks/useShowMessage'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { people } from '../../text/people'
import { validateEmail } from '../../validation'

const text = people.inviteDialog

/** Popup over the Invitations page. */
export function InvitePeoplePage() {
  const navigate = useNavigate()
  const { tenantId, workspace } = useTenant()
  const { boards } = useBoards()
  const { canInvite, invite } = useInvitations()
  const showMessage = useShowMessage()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string>()
  const [name, setName] = useState('')
  const [role, setRole] = useState<Member['role']>('User')
  const [boardIds, setBoardIds] = useState<readonly string[]>([])
  const emailRef = useRef<HTMLInputElement>(null)
  const titleId = useId()
  const roleName = useId()
  const cleanEmail = email.trim().toLowerCase()
  const domain = workspace?.domain.toLowerCase()
  const isOutside = Boolean(domain) && !validateEmail(cleanEmail) && !cleanEmail.endsWith(`@${domain}`)
  const invitations = paths.workspaceInvitations(tenantId)
  /** The tab the popup was opened from. */
  const from = (useLocation().state as { from?: string } | null)?.from
  const close = () => navigate(from ?? invitations)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateEmail(cleanEmail) ?? (canInvite(cleanEmail) ? undefined : text.notAllowed)
    setError(found)
    if (found) return emailRef.current?.focus()
    // A Workspace Admin sees every board anyway.
    try {
      await invite({ email: cleanEmail, name: name.trim(), role, boardIds: role === 'User' ? boardIds : [] })
    } catch (failure) {
      // Someone else on the platform may already use this email.
      setError(failure instanceof ApiError && failure.status === 409 ? text.notAllowed : common.saveFailed)
      return emailRef.current?.focus()
    }
    showMessage(text.sent(cleanEmail))
    navigate(invitations) // to see the new invitation
  }

  return (
    <Dialog labelledBy={titleId} onClose={close}>
      <form noValidate onSubmit={handleSubmit}>
        <div className="px-[18px] pt-[22px] pb-1 tablet:px-[26px]">
          <h2 id={titleId} className="text-20 font-bold">
            {text.title}
          </h2>
          <p className="mt-1.5 text-14 text-muted">{text.intro}</p>
        </div>
        <div className="flex flex-col gap-4 px-[18px] py-4 tablet:px-[26px]">
          <div className="grid items-start gap-3.5 tablet:grid-cols-2">
            <TextField
              ref={emailRef}
              fieldSize="sm"
              type="email"
              label={text.email}
              autoComplete="off"
              value={email}
              error={error}
              onChange={(event) => {
                setEmail(event.target.value)
                setError(undefined)
              }}
            />
            <TextField
              fieldSize="sm"
              label={
                <>
                  {text.name} <span className="text-12 font-normal text-muted">{text.optional}</span>
                </>
              }
              autoComplete="off"
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          {isOutside && (
            <div
              role="status"
              className="flex gap-2.5 rounded-box bg-pill-pending px-3.5 py-3 text-13 leading-normal text-pill-pending-text"
            >
              <WarningIcon size={18} />
              <span>
                {text.outside.before} <b>{domain}</b>. {text.outside.after}
              </span>
            </div>
          )}
          <fieldset className="min-w-0">
            <legend className="mb-2 text-13 font-semibold text-label">{text.role}</legend>
            <div className="grid gap-2 tablet:grid-cols-2">
              {text.roles.map(({ value, about }) => (
                <label
                  key={value}
                  className={`relative cursor-pointer rounded-box border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus ${
                    value === role ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-input-border bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name={roleName}
                    checked={value === role}
                    onChange={() => setRole(value)}
                    className="sr-only"
                  />
                  <b className="block text-14">{value}</b>
                  <span className="text-12 text-muted">{about}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {role === 'User' && boards.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-1.5 text-13 font-semibold text-label">
                {text.boards} <span className="font-normal text-muted">{text.boardsHint}</span>
              </legend>
              <div className="relative grid max-h-[220px] gap-0.5 overflow-y-auto rounded-box border border-border p-1.5 tablet:grid-cols-2">
                {boards.map((board) => (
                  <label
                    key={board.id}
                    className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-control px-2.5 py-2 text-14 hover:bg-inset"
                  >
                    <input
                      type="checkbox"
                      checked={boardIds.includes(board.id)}
                      onChange={(event) =>
                        setBoardIds(
                          event.target.checked ? [...boardIds, board.id] : boardIds.filter((id) => id !== board.id),
                        )
                      }
                      className="size-[17px] flex-none accent-primary"
                    />
                    <span
                      className="size-2.5 flex-none rounded-[3px]"
                      style={{ background: `var(--color-board-${board.color})` }}
                    />
                    <span className="truncate">{board.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
        <div className="flex flex-col-reverse justify-end gap-2.5 border-t border-divider px-[18px] pt-4 pb-[22px] tablet:flex-row tablet:px-[26px]">
          <Button variant="secondary" size="bar" onClick={close}>
            {people.cancel}
          </Button>
          <Button type="submit" size="bar">
            {text.submit}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
