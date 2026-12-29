// What Platform Admins did, in the admin database. Client people's actions are in each client's own log (audit.ts).
import type { FastifyRequest } from 'fastify'
import { adminPool } from './db/pools.js'

export type AdminCategory = 'Sign-in & passwords' | 'Platform' | 'Workspaces' | 'Invitations'

/** name: the event on the Audit Log. sentence: how it reads in the dashboard's recent activity. */
export const ADMIN_ACTIONS: Record<string, { name: string; category: AdminCategory; sentence: string }> = {
  'admin.signed_in': { name: 'Signed in', category: 'Sign-in & passwords', sentence: 'signed in' },
  'admin.signed_out': { name: 'Signed out', category: 'Sign-in & passwords', sentence: 'signed out' },
  'admin.password_changed': { name: 'Password changed', category: 'Sign-in & passwords', sentence: 'changed their password' },
  'admin.mfa_enrolled': { name: 'Authenticator set up', category: 'Sign-in & passwords', sentence: 'set up the authenticator' },
  'admin.invited': { name: 'Admin invited', category: 'Platform', sentence: 'invited the admin' },
  'admin.invitation_revoked': { name: 'Admin invitation revoked', category: 'Platform', sentence: 'revoked the admin invitation of' },
  'admin.joined': { name: 'Admin joined', category: 'Platform', sentence: 'joined as Platform Admin' },
  'admin.deactivated': { name: 'Admin deactivated', category: 'Platform', sentence: 'deactivated the admin' },
  'admin.reactivated': { name: 'Admin reactivated', category: 'Platform', sentence: 'reactivated the admin' },
  'admin.mfa_reset': { name: 'Admin MFA reset', category: 'Platform', sentence: 'reset the MFA of' },
  'admin.recovery_codes': { name: 'Recovery codes replaced', category: 'Sign-in & passwords', sentence: 'made new recovery codes' },
  'admin.sessions_revoked': { name: 'Other sessions signed out', category: 'Sign-in & passwords', sentence: 'signed out other sessions' },
  'admin.profile_updated': { name: 'Profile updated', category: 'Platform', sentence: 'updated their profile' },
  'platform.settings_updated': { name: 'Settings updated', category: 'Platform', sentence: 'changed the platform settings' },
  'audit.exported': { name: 'Audit log exported', category: 'Platform', sentence: 'exported the audit log' },
  'tenant.created': { name: 'Workspace created', category: 'Workspaces', sentence: 'created workspace' },
  'tenant.updated': { name: 'Workspace updated', category: 'Workspaces', sentence: 'edited workspace' },
  'tenant.suspended': { name: 'Workspace deactivated', category: 'Workspaces', sentence: 'deactivated workspace' },
  'tenant.reactivated': { name: 'Workspace reactivated', category: 'Workspaces', sentence: 'reactivated workspace' },
  'tenant.activated': { name: 'Client activated', category: 'Workspaces', sentence: 'client activated' },
  'invitation.sent': { name: 'Invitation sent', category: 'Invitations', sentence: 'sent an invitation for' },
  'invitation.revoked': { name: 'Invitation revoked', category: 'Invitations', sentence: 'revoked the invitation of' },
}

interface Entry {
  /** null: done by the system. */
  adminId: string | null
  tenantId?: string
  action: keyof typeof ADMIN_ACTIONS
  /** Never passwords, codes or links. */
  target?: string
  change?: string
}

/** Call after the change is saved. A log that cannot be written must not undo the change. */
export async function adminAudit(request: FastifyRequest, { adminId, tenantId, action, target = '', change = '' }: Entry) {
  const detail = { target, change, ip: request.ip, userAgent: request.headers['user-agent'] ?? '' }
  try {
    await adminPool.query('INSERT INTO audit_log (admin_id, tenant_id, action, detail) VALUES ($1, $2, $3, $4)', [
      adminId,
      tenantId ?? null,
      action,
      JSON.stringify(detail),
    ])
  } catch (error) {
    request.log.error(error)
  }
}
