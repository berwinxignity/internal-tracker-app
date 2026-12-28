/**
 * Stops another website from making changes with the signed-in person's cookie (cross-site request forgery).
 * The cookie is SameSite=Lax, and on top of that every change must carry a header of our own. A form cannot
 * set one, and a script on another website would first have to be let in by CORS, which only allows our app.
 */
const READS = new Set(['GET', 'HEAD', 'OPTIONS'])

export const CSRF_HEADER = 'x-tracker-request'

export const isCrossSite = (method: string, path: string, headers: Record<string, unknown>): boolean =>
  // Granola calls its webhook from outside, without a cookie; the signature proves who it is.
  !READS.has(method) && !path.startsWith('/api/webhooks/') && headers[CSRF_HEADER] !== '1'
