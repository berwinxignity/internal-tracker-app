import { createHmac, timingSafeEqual } from 'node:crypto'
import { config } from '../config.js'

// A short ticket given after the password is right, to be sent back with the authenticator code.
// It is signed, so nothing needs to be stored. It lasts 5 minutes.
const TICKET_MINUTES = 5

export type TicketPayload =
  | { k: 'admin'; email: string; adminId: string }
  | { k: 'tenant'; email: string; tenantRef: number; userId: string }

const sign = (body: string) => createHmac('sha256', config.sessionSecret).update(body).digest('base64url')

export function makeTicket(payload: TicketPayload): string {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + TICKET_MINUTES * 60_000 })).toString('base64url')
  return `${body}.${sign(body)}`
}

export function readTicket(ticket: unknown): TicketPayload | null {
  if (typeof ticket !== 'string') return null
  const [body, signature] = ticket.split('.')
  if (!body || !signature) return null
  const expected = Buffer.from(sign(body))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TicketPayload & { exp: number }
    return data.exp > Date.now() ? data : null
  } catch {
    return null
  }
}
