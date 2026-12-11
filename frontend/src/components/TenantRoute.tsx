import { Fragment } from 'react'
import { Outlet } from 'react-router'
import { useTenant } from '../hooks/useTenant'
import { PlaceholderPage } from '../pages/PlaceholderPage'
import { common } from '../text/common'

/** Wraps every page under /t/:tenantId. An unknown workspace number shows "page not found". */
export function TenantRoute() {
  const { tenantId, workspace } = useTenant()
  if (!workspace) return <PlaceholderPage title={common.pageNotFound} />
  // The key starts pages fresh for another workspace, so nothing typed carries over.
  return (
    <Fragment key={tenantId}>
      <Outlet />
    </Fragment>
  )
}
