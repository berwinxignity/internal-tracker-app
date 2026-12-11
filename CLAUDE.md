# Internal Tracker: project rules

These rules apply to every chat. Start by reading, in this order:

1. `docs/BUILD_PLAN.md` (module order, technical rules, what "done" means)
2. `docs/PROGRESS.md` (what is built, review comments, decisions, open questions)
3. `docs/HANDOFF.md` (past decisions about the designs; long, so search it for the module's screens instead of reading it all)
4. `docs/Internal_Tracker_Phase_1_and_Phase_2_Requirements_v1.16.docx` (only the sections listed for the module; unzip `word/document.xml` and strip the tags to read it)

Start at "Where we are now" at the top of `docs/PROGRESS.md`. To save tokens, read only what the current module needs.

## How we work

- Build **one module at a time**, in build plan order, then **stop for the user's review**. Start the next one only after the user says OK. Fix review comments first.
- Explain things to the user in **simple English**.
- Keep `docs/PROGRESS.md`: after each module, write the date, what was built, the page URL, the user's review comments and any decisions.
- **Document everything properly.** Besides `docs/PROGRESS.md`, keep `frontend/README.md` up to date (pages, sample sign-ins, folders) with every module, and comment code where the reason is not obvious.
- When the user approves a module, mark it `[x]` in `docs/BUILD_PLAN.md`.

## UI design

- Every screen must look **identical to the design**: same layout, spacing, sizes, fonts, icons, wording and starting colours, on desktop, tablet and phone.
- The design is **not final**; the user will change it later. Match the current design until then.
- **Do not redesign or add anything.** If something is missing or unclear in the design, ask the user.
- **Do not edit the designs** (the links or `docs/canvases`).
- Design links:
  - Phase 1 Platform Admin: https://claude.ai/artifact/Rc5dYRe54tRxug52tr4ByQ
  - Phase 2 Client Workspace: https://claude.ai/artifact/4dPQUFhHiPjMqfL1b4DpkP
  - Phase 3 Users: https://claude.ai/artifact/ETtyyoJRp589oEppr8sCjH
- The source files of the same designs are in `docs/canvases`. Use them for exact sizes and colours. If the links do not open, use these.
- **Do not test or take screenshots.** Just build the page, responsive on desktop, tablet and phone. The user tests it and says what to change. Run only `npm run lint` and `npm run build`. Keep replies and token use small.

### Responsive pattern (the user checks this every time)

- No sideways page scrolling. Tables become **cards or lists** on phones (and on tablets when the table does not fit); see `WorkspaceCards` in `pages/admin/AdminWorkspacesPage.tsx`.
- A box with `overflow-x-auto` also needs `relative`, or hidden (`sr-only`) text inside it widens the page and pushes popups off-screen.
- On phones, a page's add button (Create Workspace) is small, in one row with the title, on the right; the intro text is hidden (`components/PageHeading.tsx`), never full width. Keep empty space around it small. Search is full width; dropdown filters sit two per row, not stacked. Popup buttons stack.
- Popups use `components/Dialog.tsx`. Pages sit inside `components/AdminLayout.tsx` (Platform Admin) or `components/WorkspaceLayout.tsx` (client workspace) and use its padding pattern (copy from an existing page).

## Code

- **Adding a page:** address in `paths.ts`, route in `App.tsx`, words in `text/`, sample data in `data/`, a hook in `hooks/`, page in `pages/`. Pages never import `data/`.
- Reuse what exists: `Button`, `ButtonLink`, `TextField`, `TextLink`, `Dialog`, `Select` (never the browser's `<select>`: its list goes off-screen on phones), `ClientAvatar`, `Avatar`, `TimeZoneSelect`, `Switch`, `UploadButton`, `SuccessMessage`, `data/createStore.ts`, `WorkspaceStatusPill`, `WorkspaceAuthCard`, `PersonAvatar`, `BoardTile`, `BoardMenu`, `BoardFormDialog`, `LargeDialog` (big popup, used by the card), `SidePanel` (panel on the right), `DiscardDialog` (unsaved changes), `AddCardsDialog`, `PinnedImage` and `PinViewer` (pictures with pins), `RichText` and `RichTextEditor` (Tiptap; content is JSON, see `richContent.ts`), `PopupMenu`, `Tooltip` (automatic on icon buttons with an `aria-label`; use `data-tooltip`, not `title`, elsewhere), `KanbanStage`, `KanbanCard`, `useShowMessage` (short message), `useShortcuts` (keys; list them in `text/shortcuts.ts`), `dates.ts`, `AuditLog` (both audit logs), `SecurityDialogs` (change password, replace device), `useRecordEvent` (adds to the Activity Log), `useAway` and `AwayTag` (who is on leave), `LeaveDialog`, `CardReminder`, `MoveCardDialog` (move a card to another board), `PasswordResetSteps`, `PasswordRule`, `icons.tsx`, `formatDate.ts`.
- New colours go in **both** blocks (light and dark) of `colors.css`.
- Shell commands over about 25 KB fail on Windows: write files with the Write tool, or split them.
- If new styles do not show, restart `npm run dev` (stop the process on port 5173 first).

- **Tenants:** Xignity Admin signs in at `/login`. Each client workspace is a tenant with its own number: Workspace Admin pages (Phase 2) sit under `/t/:tenantId/admin` (sample `/t/1001/admin`), user pages (Phase 3) under `/t/:tenantId`; all are inside `TenantRoute` and use `useTenant`. Later the backend gives each one its own database.
- **Client users sign in with email, not a User ID** (the user's decision; the designs and requirements still say User ID).
- Build the front end inside `frontend/`. "src" in the build plan means `frontend/src`.
- **Front end** (`frontend/`) still uses sample data until the user asks to connect it. Production-quality code.
- **Backend** (`backend/`, started 2026-12-11): Node + Fastify + PostgreSQL, one admin database plus one database per client. Read `backend/README.md` first. Change tables only with a new numbered file in `backend/migrations/`, never by editing one that has run. Never write a database password in code or docs; it lives in `backend/.env`.
- **All colours come from `frontend/src/theme/colors.css`.** The palette is not final: the user must be able to change every page's colours from that one file. `npm run lint` fails if a colour is written anywhere else.

## Commands (run inside `frontend/`)

- `npm install`: first time only
- `npm run dev`: open the app at http://localhost:5173
- `npm run lint`: code and colour checks
- `npm run build`: type check and production build
