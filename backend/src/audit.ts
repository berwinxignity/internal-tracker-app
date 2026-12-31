// The Activity Log of one client: written by the backend, so it cannot be made up in the browser.
import type { FastifyRequest } from 'fastify'
import type pg from 'pg'

export type AuditCategory = 'Sign-in & passwords' | 'Invitations' | 'People' | 'Boards & stages' | 'Card activity' | 'Account settings' | 'Workspaces'

/** What each action is called on screen. */
export const AUDIT_ACTIONS: Record<string, { name: string; category: AuditCategory }> = {
  'user.signed_in': { name: 'Signed in', category: 'Sign-in & passwords' },
  'user.signed_out': { name: 'Signed out', category: 'Sign-in & passwords' },
  'user.password_set': { name: 'Password changed', category: 'Sign-in & passwords' },
  'account.profile_updated': { name: 'Profile updated', category: 'Account settings' },
  'account.time_zone_changed': { name: 'Time zone changed', category: 'Account settings' },
  'workspace.time_zone_changed': { name: 'Workspace time zone changed', category: 'Workspaces' },
  'integration.connected': { name: 'Integration connected', category: 'Account settings' },
  'integration.disconnected': { name: 'Integration disconnected', category: 'Account settings' },
  'integration.automation_on': { name: 'Automatic suggestions switched on', category: 'Account settings' },
  'integration.automation_off': { name: 'Automatic suggestions switched off', category: 'Account settings' },
  'suggestion.approved': { name: 'Ticket suggestion approved', category: 'Card activity' },
  'suggestion.rejected': { name: 'Ticket suggestion rejected', category: 'Card activity' },
  'member.leave_set': { name: 'Leave set', category: 'People' },
  'member.leave_updated': { name: 'Leave updated', category: 'People' },
  'member.leave_ended': { name: 'Leave ended', category: 'People' },
  'card.reminder_sent': { name: 'Reminder sent', category: 'Card activity' },
  'user.mfa_replaced': { name: 'Authenticator replaced', category: 'Sign-in & passwords' },
  'user.sessions_revoked': { name: 'Other sessions signed out', category: 'Sign-in & passwords' },
  'invitation.sent': { name: 'Invitation sent', category: 'Invitations' },
  'invitation.resent': { name: 'Invitation resent', category: 'Invitations' },
  'invitation.revoked': { name: 'Invitation revoked', category: 'Invitations' },
  'member.removed': { name: 'Member removed', category: 'People' },
  'invitation.accepted': { name: 'Invitation accepted', category: 'Invitations' },
  'board.created': { name: 'Board created', category: 'Boards & stages' },
  'board.updated': { name: 'Board updated', category: 'Boards & stages' },
  'board.archived': { name: 'Board archived', category: 'Boards & stages' },
  'board.restored': { name: 'Board restored', category: 'Boards & stages' },
  'board.deleted': { name: 'Board deleted', category: 'Boards & stages' },
  'board_access.changed': { name: 'Board access changed', category: 'People' },
  'stage.created': { name: 'Stage added', category: 'Boards & stages' },
  'stage.deleted': { name: 'Stage deleted', category: 'Boards & stages' },
  'card.deleted': { name: 'Card deleted', category: 'Card activity' },
  'card.restored': { name: 'Card restored', category: 'Card activity' },
  'card.created': { name: 'Card created', category: 'Card activity' },
  'card.updated': { name: 'Card updated', category: 'Card activity' },
  'card.moved': { name: 'Card moved', category: 'Card activity' },
  'card.moved_board': { name: 'Card moved to another board', category: 'Card activity' },
  'card.timer_started': { name: 'Timer started', category: 'Card activity' },
  'card.timer_stopped': { name: 'Timer stopped', category: 'Card activity' },
  'card.time_added': { name: 'Time added to a card', category: 'Card activity' },
  'card.time_removed': { name: 'Time removed from a card', category: 'Card activity' },
  'card.comment_added': { name: 'Comment added', category: 'Card activity' },
  'card.comment_replied': { name: 'Reply added', category: 'Card activity' },
  'card.comment_edited': { name: 'Comment edited', category: 'Card activity' },
  'card.comment_deleted': { name: 'Comment deleted', category: 'Card activity' },
  'card.step_added': { name: 'Step added', category: 'Card activity' },
  'card.step_changed': { name: 'Step changed', category: 'Card activity' },
  'card.step_deleted': { name: 'Step deleted', category: 'Card activity' },
  'card.file_added': { name: 'File added to a card', category: 'Card activity' },
  'card.file_removed': { name: 'File removed from a card', category: 'Card activity' },
}

interface Entry {
  userId: string
  tenantId: string
  action: keyof typeof AUDIT_ACTIONS
  /** What it was done to. Never passwords, codes or the text of a card. */
  target?: string
  change?: string
}

/** Call after the change is saved. A log that cannot be written must not undo the change. */
export async function audit(pool: pg.Pool, request: FastifyRequest, { userId, tenantId, action, target = '', change = '' }: Entry) {
  const detail = { target, change, ip: request.ip, userAgent: request.headers['user-agent'] ?? '' }
  try {
    await pool.query('INSERT INTO audit_log (actor_user_id, tenant_id, action, detail) VALUES ($1, $2, $3, $4)', [
      userId,
      tenantId,
      action,
      JSON.stringify(detail),
    ])
  } catch (error) {
    request.log.error(error)
  }
}
