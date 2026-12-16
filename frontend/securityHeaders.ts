/**
 * The rules the browser follows for the pages of the built app. `npm run preview` sends them; the production web
 * server must send the same ones. `npm run dev` sends only the basic ones: its live reload needs inline scripts.
 */
export const basicSecurityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
}

export const pageSecurityHeaders = {
  ...basicSecurityHeaders,
  'Content-Security-Policy': [
    "default-src 'self'",
    // No inline scripts: see public/theme-start.js.
    "script-src 'self'",
    // Board colours, progress bars and the editor set styles on elements.
    "style-src 'self' 'unsafe-inline'",
    // Profile pictures are data addresses; a picture about to be attached is a blob.
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  // Browsers ignore this over http, so it is harmless while trying the build locally.
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}
