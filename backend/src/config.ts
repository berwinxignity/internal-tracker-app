// All settings come from environment variables (see .env.example). Nothing secret is written in code.

function text(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback
  if (value === undefined) throw new Error(`Missing setting ${name}. Copy .env.example to .env and fill it in.`)
  return value
}

const sessionSecret = text('SESSION_SECRET', '')

export const config = {
  db: {
    host: text('DB_HOST', 'localhost'),
    port: Number(text('DB_PORT', '5432')),
    user: text('DB_USER', 'postgres'),
    password: text('DB_PASSWORD', ''),
  },
  adminDbName: text('ADMIN_DB_NAME', 'xignity_control'),
  maintenanceDbName: text('MAINTENANCE_DB_NAME', 'postgres'),
  port: Number(text('PORT', '4000')),
  corsOrigin: text('CORS_ORIGIN', 'http://localhost:5173'),
  /** Signs the short "password accepted, now the code" ticket. */
  sessionSecret,
  /** How long a signed-in session lasts. */
  sessionHours: Number(text('SESSION_HOURS', '12')),
  /** Where people open the app. Invitation links start with this. */
  appUrl: text('APP_URL', 'http://localhost:5173').replace(/\/$/, ''),
  /** Outgoing email. If SMTP_HOST is empty, no email is sent and the invitation link is printed in the backend console. */
  smtp: {
    host: text('SMTP_HOST', ''),
    port: Number(text('SMTP_PORT', '587')),
    user: text('SMTP_USER', ''),
    password: text('SMTP_PASSWORD', ''),
    from: text('MAIL_FROM', ''),
  },
  /** Behind a web server on this machine, set TRUST_PROXY=true so the visitor's own address is used (rate limit, logs). */
  trustProxy: text('TRUST_PROXY', 'false') === 'true',
  /** The sign-in cookie is sent over https only in production. */
  cookieSecure: process.env.NODE_ENV === 'production',
}

/** Called by the server before it starts. The scripts do not need the secret. */
export function requireSessionSecret(): void {
  if (sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters. Set it in .env (see .env.example).')
  }
}
