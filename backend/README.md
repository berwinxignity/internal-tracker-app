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
| `npm run db:migrate` | Apply new migration files to the admin database and **every** client database |
| `npm run tenant:create -- --slug x --name "X"` | Add a client and create its database |

## Folders

- `migrations/admin/` and `migrations/client/`: numbered `.sql` files. **Never edit a file that has run**; add
  `0002_...sql` for a change, then run `npm run db:migrate`.
- `src/config.ts`: settings from `.env`.
- `src/db/pools.ts`: the admin connection, plus one connection pool per client database (`tenantPool`,
  `poolForTenantRef`).
- `src/db/migrate.ts`: the migration runner (each file in one transaction, applied names kept in `_migrations`).
- `src/scripts/`: the commands above.
- `src/server.ts`: the API. Only `/api/health` so far.

## Not done yet

- Sign-in, sessions, passwords, authenticator codes, and all other API routes.
- Connecting the front end (it still uses sample data in `frontend/src/data/`).
- **Values the diagram does not give** are guesses, marked `assumed` in the SQL: default values, the allowed values of
  `status`, `kind`, `priority` and similar columns, and `users.email` being unique per client. Only `tenant_role` and
  `board_role` have a CHECK rule, because the diagram names their values. Please confirm or correct these before
  real data goes in. They are easy to change now and harder later.
