/**
 * Calls the backend. The sign-in cookie is sent automatically, and the dev server forwards /api to the
 * backend (see vite.config.ts), so the browser sees one address and no cross-site rules apply.
 */
import { showNotice } from './notice'
import { common } from './text/common'

export class ApiError extends Error {
  readonly status: number
  /** What the server said, such as { error: 'duplicate', fields: ['domain'] }. */
  readonly body: unknown

  constructor(status: number, body: unknown) {
    super(`The server answered ${status}`)
    this.status = status
    this.body = body
  }
}

type Method = 'GET' | 'POST' | 'PATCH'

/** Starts again at sign-in. A full page load also clears every list kept in memory. */
export const goToSignIn = () => window.location.assign('/login')

/** These pages show their own errors, and a "not signed in" answer is normal on them. */
const hasOwnErrors = (method: Method, path: string) =>
  path.startsWith('/auth/') || path.startsWith('/invitations/') || (method === 'POST' && (path === '/admin/workspaces' || path === '/admin/users/invite' || path === '/workspace/invitations' || path.startsWith('/admin/audit/')))

/** Only a request that got no answer is a connection problem. */
function whyNotSaved(error: unknown) {
  if (!(error instanceof ApiError)) return common.saveFailed
  // A 403 without our own answer comes from the firewall in front of the server.
  if (error.status === 403 && error.body === null) return common.saveBlocked
  if (error.status === 409 && (error.body as { error?: string } | null)?.error === 'changed') return common.changedElsewhere
  return error.status >= 500 ? common.serverError : common.saveRefused
}

async function send<T>(method: Method, path: string, body: unknown): Promise<T> {
  try {
    const response = await fetch(`/api${path}`, {
      method,
      // x-tracker-request: the backend refuses a change without it. Another website cannot add it (CORS).
      headers: { 'x-tracker-request': '1', ...(body !== undefined && { 'content-type': 'application/json' }) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000), // a stuck request must not hold up the ones after it
    })
    const data: unknown = await response.json().catch(() => null)
    if (!response.ok) throw new ApiError(response.status, data)
    return data as T
  } catch (error) {
    if (!hasOwnErrors(method, path)) {
      if (error instanceof ApiError && error.status === 401) goToSignIn() // the session ran out
      else if (method !== 'GET' && path !== '/workspace/integrations/granola') showNotice(whyNotSaved(error))
    }
    throw error
  }
}

/** The changes still on their way. */
let pending: Promise<unknown> = Promise.resolve()

/**
 * Requests that change something go one after another, so a later change can never arrive before an earlier
 * one. A read waits for them too, so it never brings back what was there before them.
 */
export function api<T>(method: Method, path: string, body?: unknown): Promise<T> {
  const result = pending.then(() => send<T>(method, path, body))
  if (method !== 'GET') pending = result.catch(() => undefined)
  return result
}

/** Ends the sign-in after the changes still on their way are saved. */
export const signOutAndLeave = () => {
  api('POST', '/auth/logout')
    .catch(() => undefined)
    .finally(goToSignIn)
}
