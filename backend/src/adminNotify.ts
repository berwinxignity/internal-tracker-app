// The Platform Admin's notification centre and emails (requirements 2.7).
import { config } from './config.js'
import { adminPool } from './db/pools.js'
import { sendNoticeEmail } from './mail.js'

export type AdminKind = 'failed' | 'activated' | 'security' | 'workspace' | 'expired' | 'sent'

/** The rows of the preferences table, with what applies when nothing else was chosen. */
export const ADMIN_EVENTS = {
  'Workspace Created': { email: false, locked: false },
  'Invitation Sent': { email: false, locked: false },
  'Invitation Failed': { email: true, locked: false },
  'Invitation Expired': { email: true, locked: false },
  'Client Activated': { email: false, locked: false },
  'Workspace Deactivated / Reactivated': { email: false, locked: false },
  'Login Alerts': { email: true, locked: false },
  'Security Alerts': { email: true, locked: true },
} as const
export type AdminEvent = keyof typeof ADMIN_EVENTS

const EVENT_OF: Record<AdminKind, AdminEvent> = {
  failed: 'Invitation Failed',
  activated: 'Client Activated',
  security: 'Security Alerts',
  workspace: 'Workspace Created',
  expired: 'Invitation Expired',
  sent: 'Invitation Sent',
}

interface Notice {
  kind: AdminKind
  title: string
  body: string
  /** The preference row, when the kind alone does not say it. */
  event?: AdminEvent
  /** The workspace's slug. Without it the link goes to the Audit Log. */
  workspaceId?: string
  /** One admin only; otherwise every active admin. */
  only?: string
}

/** The email or name the lock is counted under: tell the admins when it belongs to a real account. */
export async function notifyLockout(email: string): Promise<void> {
  const found = await adminPool
    .query('SELECT 1 FROM platform_admins WHERE lower(email) = $1 UNION ALL SELECT 1 FROM client_logins WHERE email = $1', [email])
    .catch(() => null)
  if (found?.rowCount) await notifyAdmins({ kind: 'security', title: 'Account locked', body: `${email} was locked for 15 minutes after 5 wrong tries.` })
}

/** Call after the change is saved. A notice that cannot be given must not undo the change. */
export async function notifyAdmins({ kind, title, body, event = EVENT_OF[kind], workspaceId, only }: Notice): Promise<void> {
  try {
    const rule = ADMIN_EVENTS[event]
    const { rows } = await adminPool.query<{ id: string; email: string; name: string; choice: { inApp: boolean; email: boolean } | null }>(
      `SELECT id, email, name, notification_prefs -> $1 AS choice FROM platform_admins WHERE status = 'active' AND ($2::uuid IS NULL OR id = $2)`,
      [event, only ?? null],
    )
    const linkText = workspaceId ? 'View workspace' : 'View audit log'
    for (const admin of rows) {
      const inApp = rule.locked || (admin.choice?.inApp ?? true)
      const email = rule.locked || (admin.choice?.email ?? rule.email)
      // Kept even when in-app is off, so a job can see that this was already told.
      await adminPool.query('INSERT INTO admin_notifications (admin_id, kind, title, body, link_text, workspace_id, in_app) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
        admin.id, kind, title, body, linkText, workspaceId ?? null, inApp,
      ])
      if (email) {
        const link = `${config.appUrl}${workspaceId ? `/admin/workspaces/${workspaceId}` : '/admin/audit-log'}`
        void sendNoticeEmail({ to: admin.email, name: admin.name, subject: title, detail: body, link })
      }
    }
  } catch (error) {
    console.error('Admin notification failed:', (error as Error).message)
  }
}
