// All settings come from environment variables (see .env.example). Nothing secret is written in code.

function text(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback
  if (value === undefined) throw new Error(`Missing setting ${name}. Copy .env.example to .env and fill it in.`)
  return value
}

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
}
