/**
 * Sent with every answer of the API, which is only ever data: nothing in it may run, load or be put in a frame.
 * The pages have their own rules (frontend/securityHeaders.ts).
 */
export const apiSecurityHeaders = (isProduction: boolean): Record<string, string> => ({
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  // Signed-in data: neither the browser nor anything in between keeps a copy.
  'cache-control': 'no-store',
  // Only over https: tells the browser never to use http for this address again.
  ...(isProduction && { 'strict-transport-security': 'max-age=31536000; includeSubDomains' }),
})
