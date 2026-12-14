import { Fragment } from 'react'
import { Navigate, Outlet } from 'react-router'
import { useAdminSession } from '../hooks/useAdminSession'
import { useTenant } from '../hooks/useTenant'
import { useApplyTheme } from '../hooks/useTheme'
import { useSignedInPerson, useWorkspaceSession } from '../hooks/useWorkspaceAuth'
import { paths } from '../paths'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { common, notFound } from '../text/common'
import { ButtonLink } from './ButtonLink'
import { EmptyPage } from './EmptyPage'
import { NotFoundIcon } from './icons'
import { Loading } from './Loading'

/** Already in the person's theme, so a dark page does not flash white. */
function LoadingWorkspace() {
  useApplyTheme()
  return <Loading />
}

function OtherWorkspace({ ownTenantId }: { ownTenantId: string }) {
  useApplyTheme()

  return (
    <div className="flex min-h-dvh bg-page text-text">
      <EmptyPage
        icon={<NotFoundIcon size={34} />}
        iconClass="bg-page-tint text-body"
        title={notFound.workspace.title}
        intro={notFound.workspace.intro}
      >
        {/* Sends an admin to the dashboard and a User to My Boards. */}
        <ButtonLink to={paths.userSignIn(ownTenantId)}>{notFound.toWorkspace}</ButtonLink>
      </EmptyPage>
    </div>
  )
}

/** Wraps every page under /t/:tenantId. An unknown workspace number shows "page not found". */
export function TenantRoute() {
  const { tenantId, workspace } = useTenant()
  const { isReady } = useAdminSession()
  const { session } = useWorkspaceSession()
  const person = useSignedInPerson()
  // After a refresh, wait for the backend to say who is signed in, so the workspace can be found.
  if (!isReady) return <LoadingWorkspace />
  // Signed in, but the address holds another workspace's number.
  if (!session && person?.stage === 'signedIn') return <OtherWorkspace ownTenantId={person.tenantId} />
  if (!session) return <Navigate to={paths.adminSignIn} replace />
  if (!workspace) return <PlaceholderPage title={common.pageNotFound} />
  // The key starts pages fresh for another workspace, so nothing typed carries over.
  return (
    <Fragment key={tenantId}>
      <Outlet />
    </Fragment>
  )
}
