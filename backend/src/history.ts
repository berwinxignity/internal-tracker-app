import type pg from 'pg'

/**
 * A line under a card's "Activity". Only the server writes these, from what it really did, so nobody can put
 * words in another person's name. "who" is given only when the line is about someone else (such as an assignee).
 */
export async function note(
  db: pg.Pool | pg.PoolClient,
  ctx: { tenantId: string; userId: string },
  card: { id: string; board_id: string },
  action: string,
  result?: string,
  who?: string,
) {
  const name = who ?? (await db.query<{ name: string }>('SELECT name FROM users WHERE id = $1', [ctx.userId])).rows[0]?.name ?? ''
  await db.query(`INSERT INTO activity (tenant_id, card_id, board_id, actor_id, kind, detail) VALUES ($1, $2, $3, $4, 'entry', $5)`, [
    ctx.tenantId,
    card.id,
    card.board_id,
    ctx.userId,
    JSON.stringify({ who: name, action, ...(result && { result }) }),
  ])
}

/** 90 becomes "1h 30m". */
export const readable = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? ` ${minutes % 60}m` : ''}` : `${minutes}m`)
