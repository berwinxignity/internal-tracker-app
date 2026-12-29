# Internal Tracker: backend

Node + TypeScript + Fastify + PostgreSQL (`pg`). Design: **one admin database plus one database for each client**
(see the "Xignity Schema - Many Clients" diagram).

| Database | Name | Tables | Made by |
|---|---|---|---|
| Admin (only one) | `xignity_control` | 6: staff, staff sign-ins, client register, client logins, audit log, `_migrations` | `npm run db:setup` |
| Client (one each) | `xignity_control_c1001`, `..._c1002`, ... | 31: people, boards, tickets, guides, integrations... | `npm run tenant:create` |

## First-time setup

1. Install Node 22.9 or newer and PostgreSQL (the one you open in pgAdmin 4).
2. In this folder: `npm install`
3. Copy `.env.example` to `.env` and put your Postgres user and **password** in it. `.env` is ignored by git.
4. `npm run db:setup` creates the admin database and its tables.
5. `npm run tenant:create -- --slug acme --name "Acme Ltd"` creates a client. The first one gets number 1001
   (the `1001` in the front end's `/t/1001/...`) and the database `xignity_control_c1001`.
6. `npm run dev` starts the API at http://localhost:4000. Open `/api/health` to check it reaches the database.

In pgAdmin 4: add a server (host `localhost`, port from `.env`), then press F5 on **Databases** to see the new ones.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | API with auto-restart |
| `npm run build` | Type check only |
| `npm run db:setup` | Create the admin database and tables (safe to repeat) |
| `npm start` | The server without auto-restart. With `NODE_ENV=production` it also serves the built front end (`../docs/DEPLOY.md`) |
| `npm run db:backup` | Dump every database into `BACKUP_DIR` |
| `npm run db:migrate` | Apply new migration files to the admin database and **every** client database |
| `npm run tenant:create -- --slug x --name "X"` | Add a client and create its database |
| `npm run admin:create -- --email a@b.com --name "Name"` | Add a Platform Admin. Prints the password (if you gave none), the authenticator key and 10 recovery codes **once** |
| `npm run user:create -- --client 1001 --email a@b.com --name "Name" --role ADMIN` | Add a person to a client (`ADMIN` = Tenant Admin, `MEMBER` = Tenant User), for testing until invitations are built |

## Folders

- `migrations/admin/` and `migrations/client/`: numbered `.sql` files. **Never edit a file that has run**; add
  `0002_...sql` for a change, then run `npm run db:migrate`.
- `src/config.ts`: settings from `.env`.
- `src/db/pools.ts`: the admin connection, plus one connection pool per client database (`tenantPool`,
  `poolForTenantRef`).
- `src/db/migrate.ts`: the migration runner (each file in one transaction, applied names kept in `_migrations`).
- `src/scripts/`: the commands above.
- `src/auth/`: passwords (scrypt), authenticator codes (TOTP), the sign-in ticket, sessions, and the 5-tries lock.
- `src/routes/auth.ts`: the sign-in API (below).
- `src/server.ts`: the API.

## Sign-in API

One sign-in for everyone. The **email decides the role**; the front end never chooses it.

1. `platform_admins` has the email: **Platform Admin**.
2. Otherwise `client_logins` (admin database) says which client database to open. There `tenant_memberships.tenant_role` decides: `ADMIN` = **Tenant Admin**, `MEMBER` = **Tenant User**.

| Call | Does |
|---|---|
| `POST /api/auth/login` `{email, password}` | Right: `{step:"code", ticket}` (valid 5 minutes). Wrong: 401 with one message that never says which part was wrong. 5 wrong tries lock the email for 15 minutes (429) |
| `POST /api/auth/verify-code` `{ticket, code}` | Right code: sets the sign-in cookie (`sid`, httpOnly) and returns `{role, name, email}`. A code works once |
| `GET /api/auth/me` | The signed-in person, or 401. The front end calls it on page load to choose where to go |
| `POST /api/auth/logout` | Ends the session |
| `GET /api/auth/password` | `{changedAt}`: when the signed-in person's password was last set |
| `POST /api/auth/password` `{currentPassword, newPassword, code}` | Change password, for all three roles. New one: 12+ characters, not the current one, not holding the email, not a common one. Success ends **every** session of the person, this one too. Wrong password or code: 400, and it counts towards the same 5-try lock as sign-in |

Needs `SESSION_SECRET` (32+ characters) in `.env`. All three roles sign in end to end. The code can be a 6-digit authenticator code or a recovery code (`7KQ2-M9XD`, each works once; capitals, spaces and the dash do not matter). `/api/auth/me` returns `role` (`platform_admin`, `tenant_admin` or `tenant_user`) and, for clients, `tenantRef`.

Added to the diagram (migrations `0002`): authenticator columns on client `users` (`totp_secret`, `totp_last_step`) and the recovery-code tables `admin_recovery_codes` and `recovery_codes`.

## Platform Admin: Admin Users and Audit Log

| Call | What it does |
| --- | --- |
| `GET /api/admin/users` | Admins and open invitations |
| `POST /api/admin/users/invite`, `/resend`, `/revoke` | A 72-hour single-use link (`APP_URL/invite/a.<token>`). An email already used on the platform is refused (409) |
| `POST /api/admin/users/deactivate`, `/reactivate`, `/reset-mfa` | Deactivate and reset end the sessions at once. You cannot deactivate yourself |
| `POST /api/auth/setup/start`, `/complete` | After a reset, sign-in answers `step: setup`; these set up the authenticator again and give new recovery codes |
| `GET /api/admin/audit` | Admin actions and every client's log, with the last integrity check |

The audit tables are append-only and chained by hash (a trigger refuses changes). The chain is checked when the server starts and daily at 02:00 UTC; results are in `audit_checks`.

## Create Workspace and invitations

`POST /api/admin/workspaces` (Platform Admin only) saves the client, creates its own database, stores the first admin's invitation (valid 72 hours; only a hash of the link is kept) and emails the link `APP_URL/invite/<token>`. The token starts with the client number, so the server knows which database to open. Same client name, domain or contact email twice is refused (409).

The link opens the onboarding screens, which call:

| Call | Does |
|---|---|
| `GET /api/invitations/:token` | Is the link still good? Returns workspace name, email, hours left |
| `POST /api/invitations/:token/start` | Name + password -> authenticator QR code (as an SVG path) and key. Nothing is saved yet: the choices travel in a sealed ticket |
| `POST /api/invitations/:token/complete` | The 6-digit code -> the account is created, the invitation is used up, and the person is signed in |

A workspace is **Pending** until its first admin accepts, then **Active**; **Inactive** when suspended.

Actions on one workspace (Platform Admin), all recorded in the audit log:

| Call | Does |
|---|---|
| `PATCH /api/admin/workspaces/:slug` | Edit name, workspace name, domain, phone; the contact email only while Pending (a new one gets a new invitation). Card names keep the original client initials |
| `POST .../invitation/resend`, `.../revoke` | New link (the old one stops working), or cancel it |
| `POST .../deactivate`, `.../reactivate` | Deactivate signs everyone in that client out and blocks sign-in |

### Email (SMTP)

Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM` in `.env`, then restart the backend. For Gmail use `smtp.gmail.com`, port `587`, and an **App Password** (Google account > Security > 2-Step Verification > App passwords), not the normal password. With `SMTP_HOST` empty nothing is sent: the invitation link is **printed in the backend console**, so the whole flow can be tested. The delivery result is told only to the admin who clicked Create (the schema has no delivery status), so reopening the list later shows "Invitation sent" even if that email failed.

## Workspace API: people, boards, stages, cards

For a signed-in client person. The workspace comes from the sign-in, never from the address. A Workspace Admin (`ADMIN`) sees and manages every board; a User (`MEMBER`) sees only boards they were given and may add and move cards there. Answers use the shapes the front end already has. Card names such as `AL-146` are the client's initials plus the card number (`cards.number`, unique per client).

| Call | Does |
|---|---|
| `GET /api/workspace/people` | Members with role, status, colour, picture |
| `GET/POST /api/workspace/boards`, `PATCH .../boards/:id` | List, create (with the 3 starting stages), and change: name, description, background, status (active, archived, deleted), reminder days, who has access, and your own star |
| `GET /api/workspace/kanban` | Stages and cards of every board you may open |
| `POST .../boards/:id/stages`, `.../stages/:sid/move`, `.../stages/:sid/delete` | Add, reorder, delete a stage (its cards go to another) |
| `POST .../boards/:id/cards`, `PATCH .../cards/:cardId`, `POST .../cards/:cardId/move`, `.../move-board` | Add, edit (title, priority, due, labels, assignees), move, move to another board |

Added to the diagram (migration client `0003`): `users.photo`; `boards.description`, `background`, `reminder_days`; `board_stars` (stars are personal); `card_assignees` (a card can have several assignees). Everyone given a board is saved as **Contributor**.

### Card details

| Call | Does |
|---|---|
| `GET /api/workspace/details` | Description, steps, comments and activity of every card you may open (the board shows comment counts and the analytics use the activity). Loaded once after sign-in; if workspaces grow large this should be split per card |
| `PATCH /api/workspace/cards/:id/description` | Rich text (JSON), stored in `cards.body` |
| `POST .../steps`, `PATCH .../steps/:n`, `POST .../steps/:n/delete` | Checklist steps |
| `POST .../comments`, `PATCH .../comments/:n`, `POST .../comments/:n/delete` | Comments with replies and one optional picture (PNG, JPEG, GIF or WebP up to 1.5 MB, with up to 30 pinned notes; never SVG). Only the author edits or deletes; a deleted comment keeps its place |
| `POST .../comments/:n/like`, `.../reaction` | Toggle your like or an emoji |
| `POST .../activity` | A line under Activity (who it is about, action, result, reminder or not) |
| `GET /api/workspace/attachments/:id` | The picture of a comment, only for people who can open the board; sent as an image with `nosniff` |

Added to the diagram (migration client `0004`): `card_comments.seq`, `reply_to`, `deleted_at`; `card_steps.seq`; `comment_likes`; `comment_reactions`; `attachment_pins`. Comments and steps are numbered by `seq`, as on the screen.

## Safety rules

- Every answer carries the headers of `src/securityHeaders.ts`; `Strict-Transport-Security` only when `NODE_ENV=production`.
- A card title over 120 characters and an assignee who may not be on the card are refused (400).
- A comment picture must be a PNG, JPEG, GIF or WebP by its content, not only by its label (`src/images.ts`).

## Account, people, leave and notifications

| Call | Does |
|---|---|
| `POST /api/auth/forgot`, `GET/POST /api/auth/reset/:token` | Emails a 30-minute link that works once; the new password also needs an authenticator code and ends every session |
| `POST /api/auth/device/start`, `/complete`; `POST /api/auth/recovery-codes` | Replace the authenticator; new recovery codes (Platform Admins) |
| `GET /api/auth/sessions`, `POST .../sign-out` | Where you are signed in; sign out the others |
| `GET/POST /api/workspace/invitations`, `.../resend`, `.../revoke`, `POST /api/workspace/members/:id/remove` | A Workspace Admin invites and removes people |
| `/api/workspace/leave`, `/reminders`, `/cards/:id/reminder`, `/notifications` | Leave with card handover, card reminders, the admin's notifications |
| `GET /api/platform`, `/api/admin/settings`, `/profile`, `/notifications` | Platform settings, the Platform Admin's profile and notifications |

Every hour `src/jobs.ts` starts and ends leave, sends "due soon", "overdue" and board-rule reminders, and tells the admins about expired invitations.

## Not done yet

- "Audit log retention" is saved, but no records are removed or archived.
- The sign-in lock and rate limits are kept in memory: one server only.
- **Values the diagram does not give** are guesses, marked `assumed` in the SQL: default values, the allowed values of
  `status`, `kind`, `priority` and similar columns, and `users.email` being unique per client. Only `tenant_role` and
  `board_role` have a CHECK rule, because the diagram names their values. Please confirm or correct these before
  real data goes in. They are easy to change now and harder later.

## Set a new password for a client person

`npm run user:password -- --client 1001 --email a@b.com` asks for the new password (not shown). Signed-in people change theirs on their profile page; use this one for a forgotten password, until "Forgot password" is built. A lock after 5 wrong tries is cleared by restarting the backend.

## Protections and tests

- **Changes need our header.** Every POST and PATCH must send `x-tracker-request: 1` (the front end does), so another website cannot act with a signed-in person's cookie. The Granola webhook is exempt.
- **Sign-in limits.** 5 wrong tries lock an account for 15 minutes; one network address also gets at most 100 sign-in, password or invitation requests in 15 minutes. Behind a web server set `TRUST_PROXY=true`.
- `npm test`: quick checks, no database.
- `npm run test:api`: starts the server against temporary databases (`tracker_it_…`) and deletes them afterwards. Needs PostgreSQL and `.env`; sends no email and calls no AI.
