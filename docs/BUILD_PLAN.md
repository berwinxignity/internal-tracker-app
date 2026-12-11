# Internal Tracker: front-end build plan

Build one module at a time, in this order. Stop after each module so it can be reviewed.

- **Requirements:** `Internal_Tracker_Phase_1_and_Phase_2_Requirements_v1.16.docx` (all 3 phases; "Doc" below is the section number)
- **Designs:** `canvases/` (P1 = `phase1-platform-admin`, P2 = `phase2-client-workspace`, P3 = `phase3-users`). These are design files, not app code: rebuild them as components. `Mobile*` and `Tablet*` files show the small-screen layouts.
- **Past decisions:** `HANDOFF.md`

## How we work

1. Build **only the next module** marked `[ ]`.
2. Make it responsive for 1440, 768 and 390 px wide. The user does the checking (changed 7 Dec 2026).
3. Report: what was built, the link to open, what to click to test it, and anything not finished.
4. **Stop and wait.** Start the next module only after the user says OK. Fix review comments first.
5. When approved, mark the module `[x]`.

## Technical rules

- React, TypeScript (strict), Vite, Tailwind, React Router. One app for all three roles.
- **Front end only.** No API, backend, database or network calls.
- Sample data lives in `src/data/`. Screens never import it directly: they use hooks in `src/hooks/` (for example `useBoards`). When the backend arrives, the hooks change and the screens stay mostly as they are.
- Changes stay in memory and reset on refresh. Sign-in accepts sample accounts only. Never put real passwords or keys in the code.
- Font (Inter) and spacing come from the designs and are defined once in the theme. Colours follow the next section.
- Pages for another role show "Page not found". This is for display only; the backend must enforce it (Doc 4.7).

## Colours: one file changes the whole app

The colour palette is **not final**. Changing it must mean editing one file only: `src/theme/colors.css`.

- That file holds every colour as a CSS variable named by its **job**, not its colour: `--color-primary`, never `--color-blue`. Tailwind reads these variables, so screens use classes such as `bg-primary` and `text-muted`.
- **No colours anywhere else:** no hex, rgb or hsl values in components, no Tailwind palette classes (`bg-blue-600`, `text-white`, `bg-black/50`), no colours in inline styles, SVGs or sample data. The designs contain hex values: map each one to a variable.
- Remove Tailwind's built-in palette so those classes do not work, and add a check to `npm run lint` that fails if a colour is written outside the file.
- Charts, shadows, popup overlays, focus rings, status tags, priorities, labels, avatars and board backgrounds use variables too. Labels and backgrounds store a name (`label-3`), not a colour. Uploaded images are the only exception.
- Light and dark themes are two blocks in the same file with the same variable names.
- Put a comment beside each variable saying where it is used. Text must stay readable on its background (contrast at least 4.5:1); report any pair that fails after a palette change.

Starting values from the designs (light theme; add the rest as screens need them):

| Variable | Value | Used for |
|---|---|---|
| `--color-primary` | `#2563EB` | Main buttons, links, selected items |
| `--color-primary-hover` | `#1D4ED8` | Main button on hover |
| `--color-on-primary` | `#FFFFFF` | Text on main buttons |
| `--color-text` | `#0F172A` | Main text |
| `--color-muted` | `#64748B` | Secondary text |
| `--color-border` | `#E2E8F0` | Lines and borders |
| `--color-page` | `#F7F8FA` | Page background |
| `--color-surface` | `#FFFFFF` | Cards, popups, menus |

Also needed: success, warning and danger (each with a text and a soft background colour), overlay, focus ring, chart, avatar, label, priority and board background colours.

## A module is done when

- It matches its design and the rules in its document section.
- Colours come only from `src/theme/colors.css`. Test: temporarily change `--color-primary` to another colour; everything primary changes and nothing keeps the old one.
- Every button works, or is clearly disabled. No dead links.
- Forms show errors. Lists have loading, empty and error states.
- It works on desktop, tablet and phone, and with the keyboard.
- `npm run build` and lint pass, and the browser console has no errors.

## Phase 1: Platform Admin

| Done | Module | What is built | Design (P1) | Doc |
|---|---|---|---|---|
| [x] | **1.1 Setup and admin login** | Project setup, theme with `colors.css` and the colour check, basic buttons and inputs, sign-in page | `Main` | 2.1 |
| [x] | **1.2 Authenticator and forgot password** | Authenticator setup and code, forgot password | `MFA`, `ForgotPassword` | 2.1, 6.1, 6.2 |
| [x] | **1.3 Admin layout and dashboard** | Side menu, top bar, ☰ menu on small screens, dashboard, sign out | `Dashboard`, `MobileMenu` | 2.2, 6.4 |
| [x] | **1.4 Workspace list and create** | Table, search, filters, create workspace | `Workspaces`, `CreateWorkspace` | 2.3 |
| [x] | **1.5 Workspace details** | Details, edit, resend or revoke invitation, deactivate, reactivate | `WorkspaceDetail` | 2.3 |
| [x] | **1.6 Audit log** | Log table, filters, details | `AuditLog` | 2.4 |
| [x] | **1.7 Admin users** | List, invite, deactivate, reactivate | `AdminUsers` | 2.8 |
| [x] | **1.8 Settings, profile, notifications** | Platform settings, my profile, notifications | `Settings`, `Profile`, `Notifications` | 2.5–2.7 |

## Phase 2: Client Workspace (Workspace Admin)

| Done | Module | What is built | Design (P2) | Doc |
|---|---|---|---|---|
| [x] | **2.1 Sign-in and onboarding** | Sign in, accept invitation, 3-step onboarding, forgot password | `Main`, `Onboarding`, `ForgotPassword` | 3.1 |
| [x] | **2.2 Workspace layout and dashboard** | Workspace menu and dashboard | `Dashboard` | 3.2 |
| [x] | **2.3 Boards** | Board list and create board | `Boards`, `CreateBoard` | 3.3 |
| [x] | **2.4 Kanban board** | Stages, cards, drag and drop, filters, add card | `Board` | 3.4 |
| [x] | **2.5 Card details** | Card fields, comments, replies, reactions, activity | `CardDetail` | 3.4 |
| [x] | **2.6 Board menu** | "…" menu, backgrounds, full screen, keyboard shortcuts | `BoardMenu`, `BoardMenuDark` | 3.3, 6.5 |
| [x] | **2.7 People** | Members, invitations, board access | `People`, `Invitations`, `BoardAccess` | 3.6 |
| [x] | **2.8 Settings, notifications, activity log** | Profile and settings, notifications, workspace audit log (no separate design file: check the doc) | `Settings`, `Notifications` | 3.5, 3.7, 3.8 |
| [x] | **2.9 About and add several cards** | About panel, bulk add | `BoardAbout`, `BoardBulk` | 3.4 |
| [x] | **2.10 Image pins** | Image comments with numbered pins | `CardPins`, `CardPinsAdd` | 3.4 |
| [x] | **2.11 Leave and reminders** | Set leave, hand over cards, notices, reminder rule, Send reminder | `PeopleLeave`, `BoardRule` | 3.9, 3.10 |
| [x] | **2.12 Board analytics** | Health, charts, card timeline, member table | `BoardAnalytics` | 3.11 |

The weekly summary email (Doc 3.12) has no screen.

## Phase 3: Users

Reuses the Phase 2 board and card with fewer permissions. Do not copy the code.

| Done | Module | What is built | Design (P3) | Doc |
|---|---|---|---|---|
| [ ] | **3.1 User sign-in and My Boards** | Invitation and sign-in, forgot password, My Boards, no-boards and blocked pages | `Main` (email), `SignIn`, `ForgotPassword`, `MyBoards`, `States` | 4.1–4.4, 4.7 |
| [ ] | **3.2 User board** | Board, read-only members list and About, add several cards | `Board`, `BoardAbout`, `BoardBulk` | 4.5 |
| [ ] | **3.3 User card** | Card with comments only (no activity), image pins, Send reminder | `CardDetail`, `CardPins` | 4.5 |
| [ ] | **3.4 User settings and leave** | Profile and settings, own leave | `Settings`, `SettingsLeave` | 4.6 |
