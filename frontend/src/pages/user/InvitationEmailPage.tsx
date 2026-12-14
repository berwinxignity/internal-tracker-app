import { BrandTile } from '../../components/BrandTile'
import { ButtonLink } from '../../components/ButtonLink'
import { formatTime } from '../../dates'
import { usePlatformSettings } from '../../hooks/usePlatformSettings'
import { useTenant } from '../../hooks/useTenant'
import { useInvitation } from '../../hooks/useWorkspaceAuth'
import { paths } from '../../paths'
import { invitationEmail as text } from '../../text/userPages'
import { UserNotFoundPage } from './UserNotFoundPage'
import { tabTitle } from '../../text/common'

/** How the invitation email looks. The backend will send it. */
export function InvitationEmailPage() {
  const { tenantId } = useTenant()
  const { settings } = usePlatformSettings()
  const { invitation, boards, invitedBy, workspaceName } = useInvitation()
  if (!invitation) return <UserNotFoundPage />
  const subject = text.subject(workspaceName)

  return (
    <div className="flex min-h-dvh flex-col items-center bg-page-tint px-3 py-5 text-text tablet:px-5 tablet:py-10">
      <title>{tabTitle(subject)}</title>
      <main className="w-full max-w-[760px] overflow-hidden rounded-panel border border-border bg-surface">
        <div className="flex flex-col gap-1.5 border-b border-card-border px-[18px] py-4 text-14 tablet:px-[22px]">
          <b className="text-18">{subject}</b>
          <span className="wrap-anywhere text-body">
            <b className="text-text">{settings.name}</b> · {text.to(invitation.email, formatTime(invitation.sentAt))}
          </span>
        </div>
        <div className="flex flex-col items-start gap-[22px] px-[18px] py-6 tablet:px-12 tablet:py-10">
          <div className="flex items-center gap-2.5 text-16 font-bold">
            <BrandTile iconSize={18} className="size-8 rounded-control" />
            {settings.name}
          </div>
          <h1 className="text-22 leading-[1.3] font-bold wrap-anywhere tablet:text-26">
            {text.title(invitation.name.split(' ')[0] ?? '', invitedBy, workspaceName)}
          </h1>
          <p className="text-15 leading-[1.6] text-label">
            {text.added} <b>{invitation.role}</b>.{boards.length > 0 && ` ${text.boards}`}
          </p>
          {boards.length > 0 && (
            <ul className="flex w-full max-w-[420px] flex-col gap-2">
              {boards.map((board) => (
                <li
                  key={board.id}
                  className="flex items-center gap-2.5 rounded-box border border-border px-3 py-2.5 text-14 font-semibold wrap-anywhere"
                >
                  <span
                    className="size-2.5 flex-none rounded-[3px]"
                    style={{ background: `var(--color-board-${board.color})` }}
                  />
                  {board.name}
                </li>
              ))}
            </ul>
          )}
          <ButtonLink to={paths.memberInvitation(tenantId, String(invitation.id))} className="h-12! rounded-box! px-7! text-15!">{text.accept}</ButtonLink>
          <p className="text-13 leading-[1.6] text-muted">{text.note}</p>
        </div>
      </main>
    </div>
  )
}
