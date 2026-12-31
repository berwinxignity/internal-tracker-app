// All settings come from environment variables (see .env.example). Nothing secret is written in code.

function text(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback
  if (value === undefined) throw new Error(`Missing setting ${name}. Copy .env.example to .env and fill it in.`)
  return value
}

const sessionSecret = text('SESSION_SECRET', '')

const s3Bucket = text('S3_BUCKET', '')
// A bucket without its keys would fail only at the first upload, so the server does not start.
const s3Setting = (name: string) => (s3Bucket ? process.env[name] || text(`${name} (needed with S3_BUCKET)`) : '')

/** A host such as Render gives the database as one address. When set, it replaces DB_HOST and the rest. */
const url = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL) : null
const fromUrl = (value: string | undefined) => (value ? decodeURIComponent(value) : undefined)

export const config = {
  db: {
    host: url?.hostname ?? text('DB_HOST', 'localhost'),
    port: Number(url ? url.port || '5432' : text('DB_PORT', '5432')),
    user: fromUrl(url?.username) ?? text('DB_USER', 'postgres'),
    password: fromUrl(url?.password) ?? text('DB_PASSWORD', ''),
  },
  adminDbName: text('ADMIN_DB_NAME', 'xignity_control'),
  maintenanceDbName: fromUrl(url?.pathname.slice(1)) ?? text('MAINTENANCE_DB_NAME', 'postgres'),
  port: Number(text('PORT', '4000')),
  corsOrigin: text('CORS_ORIGIN', 'http://localhost:5173'),
  /** Signs the short "password accepted, now the code" ticket. */
  sessionSecret,
  /** How long a signed-in session lasts. */
  sessionHours: Number(text('SESSION_HOURS', '12')),
  /** Where people open the app. Invitation links start with this. */
  appUrl: (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173').replace(/\/$/, ''),
  /** Outgoing email. If SMTP_HOST is empty, no email is sent and the invitation link is printed in the backend console. */
  smtp: {
    host: text('SMTP_HOST', ''),
    port: Number(text('SMTP_PORT', '587')),
    user: text('SMTP_USER', ''),
    password: text('SMTP_PASSWORD', ''),
    from: text('MAIL_FROM', ''),
  },
  /** Where uploaded files are kept. Empty bucket: in the database. */
  s3: {
    bucket: s3Bucket,
    region: s3Setting('S3_REGION'),
    accessKeyId: s3Setting('AWS_ACCESS_KEY_ID'),
    secretAccessKey: s3Setting('AWS_SECRET_ACCESS_KEY'),
  },
  /** An open-source model that reads meetings. Empty baseUrl: Claude is used (ANTHROPIC_API_KEY). */
  ai: {
    baseUrl: text('AI_BASE_URL', '').replace(/\/$/, ''),
    model: text('AI_MODEL', ''),
    apiKey: text('AI_API_KEY', ''),
    /** How long the model thinks first: none, low, medium or high. Empty: the model's own choice. */
    reasoningEffort: text('AI_REASONING_EFFORT', ''),
  },
  /** Behind a web server on this machine, set TRUST_PROXY=true so the visitor's own address is used (rate limit, logs). */
  trustProxy: text('TRUST_PROXY', 'false') === 'true',
  /**
   * Behind a host's proxy (not on this machine): the header in which it puts the visitor's address, such as
   * cf-connecting-ip on Render. Set it only where the proxy overwrites it, or anyone could claim any address.
   */
  clientIpHeader: text('CLIENT_IP_HEADER', '').toLowerCase(),
  /** NODE_ENV=production: the server also serves the built front end, and expects https in front of it. */
  isProduction: process.env.NODE_ENV === 'production',
  webDir: text('WEB_DIR', '../frontend/dist'),
  /** 127.0.0.1: only this machine, such as a web server that adds https. */
  host: text('HOST', '127.0.0.1'),
  /** The sign-in cookie is sent over https only in production. */
  cookieSecure: process.env.NODE_ENV === 'production',
}

/** Called by the server before it starts. The scripts do not need the secret. */
export function requireSessionSecret(): void {
  if (config.isProduction && !config.appUrl.startsWith('https://')) {
    throw new Error('APP_URL must be the https address people open, because NODE_ENV is production.')
  }
  if (sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters. Set it in .env (see .env.example).')
  }
}
