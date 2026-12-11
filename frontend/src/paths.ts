export const paths = {
  // Client workspace: each one is a tenant with its own number.
  // Its users sign in here (Phase 3); its admins use the /admin pages below.
  userSignIn: (tenantId: string) => `/t/${tenantId}`,

  userForgotPassword: (tenantId: string) => `/t/${tenantId}/forgot-password`,
  /** For everyone an admin of the workspace invites. */
  memberInvitation: (tenantId: string, invitationId: string) => `/t/${tenantId}/invitation/${invitationId}`,
  invitationEmail: (tenantId: string, invitationId: string) => `/t/${tenantId}/invitation/${invitationId}/email`,
  userBoards: (tenantId: string) => `/t/${tenantId}/boards`,
  userBoard: (tenantId: string, boardId: string) => `/t/${tenantId}/boards/${boardId}`,
  userSettings: (tenantId: string) => `/t/${tenantId}/settings`,

  // Workspace Admin (Phase 2)
  workspaceSignIn: (tenantId: string) => `/t/${tenantId}/admin`,
  workspaceForgotPassword: (tenantId: string) => `/t/${tenantId}/admin/forgot-password`,
  invitation: (tenantId: string) => `/t/${tenantId}/admin/invitation`,
  workspaceDashboard: (tenantId: string) => `/t/${tenantId}/admin/dashboard`,
  workspaceBoards: (tenantId: string) => `/t/${tenantId}/admin/boards`,
  workspaceCreateBoard: (tenantId: string) => `/t/${tenantId}/admin/boards/new`,
  workspaceBoard: (tenantId: string, boardId: string) => `/t/${tenantId}/admin/boards/${boardId}`,
  workspaceCard: (tenantId: string, boardId: string, cardId: string) => `/t/${tenantId}/admin/boards/${boardId}/cards/${cardId}`,
  boardAbout: (tenantId: string, boardId: string) => `/t/${tenantId}/admin/boards/${boardId}/about`,
  boardAnalytics: (tenantId: string, boardId: string) => `/t/${tenantId}/admin/boards/${boardId}/analytics`,
  boardAccess: (tenantId: string, boardId: string) => `/t/${tenantId}/admin/people/boards/${boardId}`,
  /** Board access before a board is chosen. */
  boardAccessList: (tenantId: string) => `/t/${tenantId}/admin/people/boards`,
  workspaceNotifications: (tenantId: string) => `/t/${tenantId}/admin/notifications`,
  workspacePeople: (tenantId: string) => `/t/${tenantId}/admin/people`,
  workspaceInvitations: (tenantId: string) => `/t/${tenantId}/admin/people/invitations`,
  invitePeople: (tenantId: string) => `/t/${tenantId}/admin/people/invitations/new`,
  workspaceActivity: (tenantId: string) => `/t/${tenantId}/admin/people/activity`,
  workspaceIntegrations: (tenantId: string) => `/t/${tenantId}/admin/integrations`,
  workspaceSettings: (tenantId: string) => `/t/${tenantId}/admin/settings`,

  // Platform Admin
  adminSignIn: '/login',
  adminAuthenticator: '/admin/authenticator',
  adminVerify: '/admin/verify',
  adminForgotPassword: '/admin/forgot-password',
  adminDashboard: '/admin/dashboard',
  adminWorkspaces: '/admin/workspaces',
  adminCreateWorkspace: '/admin/workspaces/new',
  adminWorkspace: (id: string) => `/admin/workspaces/${id}`,
  adminAuditLog: '/admin/audit-log',
  adminUsers: '/admin/users',
  adminSettings: '/admin/settings',
  adminProfile: '/admin/profile',
  adminNotifications: '/admin/notifications',
} as const
