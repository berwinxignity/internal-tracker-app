import { createBrowserRouter, Navigate, RouterProvider } from 'react-router'
import { AdminSessionProvider } from './hooks/AdminSessionProvider'
import { AdminLayout } from './components/AdminLayout'
import { TenantHome } from './components/TenantHome'
import { TenantRoute } from './components/TenantRoute'
import { WorkspaceLayout } from './components/WorkspaceLayout'
import { AdminAuditLogPage } from './pages/admin/AdminAuditLogPage'
import { AdminAuthenticatorPage } from './pages/admin/AdminAuthenticatorPage'
import { AdminCreateWorkspacePage } from './pages/admin/AdminCreateWorkspacePage'
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { AdminForgotPasswordPage } from './pages/admin/AdminForgotPasswordPage'
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage'
import { AdminProfilePage } from './pages/admin/AdminProfilePage'
import { AdminSettingsPage } from './pages/admin/AdminSettingsPage'
import { AdminSignInPage } from './pages/admin/AdminSignInPage'
import { AdminUsersPage } from './pages/admin/AdminUsersPage'
import { AdminVerifyPage } from './pages/admin/AdminVerifyPage'
import { AdminWorkspacePage } from './pages/admin/AdminWorkspacePage'
import { AdminWorkspacesPage } from './pages/admin/AdminWorkspacesPage'
import { BoardAccessPage } from './pages/workspace/BoardAccessPage'
import { BoardAnalyticsPage } from './pages/workspace/BoardAnalyticsPage'
import { BoardPage } from './pages/workspace/BoardPage'
import { BoardsPage } from './pages/workspace/BoardsPage'
import { CardPage } from './pages/workspace/CardPage'
import { CreateBoardPage } from './pages/workspace/CreateBoardPage'
import { FilesPage } from './pages/workspace/FilesPage'
import { ReportsPage } from './pages/workspace/ReportsPage'
import { IntegrationsPage } from './pages/workspace/IntegrationsPage'
import { InvitationsPage } from './pages/workspace/InvitationsPage'
import { InvitePeoplePage } from './pages/workspace/InvitePeoplePage'
import { MembersPage } from './pages/workspace/MembersPage'
import { OnboardingPage } from './pages/workspace/OnboardingPage'
import { PeopleLayout } from './pages/workspace/PeopleLayout'
import { WorkspaceActivityPage } from './pages/workspace/WorkspaceActivityPage'
import { WorkspaceDashboardPage } from './pages/workspace/WorkspaceDashboardPage'
import { WorkspaceForgotPasswordPage } from './pages/workspace/WorkspaceForgotPasswordPage'
import { WorkspaceNotFoundPage } from './pages/workspace/WorkspaceNotFoundPage'
import { WorkspaceNotificationsPage } from './pages/workspace/WorkspaceNotificationsPage'
import { WorkspaceSettingsPage } from './pages/workspace/WorkspaceSettingsPage'
import { MyBoardsPage } from './pages/user/MyBoardsPage'
import { UserNotFoundPage } from './pages/user/UserNotFoundPage'
import { UserLayout } from './components/UserLayout'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { Notice } from './components/Notice'
import { Tooltip } from './components/Tooltip'
import { paths } from './paths'
import { common } from './text/common'

const router = createBrowserRouter([
  { path: '/', element: <Navigate to={paths.adminSignIn} replace /> },
  { path: paths.adminSignIn, element: <AdminSignInPage /> },
  { path: paths.acceptInvitation(':token'), element: <OnboardingPage /> },
  { path: paths.adminAuthenticator, element: <AdminAuthenticatorPage /> },
  { path: paths.adminVerify, element: <AdminVerifyPage /> },
  { path: paths.adminForgotPassword, element: <AdminForgotPasswordPage /> },
  { path: paths.resetPassword, element: <ResetPasswordPage /> },
  {
    element: <AdminLayout />,
    children: [
      { path: paths.adminDashboard, element: <AdminDashboardPage /> },
      {
        path: paths.adminWorkspaces,
        element: <AdminWorkspacesPage />,
        children: [{ path: paths.adminCreateWorkspace, element: <AdminCreateWorkspacePage /> }],
      },
      { path: paths.adminWorkspace(':id'), element: <AdminWorkspacePage /> },
      { path: paths.adminAuditLog, element: <AdminAuditLogPage /> },
      { path: paths.adminUsers, element: <AdminUsersPage /> },
      { path: paths.adminSettings, element: <AdminSettingsPage /> },
      { path: paths.adminNotifications, element: <AdminNotificationsPage /> },
      { path: paths.adminProfile, element: <AdminProfilePage /> },
    ],
  },
  {
    element: <TenantRoute />,
    children: [
      { path: paths.userSignIn(':tenantId'), element: <TenantHome /> },
      { path: paths.userForgotPassword(':tenantId'), element: <WorkspaceForgotPasswordPage key="user" /> },
      {
        element: <UserLayout />,
        children: [
          { path: paths.userBoards(':tenantId'), element: <MyBoardsPage /> },
          { path: paths.userFiles(':tenantId'), element: <FilesPage /> },
          {
            path: paths.userBoard(':tenantId', ':boardId'),
            element: <BoardPage />,
            children: [{ path: paths.userCard(':tenantId', ':boardId', ':cardId'), element: <CardPage /> }],
          },
          { path: paths.userSettings(':tenantId'), element: <WorkspaceSettingsPage /> },
        ],
      },
      { path: '/t/:tenantId/*', element: <UserNotFoundPage /> },
      { path: paths.workspaceSignIn(':tenantId'), element: <TenantHome /> },
      { path: paths.workspaceForgotPassword(':tenantId'), element: <WorkspaceForgotPasswordPage /> },
      {
        element: <WorkspaceLayout />,
        children: [
          { path: paths.workspaceDashboard(':tenantId'), element: <WorkspaceDashboardPage /> },
          {
            path: paths.workspaceBoards(':tenantId'),
            element: <BoardsPage />,
            children: [{ path: paths.workspaceCreateBoard(':tenantId'), element: <CreateBoardPage /> }],
          },
          {
            path: paths.workspaceBoard(':tenantId', ':boardId'),
            element: <BoardPage />,
            children: [
              { path: paths.workspaceCard(':tenantId', ':boardId', ':cardId'), element: <CardPage /> },
            ],
          },
          { path: paths.boardAnalytics(':tenantId', ':boardId'), element: <BoardAnalyticsPage /> },
          {
            element: <PeopleLayout />,
            children: [
              { path: paths.workspacePeople(':tenantId'), element: <MembersPage /> },
              {
                path: paths.workspaceInvitations(':tenantId'),
                element: <InvitationsPage />,
                children: [{ path: paths.invitePeople(':tenantId'), element: <InvitePeoplePage /> }],
              },
              { path: paths.boardAccessList(':tenantId'), element: <BoardAccessPage /> },
              { path: paths.boardAccess(':tenantId', ':boardId'), element: <BoardAccessPage /> },
              { path: paths.workspaceActivity(':tenantId'), element: <WorkspaceActivityPage /> },
            ],
          },
          { path: paths.workspaceNotifications(':tenantId'), element: <WorkspaceNotificationsPage /> },
          { path: paths.workspaceFiles(':tenantId'), element: <FilesPage /> },
          { path: paths.workspaceReports(':tenantId'), element: <ReportsPage /> },
          { path: paths.workspaceIntegrations(':tenantId'), element: <IntegrationsPage /> },
          { path: paths.workspaceSettings(':tenantId'), element: <WorkspaceSettingsPage /> },
          { path: '/t/:tenantId/admin/*', element: <WorkspaceNotFoundPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <PlaceholderPage title={common.pageNotFound} signInPath={paths.adminSignIn} /> },
])

export function App() {
  return (
    <AdminSessionProvider>
      <RouterProvider router={router} />
      <Tooltip />
      <Notice />
    </AdminSessionProvider>
  )
}
