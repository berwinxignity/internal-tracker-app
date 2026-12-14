import { ButtonLink } from '../../components/ButtonLink'
import { EmptyPage } from '../../components/EmptyPage'
import { NotFoundIcon } from '../../components/icons'
import { useTenant } from '../../hooks/useTenant'
import { useApplyTheme } from '../../hooks/useTheme'
import { paths } from '../../paths'
import { userNotFound as text } from '../../text/userPages'

/** The same whether the page exists or not, so Users cannot discover admin pages. */
export function UserNotFoundPage() {
  const { tenantId } = useTenant()
  useApplyTheme()

  return (
    <div className="flex min-h-dvh bg-page text-text">
      <EmptyPage
        icon={<NotFoundIcon size={34} />}
        iconClass="bg-page-tint text-body"
        title={text.title}
        intro={text.intro}
      >
        <ButtonLink to={paths.userBoards(tenantId)}>{text.link}</ButtonLink>
      </EmptyPage>
    </div>
  )
}
