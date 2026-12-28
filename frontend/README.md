# Internal Tracker: front end

React, TypeScript, Vite, Tailwind and React Router. The app is being connected to the backend in `../backend` (start it too, see its README). A few actions are still stand-ins that reset when the page is refreshed, for example forgot password, replace authenticator and sign out other devices.

## Run it

You need Node.js 22 or newer. Inside this folder:

| Command | What it does |
|---|---|
| `npm install` | Installs everything (first time only) |
| `npm run dev` | Opens the app at http://localhost:5173 |
| `npm run dev -- --host` | Same, and shows an address for phones on the same Wi-Fi |
| `npm run lint` | Checks the code, and that colours are only in `colors.css` |
| `npm run build` | Checks types and makes the production version in `dist/` |

If new styles do not appear while the app is running, stop it (Ctrl + C) and run `npm run dev` again.

## Production

`npm run preview` serves the built app with the security headers in `securityHeaders.ts`. The production web server must send the same ones; do not serve source maps or `src/`. Scripts written inside a page are blocked, so put them in a file (see `public/theme-start.js`).

## Tests

`npm test` checks that dates follow the chosen time zone (`tests/dates.test.mjs`) and how meeting note previews are cut into lines (`tests/preview.test.mjs`).

## Pages

| Address | Page | Module |
|---|---|---|
| `/t/1001` | Sends a signed-in person to their start page, others to `/login` | 3.1 |
| `/t/1001/boards` | My Boards of a user | 3.1 |
| `/t/1001/invitation/1` | Onboarding of an invited person; `/t/1001/invitation/1/email` is the email | 3.1 |
| `/t/1001/admin` | Same as `/t/1001`. Every workspace (tenant) has its own number; Halcyon Freight is 1001 | 2.1 |
| `/t/1001/admin/invitation` | Client onboarding (3 steps) | 2.1 |
| `/t/1001/admin/forgot-password` | Client forgot password | 2.1 |
| `/t/1001/admin/boards` | Board list | 2.3 |
| `/t/1001/admin/boards/new` | Create board popup | 2.3 |
| `/t/1001/admin/boards/q4-route-planning` | Kanban board | 2.4 |
| `/t/1001/admin/boards/q4-route-planning/cards/HF-146` | Card details (Workspace Admins can also move it to another board) Its **Files** part (`components/CardFiles.tsx`) keeps a card’s files; a file dropped on a board column makes a card. Its **Spent hours** part (`components/CardHours.tsx`) records time by hand or with a timer; the board shows each card’s and column’s total. | 2.5 |
| `/t/1001/admin/boards/q4-route-planning/cards/HF-146` | A card with a picture and pins in its comments | 2.10 |
| `/t/1001/admin/boards/q4-route-planning/analytics` | Board analytics | 2.12 |
| `/t/1001/admin/people` | People: members, invitations (`/invitations`), board access (`/boards`) | 2.7 |
| `/t/1001/admin/people` | Set leave under a member's status. On a board: leave notice, Reminder rule ("…" menu), Send reminder (in a card) | 2.11 |
| `/t/1001/admin/people/activity` | Activity Log of the workspace | 2.8 |
| `/t/1001/admin/notifications` | Notifications | 2.8 |
| `/t/1001/admin/dashboard` | Dashboard. **Add a card** (or C) opens a popup to add a card to any board (`components/AddCardDialog.tsx`). The same button is in the top-left corner of each board. While a title is typed, here and in "add several cards", cards of that board that may be the same work are listed (`similarCards.ts`) | Extra |
| `/t/1001/admin/integrations` | Integrations: connect Granola with a real API key, then turn meeting notes into cards on a board | Extra |
| `/t/1001/admin/settings` | Profile & Settings, with Sign out | 2.8 |
| `/t/1001/admin/dashboard` | Workspace dashboard | 2.2 |
| `/login` | The one sign-in of everyone: Platform Admin, Workspace Admin and User | 1.1 |
| `/admin/authenticator` | Authenticator setup and recovery codes | 1.2 |
| `/admin/forgot-password` | Forgot password (5 steps) | 1.2 |
| `/admin/verify` | New device: authenticator or recovery code | 1.3 |
| `/admin/dashboard` | Dashboard | 1.3 |
| `/admin/workspaces` | Workspace list | 1.4 |
| `/admin/workspaces/new` | Create workspace popup | 1.4 |
| `/admin/workspaces/:id` | Workspace details | 1.5 |
| `/admin/audit-log` | Audit log | 1.6 |
| `/admin/users` | Admin users | 1.7 |
| `/admin/settings` | Settings | 1.8 |
| `/admin/profile` | My profile and Sign out | 1.8 |
| `/admin/notifications` | Notifications | 1.8 |

**Welcome guide:** the first time a person signs in to a client workspace, a popup with a few short steps opens (`components/WelcomeGuide.tsx`, words in `text/welcome.ts`). The backend remembers who has seen it. It can be opened again from the keyboard shortcuts list (press ?).

## Sign-in (real, from the backend)

Start the backend first (`backend/README.md`), then `npm run dev` here. `/api` is forwarded to the backend (`vite.config.ts`). Make accounts in `backend/`:

- Platform Admin: `npm run admin:create -- --email you@x.com --name "You"`
- A person in a client: `npm run user:create -- --client 1001 --email a@b.com --name "A" --role ADMIN` (`ADMIN` = Workspace Admin, `MEMBER` = User)

Both print the authenticator key (type it into Microsoft Authenticator) and 10 recovery codes **once**. Sign in at `/login`. Only the sign-in and the Platform Admin dashboard use the backend so far.

## Sample sign-in (old, for screens not connected yet)

Not real credentials. They are in `src/data/adminAccounts.ts`. The Platform Admin one below no longer works.

- Email: `alex.morgan@tracker-admin.io`
- Password: `correcthorse`
- Authenticator code: `482190` or `391742`
- Client workspace (`/t/1001/admin`): email `pm@halcyonfreight.com`, password `correcthorse`, code `730518`
- User (`/t/1001`): email `priya.nair@halcyonfreight.com`, password `correcthorse`, code `730518`. `sofia@halcyonfreight.com` has no boards
- Recovery code: `7KQ2-M9XD` (all 10 are in `src/data/adminAuthenticator.ts`)
- To test a new device, sign in at `/login?device=new`

## Folders in `src`

| Folder or file | What is in it |
|---|---|
| `theme/colors.css` | **Every colour of the app.** Change the palette here only |
| `theme/theme.css` | Font, text sizes, rounded corners, screen widths |
| `text/` | All words shown on screen, so they can be changed or translated |
| `pages/` | One file per page |
| `components/` | Parts shared by pages: button, input, code boxes, layout |
| `hooks/` | How pages get and change data |
| `data/` | Sample data and the stand-in for the backend |
| `paths.ts`, `App.tsx` | Page addresses |

Data flows one way: **page → hook → data**. Pages never import `data/` (lint checks this), so adding the backend means changing hooks, not pages.

## Screen widths

| Device | Width | Tailwind prefix |
|---|---|---|
| Phone | up to 760 px | none |
| Tablet | 761–1023 px | `tablet:` |
| Desktop | from 1024 px | `desktop:` |
| Phone held sideways | up to 500 px high | `short:` |
