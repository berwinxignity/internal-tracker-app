export const adminWorkspace = {
  pageTitle: (client: string) => `Platform Admin – ${client}`,
  breadcrumb: 'Breadcrumb',
  workspaces: 'Workspaces',
  created: (date: string, by: string) => `Workspace created ${date} by ${by}`,
  edit: 'Edit',
  deactivate: 'Deactivate',
  reactivate: 'Reactivate',
  resend: 'Resend invitation',
  alerts: {
    Failed: {
      title: 'Invitation email could not be delivered.',
      detail: (email: string) =>
        ` The mail server rejected ${email} (mailbox not found). Check the address, then resend.`,
    },
    Expired: {
      title: 'Invitation link expired.',
      detail: (email: string) => ` ${email} did not accept it within 72 hours. Resend it to send a new link.`,
    },
    Revoked: {
      title: 'Invitation revoked.',
      detail: (email: string) => ` ${email} can no longer join. Resend it to send a new link.`,
    },
  },
  resent: {
    title: 'Invitation resent.',
    detail: ' The previous link no longer works. The new link expires in 72 hours.',
  },
  organization: {
    title: 'Organization',
    clientName: 'Client name',
    workspaceName: 'Workspace name',
    domain: 'Domain',
    contact: 'Client contact',
    phone: 'Contact number',
    members: 'Members',
    notAccepted: '0 (invitation not yet accepted)',
    adminSignIn: 'Admin sign-in link',
    userSignIn: 'User sign-in link',
    id: 'Workspace ID',
  },
  history: 'Invitation history',
  revoke: {
    title: 'Revoke invitation',
    intro: 'Cancels the current link. The workspace stays Pending until a new invitation is sent.',
  },
  cancel: 'Cancel',
  deactivateDialog: {
    title: (client: string) => `Deactivate ${client}?`,
    points: [
      'All client sessions end immediately and sign-in is blocked.',
      'Pending invitations are revoked.',
      'All data is kept. You can reactivate the workspace at any time.',
    ],
    reason: 'Reason (recorded in the Audit Log)',
    placeholder: 'e.g. Contract ended on 30 Nov 2026',
    reasonRequired: 'Enter a reason.',
    submit: 'Deactivate workspace',
  },
  editDialog: {
    title: 'Edit workspace',
    emailPending: 'Changing the email cancels the current link and sends a new invitation.',
    emailFixed: 'The email can only be changed while the workspace is Pending.',
    submit: 'Save changes',
  },
}
