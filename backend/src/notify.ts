// Telling people what happened: a line in the Workspace Admin's notification centre and an email, each as they chose.
// Users have no notification centre; they only get emails (requirements 4.6).
import type pg from 'pg'
import { config } from './config.js'
import { sendNoticeEmail } from './mail.js'

export type Kind = 'mentioned' | 'overdue' | 'assigned' | 'highPriority' | 'dueSoon' | 'access' | 'commented' | 'replied' | 'reminder' | 'handedOver' | 'givenBack' | 'leaveSet'

/** The row of each kind on the Settings page, and what it says when nothing else was chosen. */
const EVENTS: Record<Kind, { label: string; email: boolean; subject: (card: string, board: string) => string }> = {
  assigned: { label: 'Card assigned to me', email: true, subject: (card) => `${card} was assigned to you` },
  mentioned: { label: 'Mentioned in a comment', email: true, subject: (card) => `You were mentioned on ${card}` },
  dueSoon: { label: 'Card due soon (24 h)', email: false, subject: (card) => `${card} is due soon` },
  overdue: { label: 'Card overdue', email: true, subject: (card) => `${card} is overdue` },
  highPriority: { label: 'High priority change', email: false, subject: (card) => `${card} is now high priority` },
  commented: { label: 'Comment on my card', email: false, subject: (card) => `New comment on ${card}` },
  replied: { label: 'Reply to my comment', email: false, subject: (card) => `Someone replied to you on ${card}` },
  access: { label: 'Board access granted/removed', email: false, subject: (_card, board) => `You now have access to ${board}` },
  reminder: { label: 'Card reminder', email: true, subject: (card) => `Reminder: ${card}` },
  leaveSet: { label: 'Leave set for me', email: true, subject: () => 'Leave was set for you' },
  handedOver: { label: 'Cards handed over to me', email: true, subject: (card) => `${card} was handed over to you` },
  givenBack: { label: 'Cards given back to me', email: false, subject: (card) => `${card} was given back to you` },
}

interface Notice {
  pool: pg.Pool
  tenantRef: number
  userIds: readonly string[]
  kind: Kind
  boardId: string
  cardId?: string | null
  /** Who caused it. They are not told about their own action. */
  actorId?: string | null
}

/** Call after the change is saved. A notice that cannot be given must not undo the change. */
export async function notify({ pool, tenantRef, userIds, kind, boardId, cardId = null, actorId = null }: Notice): Promise<void> {
  const ids = [...new Set(userIds)].filter((id) => id !== actorId)
  if (ids.length === 0) return
  try {
    const event = EVENTS[kind]
    const { rows: people } = await pool.query<{ id: string; email: string; name: string; role: string; choice: { inApp: boolean; email: boolean } | null }>(
      `SELECT u.id, u.email, u.name, m.tenant_role AS role, u.notification_prefs -> $2 AS choice
         FROM users u JOIN tenant_memberships m ON m.user_id = u.id
        WHERE u.id = ANY($1::uuid[]) AND m.status = 'active'
          AND (m.tenant_role = 'ADMIN' OR EXISTS (SELECT 1 FROM board_memberships b WHERE b.board_id = $3 AND b.user_id = u.id))`,
      [ids, event.label, boardId],
    )
    const about = (
      await pool.query<{ board: string; number: number | null; title: string | null; tenant: string }>(
        `SELECT b.title AS board, c.number, c.title, (SELECT name FROM tenants LIMIT 1) AS tenant
           FROM boards b LEFT JOIN cards c ON c.id = $2 WHERE b.id = $1`,
        [boardId, cardId],
      )
    ).rows[0]
    if (!about) return
    const prefix = about.tenant.split(/[^\p{L}\p{N}]+/u).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase()
    const key = about.number === null ? '' : `${prefix}-${about.number}`

    for (const person of people) {
      const inApp = person.role === 'ADMIN' && (person.choice?.inApp ?? true)
      await pool.query('INSERT INTO notifications (user_id, kind, board_id, card_id, actor_id, in_app) VALUES ($1, $2, $3, $4, $5, $6)', [
        person.id, kind, boardId, cardId, actorId, inApp,
      ])
      if (!(person.choice?.email ?? event.email)) continue
      const base = `${config.appUrl}/t/${tenantRef}${person.role === 'ADMIN' ? '/admin' : ''}/boards/${boardId}`
      // Sent in the background: a slow mail server must not slow down the person's action.
      void sendNoticeEmail({
        to: person.email,
        name: person.name,
        subject: event.subject(key, about.board),
        detail: key ? `${key} · ${about.title} (${about.board})` : about.board,
        link: key ? `${base}/cards/${key}` : base,
      })
    }
  } catch (error) {
    console.error('Notification failed:', (error as Error).message)
  }
}

/** The people mentioned in formatted text. */
export function mentionedIds(content: unknown, found: string[] = []): string[] {
  if (!content || typeof content !== 'object') return found
  const node = content as { type?: unknown; attrs?: { id?: unknown }; content?: unknown }
  if (node.type === 'mention' && typeof node.attrs?.id === 'string' && /^[0-9a-f-]{36}$/i.test(node.attrs.id)) found.push(node.attrs.id)
  if (Array.isArray(node.content)) for (const child of node.content) mentionedIds(child, found)
  return found
}
