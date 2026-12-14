import { ButtonLink } from '../../components/ButtonLink'
import { EmptyPage } from '../../components/EmptyPage'
import { NotFoundIcon } from '../../components/icons'
import { useTenant } from '../../hooks/useTenant'
import { paths } from '../../paths'
import { notFound } from '../../text/common'

/** An address under the Workspace Admin pages that does not exist, or a board that does not. */
export function WorkspaceNotFoundPage({ what = 'page' }: { what?: 'page' | 'board' }) {
  const { tenantId } = useTenant()

  return (
    <EmptyPage
      icon={<NotFoundIcon size={34} />}
      iconClass="bg-page-tint text-body"
      title={notFound[what].title}
      intro={notFound[what].intro}
    >
      <ButtonLink to={paths.workspaceDashboard(tenantId)}>{notFound.toDashboard}</ButtonLink>
    </EmptyPage>
  )
}
