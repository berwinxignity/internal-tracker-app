# Putting Internal Tracker live

One server runs everything: Node serves the built front end and the API, PostgreSQL stores the data, and a web server in front adds https.

## Render (deploys from GitHub by itself)

`render.yaml` in the project root describes the app and its database. It needs paid plans: the free one blocks email.

1. Sign up at render.com with GitHub and give it access to this repository.
2. **New > Blueprint**, choose the repository and the branch, and fill in the email settings it asks for.
3. When the first deploy is green, open the service's **Shell** and make your Platform Admin:

       cd backend && npm run admin:create -- --email you@yourcompany.com --name "Your Name"

4. Open the service's `onrender.com` address and sign in. Invitation links use this address; set `APP_URL` when you add your own domain.
5. Check that the sign-in limit sees your own address: the CSV export of the Audit Log should show your own IP address on your sign-in, not an internal one. If it does not, change `CLIENT_IP_HEADER`.

Every push to the branch deploys again. The database is backed up only by what your Render plan includes; check it before real data goes in.

The rest of this page is for a server of your own.

## What you need

- A server (Linux or Windows) with a domain name pointing to it, such as `tracker.yourcompany.com`
- Node 22.9 or newer, and PostgreSQL
- An email account for sending (SMTP), and an Anthropic API key if meetings should suggest tickets

## First time

1. Copy the project to the server.
2. Install and build:

       cd frontend && npm ci && npm run build
       cd ../backend && npm ci

3. Copy `backend/.env.example` to `backend/.env` and fill it in:

   | Setting | Live value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `APP_URL` | `https://tracker.yourcompany.com` (invitation and reset links start with it) |
   | `TRUST_PROXY` | `true` |
   | `SESSION_SECRET` | a new one, not the one from your computer |
   | `DB_*` | the live database sign-in |
   | `SMTP_*`, `MAIL_FROM` | your email account |
   | `ANTHROPIC_API_KEY` | optional |

4. Create the database and your own Platform Admin:

       npm run db:setup
       npm run admin:create -- --email you@yourcompany.com --name "Your Name" --password "a long passphrase"

   It prints a key: add it in Microsoft Authenticator. The command stays in the server's command history, so change the password after the first sign-in (My Profile).
5. Start the server with `npm start` and keep it running as a service (systemd, pm2, or a Windows service), so it starts again after a restart.
6. Put https in front of port 4000. The shortest way is [Caddy](https://caddyserver.com), which gets the certificate itself. Its whole `Caddyfile`:

       tracker.yourcompany.com {
           reverse_proxy 127.0.0.1:4000
       }

7. Open the address, sign in, and check that an invitation email arrives.

Open only ports 80 and 443 to the internet. PostgreSQL and port 4000 stay closed.

## Backups

`npm run db:backup` (in `backend/`) saves every database, including uploaded files and pictures, to `BACKUP_DIR` and keeps the newest 14. Set `PG_BIN` if `pg_dump` is not found.

- Run it every day (cron, or Windows Task Scheduler).
- Copy the folder to another computer. A backup on the same disk is lost with the disk.
- Keep a copy of `.env` somewhere safe. Without the same `SESSION_SECRET`, recovery codes and the Granola connection in a restored database stop working.

To restore one database, create it empty and run:

    pg_restore --host=localhost --username=postgres --dbname=xignity_control --clean --if-exists xignity_control.dump

Try a restore once before you need it.

## Updating

    npm run db:backup              # in backend/
    # copy the new code, then:
    cd frontend && npm ci && npm run build
    cd ../backend && npm ci && npm run db:migrate
    # restart the service

## Limits to know

- Run one server only: sign-in locks and rate limits are kept in memory.
- "Audit log retention" in Settings is saved, but no old records are removed yet.
- Have the terms and privacy text written before clients sign up.
