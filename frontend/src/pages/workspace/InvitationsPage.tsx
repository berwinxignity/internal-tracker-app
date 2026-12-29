import { Outlet } from 'react-router'
import { toDay } from '../../dates'
import { formatDate } from '../../formatDate'
import { useBoards } from '../../hooks/useBoards'
import { useInvitations, type Invitation } from '../../hooks/useInvitations'
import { ApiError } from '../../api'
import { common } from '../../text/common'
import { useWorkspaceLayout } from '../../hooks/useWorkspaceLayout'
import { people } from '../../text/people'

const text = people.invitations
const heading =
  'border-b border-card-border bg-inset px-4 py-3 text-left text-12 font-semibold tracking-[.04em] whitespace-nowrap text-body uppercase'
const cell = 'border-b border-divider px-4 py-[13px] whitespace-nowrap'

const pillColors: Record<Invitation['status'], string> = {
  Pending: 'bg-pill-pending text-pill-pending-text',
  Accepted: 'bg-success-soft text-success',
  Expired: 'bg-pill-inactive text-pill-inactive-text',
  Revoked: 'bg-pill-failed text-pill-failed-text',
}

export function InvitationsPage() {
  const layout = useWorkspaceLayout()
  const { invitations, resend, revoke } = useInvitations()
  const { boards, archived } = useBoards()

  function getBoards({ role, boardIds }: Invitation) {
    if (role === 'Workspace Admin') return people.members.allBoards
    if (boardIds.length === 0) return text.none
    if (boardIds.length > 1) return people.members.boards(boardIds.length)
    return [...boards, ...archived].find((board) => board.id === boardIds[0])?.name ?? text.none
  }

  function getNote({ status, hasFailed, hoursLeft, name, revokedBy }: Invitation) {
    if (status === 'Expired') return text.expired
    if (status === 'Revoked') return text.revokedBy(revokedBy ?? '')
    if (status === 'Accepted') return name ? text.joinedAs(name) : text.accepted
    return hasFailed ? text.failed : text.expiresIn(hoursLeft)
  }

  function getButtons({ id, status, email }: Invitation) {
    const button = (label: string, color: string, onClick: () => void) => (
      <button
        key={label}
        type="button"
        aria-label={text.actionFor(label, email)}
        onClick={onClick}
        className={`rounded-[6px] px-2 py-1.5 text-13 font-semibold pointer-coarse:min-h-11 ${color}`}
      >
        {label}
      </button>
    )
    const blue = 'text-link hover:bg-primary-soft'
    const sendAgain = () =>
      void resend(id).then(
        () => layout.showMessage(text.resent(email)),
        (failure) => layout.showMessage(failure instanceof ApiError && failure.status === 429 ? text.tooMany : common.saveFailed),
      )
    if (status === 'Expired') return [button(text.sendNew, blue, sendAgain)]
    if (status !== 'Pending') return []
    return [
      button(text.resend, blue, sendAgain),
      button(text.revoke, 'text-danger hover:bg-danger-soft', () => {
        void revoke(id).then(() => layout.showMessage(text.revoked(email)), () => undefined)
      }),
    ]
  }

  const rows = invitations.map((invitation) => ({
    invitation,
    email: (
      <span className="block min-w-0 wrap-anywhere">
        <b className="block font-semibold">{invitation.email}</b>
        <span
          className={`text-12 ${invitation.status === 'Pending' && invitation.hasFailed ? 'text-danger' : 'text-muted'}`}
        >
          {getNote(invitation)}
        </span>
      </span>
    ),
    boards: getBoards(invitation),
    sent: formatDate(toDay(invitation.sentAt)),
    pill: (
      <span
        className={`inline-flex flex-none rounded-full px-2.5 py-[3px] text-12 font-semibold ${pillColors[invitation.status]}`}
      >
        {invitation.status}
      </span>
    ),
    buttons: getButtons(invitation),
  }))

  return (
    <div className="overflow-hidden rounded-panel border border-card-border bg-surface">
      {rows.length === 0 && <p className="p-4 text-14 text-muted">{text.empty}</p>}
      {/* Smaller screens show a list, because the table does not fit. */}
      <ul className="min-[1280px]:hidden">
        {rows.map(({ invitation, email, boards: boardNames, sent, pill, buttons }) => (
          <li key={invitation.id} className="flex flex-col gap-3 border-b border-divider px-4 py-3.5 text-14 last:border-b-0">
            <div className="flex items-start justify-between gap-3">
              {email}
              {pill}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-13 tablet:grid-cols-3">
              {[
                [text.columns.role, invitation.role],
                [text.columns.boards, boardNames],
                [text.columns.sent, sent],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-12 text-muted">{label}</dt>
                  <dd className="wrap-anywhere">{value}</dd>
                </div>
              ))}
            </dl>
            {buttons.length > 0 && <div className="-mx-2 -mb-1.5 flex gap-2">{buttons}</div>}
          </li>
        ))}
      </ul>
      {rows.length > 0 && (
        <table className="hidden w-full border-collapse text-14 min-[1280px]:table">
          <thead>
            <tr>
              <th className={heading}>{text.columns.email}</th>
              <th className={heading}>{text.columns.role}</th>
              <th className={heading}>{text.columns.boards}</th>
              <th className={heading}>{text.columns.status}</th>
              <th className={heading}>{text.columns.sent}</th>
              <th className={`${heading} text-right`}>{text.columns.actions}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ invitation, email, boards: boardNames, sent, pill, buttons }) => (
              <tr key={invitation.id}>
                <td className={cell}>{email}</td>
                <td className={cell}>{invitation.role}</td>
                <td className={`${cell} text-body`}>{boardNames}</td>
                <td className={cell}>{pill}</td>
                <td className={`${cell} text-body`}>{sent}</td>
                <td className={`${cell} text-right`}>{buttons}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {/* The Invite people popup. */}
      <Outlet context={layout} />
    </div>
  )
}
