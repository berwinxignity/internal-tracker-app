/**
 * The rules the browser follows for the pages of the built app. `npm run preview` sends them; the production web
 * server must send the same ones. `npm run dev` sends a looser policy: its live reload needs an inline script and a
 * web socket. It still stops pages from loading anything from other websites.
 */
export const basicSecurityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  // The app uses none of these.
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}

export const devSecurityHeaders = {
  ...basicSecurityHeaders,
  'Content-Security-Policy': [
    "default-src 'self'",
    // React's live reload starts with an inline script.
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    // Vite's live reload talks over a web socket on the same address.
    "connect-src 'self' ws://localhost:* ws://127.0.0.1:*",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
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
