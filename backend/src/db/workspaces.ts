import { createHash, randomBytes } from 'node:crypto'
import { config } from '../config.js'
import { sendInvitationEmail, type MailResult } from '../mail.js'
import { createDatabaseIfMissing } from './createDatabase.js'
import { migrate } from './migrate.js'
import type pg from 'pg'
import { adminPool, maintenancePool, tenantPool } from './pools.js'

export const INVITATION_HOURS = 72
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export type WorkspaceStatus = 'Pending' | 'Active' | 'Inactive'
export type InvitationState = 'Sent' | 'Expired' | 'Revoked'

export interface WorkspaceFacts {
  id: string
  publicRef: number
  slug: string
  name: string
  workspaceName: string
  domain: string
  phone: string
  contactName: string
  contactEmail: string
  createdAt: Date
  suspendedAt: Date | null
  /** Active = the first admin accepted the invitation. Pending = not yet. Inactive = suspended. */
  status: WorkspaceStatus
  members: number | null
  /** The newest invitation of the first admin, while the workspace is Pending. */
  invitation: { state: InvitationState; email: string; expiresAt: Date } | null
}

interface TenantRow {
  id: string
  public_ref: string
  slug: string
  name: string
  workspace_name: string | null
  domain: string
  phone: string
  contact_name: string
  contact_email: string
  db_name: string | null
  db_ready: boolean
  created_at: Date
  suspended_at: Date | null
}

/** Everything the Platform Admin screens need to know about every client. Invitations live in each client's own database. */
export async function loadWorkspaceFacts(): Promise<WorkspaceFacts[]> {
  const { rows } = await adminPool.query<TenantRow>('SELECT * FROM tenants ORDER BY created_at DESC, public_ref DESC')
  return Promise.all(
    rows.map(async (row): Promise<WorkspaceFacts> => {
      let members: number | null = null
      let hasAdmin = false
      let invitation: WorkspaceFacts['invitation'] = null
      if (row.db_ready && row.db_name) {
        const pool = tenantPool(row.db_name)
        const counts = await pool.query<{ members: number; admins: number }>(
          `SELECT count(*) FILTER (WHERE status = 'active')::int AS members,
                  count(*) FILTER (WHERE status = 'active' AND tenant_role = 'ADMIN')::int AS admins
             FROM tenant_memberships`,
        )
        members = counts.rows[0]?.members ?? 0
        hasAdmin = (counts.rows[0]?.admins ?? 0) > 0
        if (!hasAdmin) {
          const latest = (
            await pool.query<{ email: string; expires_at: Date; revoked_at: Date | null }>(
              `SELECT email, expires_at, revoked_at FROM invitations WHERE role = 'ADMIN' ORDER BY created_at DESC LIMIT 1`,
            )
          ).rows[0]
          if (latest) {
            const state = latest.revoked_at ? 'Revoked' : latest.expires_at.getTime() < Date.now() ? 'Expired' : 'Sent'
            invitation = { state, email: latest.email, expiresAt: latest.expires_at }
          }
        }
      }
      return {
        id: row.id,
        publicRef: Number(row.public_ref),
        slug: row.slug,
        name: row.name,
        workspaceName: row.workspace_name || row.name,
        domain: row.domain,
        phone: row.phone,
        contactName: row.contact_name,
        contactEmail: row.contact_email,
        createdAt: row.created_at,
        suspendedAt: row.suspended_at,
        status: row.suspended_at ? 'Inactive' : hasAdmin ? 'Active' : 'Pending',
        members: hasAdmin ? members : null,
        invitation,
      }
    }),
  )
}

export interface NewWorkspaceInput {
  name: string
  workspaceName: string
  domain: string
  contactName: string
  contactEmail: string
  phone: string
}

export type DuplicateField = 'clientName' | 'domain' | 'email'

/** Fields another client already uses. Capital letters do not matter. */
export async function findDuplicates(input: Pick<NewWorkspaceInput, 'name' | 'domain' | 'contactEmail'>, exceptId?: string): Promise<DuplicateField[]> {
  const { rows } = await adminPool.query<{ name: boolean; domain: boolean; email: boolean }>(
    `SELECT bool_or(lower(name) = lower($1)) AS name,
            bool_or($2 <> '' AND lower(domain) = lower($2)) AS domain,
            bool_or($3 <> '' AND lower(contact_email) = lower($3)) AS email
       FROM tenants
      WHERE $4::uuid IS NULL OR id <> $4`,
    [input.name, input.domain, input.contactEmail, exceptId ?? null],
  )
  const row = rows[0]
  return [row?.name && 'clientName', row?.domain && 'domain', row?.email && 'email'].filter(Boolean) as DuplicateField[]
}

const toSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'workspace'

/**
 * Gives the first admin a new invitation and emails it. Any earlier link that was not used stops working.
 * The link holds the client number, so the server knows which database to look in.
 */
export async function issueInvitation(options: {
  pool: pg.Pool
  tenantId: string
  publicRef: number | string
  email: string
  name: string
  workspaceName: string
}): Promise<{ link: string; mail: MailResult }> {
  const { pool, tenantId, publicRef, email, name, workspaceName } = options
  const token = `${publicRef}.${randomBytes(32).toString('base64url')}`
  await pool.query("UPDATE invitations SET revoked_at = now() WHERE role = 'ADMIN' AND accepted_at IS NULL AND revoked_at IS NULL")
  await pool.query(
    `INSERT INTO invitations (tenant_id, email, name, role, token_hash, expires_at)
     VALUES ($1, $2, $3, 'ADMIN', $4, now() + make_interval(hours => $5))`,
    [tenantId, email, name, hashToken(token), INVITATION_HOURS],
  )
  const link = `${config.appUrl}/invite/${token}`
  const mail = await sendInvitationEmail({ to: email, name, workspaceName, link, hours: INVITATION_HOURS })
  return { link, mail }
}

export interface CreatedWorkspace {
  tenantId: string
  publicRef: number
  slug: string
  link: string
  mail: MailResult
}

/**
 * Creates a client: its row in the register, its own database with all the tables, and the invitation of its
 * first admin, then emails the link. If something fails half way, what was made is removed again.
 */
export async function createWorkspace(input: NewWorkspaceInput, adminId: string): Promise<CreatedWorkspace> {
  const baseSlug = toSlug(input.name)
  let tenant: { id: string; public_ref: string; slug: string } | undefined
  let dbName: string | undefined
  let databaseCreated = false

  try {
    for (let attempt = 1; !tenant; attempt++) {
      const slug = attempt === 1 ? baseSlug : `${baseSlug}-${attempt}`
      try {
        tenant = (
          await adminPool.query<{ id: string; public_ref: string; slug: string }>(
            `INSERT INTO tenants (slug, name, workspace_name, domain, phone, contact_name, contact_email)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, public_ref, slug`,
            [slug, input.name, input.workspaceName, input.domain, input.phone, input.contactName, input.contactEmail],
          )
        ).rows[0]
      } catch (error) {
        // Only the slug may collide here (names, domains and emails were checked); try slug-2, slug-3...
        const constraint = (error as { constraint?: string }).constraint
        if ((error as { code?: string }).code !== '23505' || constraint !== 'tenants_slug_key' || attempt > 20) throw error
      }
    }

    // Named after the admin database, so a test setup never touches the real clients.
    dbName = `${config.adminDbName}_c${tenant.public_ref}`
    await adminPool.query('UPDATE tenants SET db_name = $1 WHERE id = $2', [dbName, tenant.id])
    databaseCreated = await createDatabaseIfMissing(dbName)
    const pool = tenantPool(dbName)
    await migrate(pool, 'client')
    await pool.query('INSERT INTO tenants (id, public_ref, slug, name, timezone) VALUES ($1, $2, $3, $4, $5)', [
      tenant.id,
      tenant.public_ref,
      tenant.slug,
      input.name,
      'UTC',
    ])

    await adminPool.query('UPDATE tenants SET db_ready = true WHERE id = $1', [tenant.id])
    await adminPool.query(`INSERT INTO audit_log (admin_id, tenant_id, action, detail) VALUES ($1, $2, 'tenant.created', $3)`, [
      adminId,
      tenant.id,
      JSON.stringify({ slug: tenant.slug, db_name: dbName }),
    ])
    await adminPool.query(`INSERT INTO audit_log (admin_id, tenant_id, action, detail) VALUES ($1, $2, 'invitation.sent', $3)`, [
      adminId,
      tenant.id,
      JSON.stringify({ email: input.contactEmail }),
    ])

    const { link, mail } = await issueInvitation({
      pool,
      tenantId: tenant.id,
      publicRef: tenant.public_ref,
      email: input.contactEmail,
      name: input.contactName,
      workspaceName: input.workspaceName,
    })
    return { tenantId: tenant.id, publicRef: Number(tenant.public_ref), slug: tenant.slug, link, mail }
  } catch (error) {
    // Undo what this call made, so a failed attempt does not leave a half-made client behind.
    if (tenant) {
      await adminPool.query('DELETE FROM audit_log WHERE tenant_id = $1', [tenant.id]).catch(() => undefined)
      await adminPool.query('DELETE FROM tenants WHERE id = $1', [tenant.id]).catch(() => undefined)
    }
    if (dbName && databaseCreated) {
      await maintenancePool.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`).catch(() => undefined)
    }
    throw error
  }
}
