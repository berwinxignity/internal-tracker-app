# Progress record

Newest module at the top. Module order and rules: `BUILD_PLAN.md`.

## Launch work, 29 Dec (the user asked: "fix everything and make it ready to launch")

Now saved by the backend: invitations and removing members; leave, reminders and workspace notifications; forgot password (`/reset/:token`); replace authenticator, recovery codes and sessions; admin profile, platform settings and admin notifications. Built: User board, card (comments only), search and Profile & Settings with own leave. Live setup: the server serves the built app, `npm run db:backup`, `docs/DEPLOY.md`. Run `npm run db:migrate` on any other computer.

Decisions for the user to check (not in the designs): the fake "Inbox preview" box on forgot password is gone; new words for an expired reset link ("This link no longer works") and "Signed in <date>" under admin sessions; Users see the four email choices of their design only (reminder and leave emails cannot be turned off).

Full check, 29 Dec (asked for by the user): every page at 320, 390, 768 and 1280 px, and the main actions of all three roles pressed on screen on a temporary copy, plus sign-in on the live setup and a backup restore. Fixed: a User’s leave popup stayed open after saving; reset emails are now limited to 3 per address in 15 minutes.

Still open: terms and privacy text (placeholder), hosting, audit retention does nothing, the old `useRecordEvent` recording in the front end is unused.

## Where we are now (update after every module)

- **2026-12-11, backend started (not yet approved):** `backend/` (Fastify + PostgreSQL, one admin database plus one per client; read `backend/README.md`). One sign-in for everyone at `/login`: the API decides Platform Admin, Tenant Admin or Tenant User from the email. Connected so far: **sign-in** (password, then authenticator or recovery code) and the **Platform Admin dashboard** (real numbers). Everything else still uses sample data and is connected module by module, deleting its sample data as it goes. Decisions: the tenant number leaves the address after sign-in (not done yet; the `/t/1001/...` screens still use it and a temporary bridge, `adoptSignedInUser` in `data/workspaceAuth.ts`); the code is asked at **every** sign-in (the design asked only on a new device). Not recorded by the schema, so shown as 0 or empty: failed invitations, and "Inactive 7+ days". **Sample data cleared (2026-12-11):** every file in `frontend/src/data/` is now empty (boards, cards, people, invitations, audit log, admin users, notifications, leave, Granola notes, board About, profile sample values). The code that makes the pages work is kept. The workspace list comes from the backend (`GET /api/admin/workspaces`); a client person who signs in gets their own workspace and "me" added by `adoptSignedInUser`. Pages that save (create board, add card, invite, create workspace...) still only change memory and are lost on refresh until each module is connected. Sample values left on purpose: the design samples on the old authenticator setup page and the onboarding page (no longer reachable by signing in), and the platform name/time zone defaults. **Create Workspace is real (2026-12-11):** it saves the client, creates its database, and emails the first admin a link to `/invite/<token>` (SMTP, see `backend/README.md`). The link opens the onboarding screens (details, password, QR code and authenticator code) and signs the new admin in. Added columns on admin `tenants`: workspace_name, domain, phone, contact_name, contact_email (migration 0003). Still sample/local only: resend, revoke, edit, deactivate and reactivate on the workspace page. **Boards and cards are real (2026-12-11):** people, boards (create, rename, archive, delete, star, background, reminder days, who has access), stages (add, reorder, delete) and cards (add, edit, move, move to another board) save through the backend and load after sign-in (`data/workspaceData.ts`). Screens unchanged. Still browser-only: Board About, leave, reminders, notifications, Activity Log, people/invitations. The front end keeps its stores as a cache and saves in the background; if a save fails, the real data is loaded again. **Card details are real (2026-12-11):** description, steps, comments (replies, edit, delete, likes, reactions, picture with pinned notes) and the activity list save through the backend and load after sign-in. **Flaws fixed (2026-12-14):** workspace edit, resend, revoke, deactivate and reactivate now save; signing out or an expired session goes to `/login` with a full reload (nothing stays in memory); client pages opened while signed out go to `/login`; saves are sent one at a time in order and a failed one shows a message (`src/notice.ts`); a card can only be assigned to people with access to its board; server errors no longer expose internal messages. Still open: forgot password (both pages only pretend), a new comment's text is lost if its save fails, and other people's changes appear only after a refresh. Old sample admin account `alex.morgan@tracker-admin.io` no longer signs in; create real ones with `npm run admin:create` in `backend/`.

- **Done and approved:** all of Phase 1 (1.1 to 1.8) and Phase 2 (2.1 to 2.12). The user said many things in it still need work, and will say which later.
- **Built, not yet approved:** 3.1 User sign-in and My Boards, the Integrations page (Granola) and Move a card to another board (see below).
- **Top search box:** does nothing yet. The user chose to leave it for later (do not build or remove it until asked). Idea: show matching clients and events under the box.
- **To revisit:** the phone heading with the Create Workspace button (dashboard and workspace list). The user moved on but is not satisfied with it.
- **Next:** wait for the review of 3.1. Then 3.2 User board (requirements 4.5). Reuse `BoardPage`; it and the parts in it link to admin addresses (`paths.workspaceBoard`, `paths.workspaceCard`, `paths.boardAbout`), which must become user addresses for Users. `UserLayout` already gives the same context as `WorkspaceLayout`. `BoardAbout` and `BoardBulk` are only wrappers around `Board.dc.html`.
- **How the user approves:** "go ahead", "proceed" or "next" means the last module is approved and the next one starts. They send screenshots of what to change.
- **Asked the user, no answer yet (2.4 to 2.7):** a "…" menu on members (Change role, Reset authenticator, Deactivate, Reactivate); delete-card button; rename stage, and filters by person and label; card fields above the comments on phones. Do not build these until they say yes.
- **Asked the user, no answer yet:** should the contact number be required? It is optional for now.
- **Sign-in for testing:** see `frontend/README.md`.

## Full regression 28 Dec 20:50: N34 to N36

- **N35, fixed:** a stage name such as "In Progress" broke mid-word in narrow columns. The count and hours now move to a second line instead.
- **N34, not reproduced:** renaming a card is listed under Activity (Enter, clicking away, and after a reload).
- **N36, not changed:** the design shows the page buttons for an empty search too.

## Platform Admin Audit Log and Admin Users connected, 28 Dec

- **Audit Log** (`/admin/audit-log`): admin actions and every client's activity, newest first (up to 5,000). CSV export is recorded. Tamper check built (requirements 2.4): records are chained by hash, cannot be changed or deleted, and are checked when the server starts and daily at 02:00 UTC. The line under the title shows the last real check.
- **Admin Users** (`/admin/users`): list, invite (72-hour link), resend, revoke, deactivate, reactivate, reset MFA. After a reset the admin sets up the authenticator at the next sign-in and gets new recovery codes.
- **Decision (user):** the invitation link reuses the onboarding screens without the workspace name; the recovery codes screen follows.
- New wording, not from a design: the failed-check line and pill, "This email is already used by someone on the platform."
- Database: admin `0004`, client `0013`. Run `npm run db:migrate` on any other server.
- Still open: hash check raises no Security Alert (admin notifications are not connected), no audit archiving/retention, admin Profile (name, authenticator, recovery codes, sessions) and forgot password are still stand-ins. The front end still has the old in-browser audit recording (`useRecordEvent`), which nothing reads now; remove it in a cleanup.

Not tried in a browser.

## Phone and tablet check, 28 Dec (asked for by the user)

Checked in headless Chrome at 320, 390 and 768 px, on a temporary database that was deleted afterwards: the workspace admin pages, main Platform Admin pages, sign-in, the side drawer and the main popups. No page scrolls sideways. The audit note that there are no width rules was wrong: the styles have them.

Fixed: the board "…" menu ran off the left edge on phones; the assignees and move arrow stuck out of cards in narrow columns (768 px); the move arrow's spoken name now includes the next stage.

Checked, no change: dragging a card inside one column works with a real mouse drag (N32). The page buttons under Your Boards show for one page, as in the design.

Not covered: a real phone, the card file and picture popups, invitation pages. A User's board and settings pages are not built yet.

## Action-by-action test 28 Dec 18:20: fixes

- Saved now: notification choices, name and picture (new `/api/workspace/profile`, migration `0012`). No notification emails are sent for these choices yet.
- A stage keeps its colour when moved (same migration). New stages take the least used colour.
- Messages added where nothing happened: Suggest tickets with no AI set up, Create card and Move card with no board, Add stage with no name.
- The High priority board filter leaves out Done cards, like the Dashboard.
- More boards search is focused when it opens; the move button's tooltip names the next stage; editing a step's text is in the card's Activity; the avatar stays while the name is empty; the Dashboard tiles update the address.
- **Not in the design, to confirm:** "Archive board" asks first; board description on the Your Boards card; "My open cards" list on the Dashboard; the new message wording.
- Dragging within one column: the code and an API test reorder correctly; not tried with a mouse in a browser.
- Not changed: the tour popups; Settings opening scrolled (not reproduced by reading the code); the loading screen on reload (needs a design); phone layout (user tests it); `unsafe-inline` is only on the dev server.
- Every database needs `npm run db:migrate` for `0012` (run on the two local client databases).

## Audit retest 28 Dec 18:15: fixes (user: "fix every issue")

- **D5 (changes the 18 Dec decision below):** the workspace Activity Log now also records comments, replies, comment edits and deletes, steps (added, completed, reopened, renamed, deleted), description changes, timer started, and hours added or removed by hand. It never holds the text. Likes and reactions are left out.
- **S9:** every change must carry the header `x-tracker-request` (`csrf.ts`, sent by `src/api.ts`), else 403. The Granola webhook is exempt (signed).
- **S8:** one network address may call the sign-in, password and invitation routes 100 times in 15 minutes (`auth/rateLimit.ts`), on top of the lock per account. Behind a web server set `TRUST_PROXY=true`.
- **N19:** a "Signed in" record now says "Password and authenticator code" or "Password and recovery code".
- **A4:** card titles on the board and the breadcrumb links are at least 24 px tall.
- **D4 / N13:** a new step no longer pushes the comment box away from the pointer (`CardSteps.tsx`).
- **S5 / N5:** the Granola notes heading warns who can read the notes and that they go to the AI service. New wording, not in the design.
- **Also:** client databases are now named after the admin database (same names as before by default), so tests cannot touch real clients.
- **Already fine:** S1, S4, S6, S7, S10 (the built app allows no inline script), N1 to N18, N20, P1, F4. The "Inactive 7+ days" tile and panel are both in the requirements.
- **Tests:** `npm test` in both folders (time zones were already covered); `npm run test:api` in `backend/` runs the server against temporary databases. Not tried in a browser.
- **Still open:** phone-width layout not tested; forgot password only pretends; choosing which Granola notes are read; CSV export, email delivery and light theme have no automated test.

## Audit retests 18 Dec 19:15 and 20:15: fixes

- **S1:** the token the tester sees (`support-tracker-token`) is a leftover of an older project that ran on localhost:5173. The app now removes that one key when it starts (`src/legacyStorage.ts`). It can be deleted later.
- **S4b:** `npm run dev` now sends a Content-Security-Policy too (`devSecurityHeaders` in `securityHeaders.ts`): the same rules as the built app, loosened only for the live-reload script and web socket. Needs a restart of `npm run dev`. The production web server must send the strict policy (`pageSecurityHeaders`).
- **N18:** the loading screen (the start page and the app's own) shows a quiet spinner and follows the device's light or dark setting.
- **N19:** no change needed. `user.signed_in` is written only after the password and the authenticator code are accepted (`routes/auth.ts`, verify-code); the three records are real sign-ins from this computer.
- **N20:** `emptyCode` moved to its own file (done earlier).
- **Not changed:** D5 (decided: comments are on the card's Activity tab, not in the workspace log), A4 and D7 (the report names no new element).

## Two more transitions (picked by the user, 18 Dec 2026)

- **Search that opens:** from tablet width up, the search in the top bar (workspace pages, User pages and Platform Admin) is a round button. It grows into the box when pressed, tabbed to or opened with the / key, stays open while something is typed, and shrinks back when left empty. On phones it stays a full-width box. Styles: `components/searchStyles.ts`.
- **Button that confirms:** `Button` has a new `status` (`idle`, `busy`, `done`). The label gives way to a spinner and then a tick, and the button keeps its width. Hook: `hooks/useConfirmStatus.ts`. Used on: Save in workspace Settings (profile and time zone), Platform Admin profile and settings, the webhook secret Save in Integrations, and the board form (spinner only, the popup then closes). Buttons without `status` are unchanged; more can be switched over the same way.
- **Reduce motion:** both stay still with the device setting "reduce motion".
- **Not tried in a browser** (needs a sign-in). Checked: lint, build, tests, and that the styles are in the built CSS.

## Four transitions (picked by the user from the pastel style page, 18 Dec 2026)

Page: https://claude.ai/artifact/VLGWDgV23xKRZLV4ARHyvL (the user chose 4 of the 8 transitions).

- **Sliding menu bubble:** the highlight of the open page in the side menus (Workspace Admin, User, Platform Admin) slides from item to item (`hooks/useActiveSlide.ts`, `components/SlideMarker.tsx`). The look of the highlight is the same as before.
- **Sliding tabs:** the same slide for the People tabs, the Boards filter (All, Starred, Archived) and the card popup tabs. In the card popup the content of the new tab also comes in from the side it is on.
- **Tile opens into its page:** a board tile on the Boards page grows into the board page (the browser View Transitions: both have the name `board-<id>`). Works in Chrome, Edge and Safari; other browsers just open the page as before.
- **Numbers count up:** the numbers on both dashboards and the board analytics count up when they appear or change (`hooks/useCountUp.ts`, `components/CountUp.tsx`). Thousands now have a comma.
- **Reduce motion:** with the device setting "reduce motion" none of them animate.
- **Not tried in a browser** (needs a sign-in). Checked: lint, build, tests, and that the new styles are in the built CSS.
- **Not done:** users' own board page (module 3.2 is not built yet), so the tile transition is for Workspace Admins only for now.

## Dark theme and colours (asked by the user, 18 Dec 2026)

- **Dark theme, in `theme/colors.css` only:** clearer layers (side menu darker than the page, top bar and cards lifted, stronger lines), brighter secondary text, richer board columns. "In Progress" is now golden and "Waiting" red-orange, so they no longer look alike.
- **Links:** a new colour `--color-link` (and `--color-link-hover`). The button blue was too dark to read as text on dark pages (3.4 to 1; on hover 2.7 to 1). Links are now a lighter blue in the dark theme (7 to 1). In the light theme they are the same blue as before. All `text-primary` in the pages became `text-link`.
- **Light theme:** secondary text is slightly darker (`--color-muted`), because it was under 4.5 to 1 on tinted columns.
- **Checked with numbers (every text pair 4.5 to 1 or better) and a swatch page drawn from the real colour file. Not looked at in the real app: please look at both themes (Settings, Theme).**
- **Not changed:** the buttons, the light theme colours and the logo blue.

## D5: what is written to the logs (decided by the user, 18 Dec 2026)

- **Card's Activity tab:** a comment now adds "commented" or "replied to a comment" (who and when, not the text; the comment is on the same card). Steps were already there.
- **Workspace Activity Log:** new events **Timer stopped** (card and time added; also when starting a timer on another card stops the first), **File added to a card** and **File removed from a card** (file name). Comments, steps and hours typed by hand are left out on purpose: they would bury sign-ins and settings changes.
- **Files:** `audit.ts`, `routes/cardTime.ts`, `routes/cardFiles.ts`, `hooks/useCard.ts`.

## Retest 18 Dec 20:00 (asked by the user)

- **P1 (people list):** database connections are kept for 5 minutes when idle (was 10 seconds), so the first request after a pause no longer waits about 250 ms for a new one.
- **A4 / D7:** "+ Add a file", "Add a description" and "Show all" in meeting details are at least 24 px tall with a mouse.
- **Not changed:** card title links on the board (a one-line title is about 20 px tall; nothing else is within 24 px of it); D5 (waiting for the user); S1 (not from this app); S4b (development server only); N18; F4. The note about capital letters is not a bug: Caps Lock works, only Shift+letter is skipped on purpose (Shift+Z is full screen).

## Welcome guide on first sign-in (asked by the user, 18 Dec 2026)

- **"About" replaced by the guide (user, 18 Dec):** the **About** button in a board's top bar and **About this board** in its "…" menu are now **How to use** (the user asked for a more meaningful word than "Guide"); both open the welcome steps popup. The old About panel (purpose, rules, links, contact; kept in memory only, never saved) and its page, address, hook and words were removed. They are still in git history.

The user chose "welcome steps popup" from three styles (popup, tour on the real screen, checklist).

- **What it does:** the first time a person signs in to a client workspace, a popup with a few short steps opens (Next, Back, Skip; Esc counts as skipping). Workspace Admins see 5 steps (boards, cards, moving cards, inviting people, shortcuts); Users see 4. It can be opened again from the keyboard shortcuts list (press ?).
- **Remembered per person** in the database (`users.welcome_seen_at`, client migration `0011`), so it is not shown again on another device. Everyone who already has an account sees it once on their next sign-in.
- **Not included:** Platform Admins (no guide yet).
- **Files:** `routes/welcome.ts`, `components/WelcomeGuide.tsx`, `hooks/useWelcome.ts`, `text/welcome.ts`.
- **Page:** sign in as a Workspace Admin or User; the popup opens on the first page.

## Site audit, 18 Dec 19:50 (asked by the user)

- **A5:** "Add a card" (and the Granola key popup) put the cursor in the first field when they open. A popup must be open before it can take the cursor, so `Dialog` now focuses the field marked `data-autofocus` after opening.
- **N16:** short messages (also failed-save notices) are now shown in the top layer, so they appear above an open card.
- **N15:** the Activity Log search also looks at the target and the change (card key and title).
- **N14:** `/cards/k-3` opens K-3.
- **N17:** Previous and Next are shown only when there is more than one page.
- **Not changed:** D5 (events for comments, steps, time, files, timer: waiting for the user), N18 (the plain "Loading…" is mostly the development server), A4, D7.

## Site audit, 17 Dec 23:15 (asked by the user)

Report: https://claude.ai/artifact/TmeD2V3CGy9Hiqd1J8LYXt.

- **A1:** closing a card puts the focus back on that card.
- **A2:** the card link's name starts with the card number.
- **A3:** "Skip to main content" link (shown only on keyboard focus) in all three layouts; side menu labels are no longer headings.
- **P1:** the AI check is made once at start and then refreshed in the background, so the meeting suggestions no longer wait for it.
- **N10:** while the AI is not set up the switch shows off and cannot be pressed; the reason is said once. The saved choice is kept.
- **N12, "0 notes":** the board and the note count appear only once the data has arrived.
- **No change:** A4 (the report does not name the 4 buttons), people list speed (query 10 ms; not reproduced), S7 (admins only), S8 (5 wrong tries lock for 15 minutes; no limit per computer yet, counts reset on restart), S1 (not from this app), S4b (development server only).

## Cursor on the code screens (review comment, 17 Dec 2026)

"Confirm it's you" (and its recovery code) and the forgot password code step now start with the cursor in the box. The authenticator set-up screens are left as they are: the QR code has to be scanned first.

## Time tracking and hours on the board (asked by the user, 17 Dec 2026)

Picks 9 and 50 from the second feature demo (https://claude.ai/artifact/2rFH58bvEXGCxGK1TNjcu8).

- **Card popup:** **Start timer / Stop timer** under Spent hours. One timer per person: starting another stops the first and adds its time. Under a minute adds nothing; more than 24 hours counts as 24.
- **Board:** each card shows its total time, and each column the total of the cards shown.
- **Backend:** table `card_timer`, client migration `0010` (applied).
- **Page:** /t/<workspace number>/admin/boards/<board>, then open a card.
- **Waiting for the user's review.** Still to build from these picks, one group at a time: 54 comment to card and 56 note for the reviewer; 70 where I stopped and 71 I need help; 37 private notes and 63 saved replies; 17 email to card (needs a mail service that passes incoming emails to the app).

## Drop a file to make a card (asked by the user, 17 Dec 2026)

- **Board:** drop a file on a column (or "Add a card from a file" in the column menu, for phones): one card per file, named after it, with the file on it. Up to 10 at once, 10 MB each.
- **Card popup:** "Files" lists them to download, add (press or drop) and remove (own files; a Workspace Admin any). Noted under Activity.
- **Backend:** `routes/cardFiles.ts`, table `card_attachments` (already there, no migration). Files are only ever downloaded, never shown in the page. Up to 20 a card.
- **Checked:** tests, lint and both builds. Not tried in a browser.
- **Found while building, not fixed (ask the user):** a file added with the paperclip inside a description or comment is kept only as a browser address, so it is lost on refresh.

## Spent hours on cards (asked by the user, 17 Dec 2026)

Time tracking is outside the first scope of the requirements; the user asked for it anyway. Entered by hand (a timer was added later, see above).

- **Card popup:** "Spent hours" under Steps: total, who added how much and when, and a row to add hours (1.5 or 1:30) with a note. People remove their own entries; a Workspace Admin any. Noted under Activity.
- **Page:** /t/<workspace number>/admin/boards/<board>/cards/<card>.
- **Backend:** `routes/cardTime.ts`, table `card_time` in client migration `0009`. Applied on 17 Dec, with 0008.
- **Not built:** totals in analytics or per client.
- **Checked:** tests, lint and both builds. Not tried in a browser.

## Site audit retest, 17 Dec (asked by the user, 17 Dec 2026)

Report: https://claude.ai/artifact/TmeD2V3CGy9Hiqd1J8LYXt.

- **N10 fixed:** the backend checks whether the AI can be called (`isAiReady` in `extract.ts`, a free request). If not, automatic reading cannot be switched on, nothing new is collected, and the page shows a plain message. Developers: set `ANTHROPIC_API_KEY` in `backend/.env` (or `ant auth login`) and restart the backend.
- **N11:** placeholder rows while the notes are first read. The list was already kept between visits to the page, and each note's details are kept by the backend.
- **S1, S4b:** no change. `support-tracker-token` is not from this app. The development server sends no Content-Security-Policy; the built pages do, and the production web server must too.
- **F4:** nothing to fix; to see it, choose another time zone in Settings.
- **Waiting for the user:** D5 (comments under Activity), D8 ("Inactive 7+ days" tile or panel), N5 (meeting notes visible to every admin).

## Similar card warning (asked by the user, 17 Dec 2026)

The first of 8 features the user picked from the feature demo (https://claude.ai/artifact/UoSha8s9Darp5fCormiBMe).

- **Built:** while a title is typed in **Add a card** and in **add several cards**, up to 3 cards of the chosen board that may be the same work are listed under it (id, title, stage). Adding is still allowed. Front end only (similarCards.ts, components/SimilarCards.tsx).
- **Page:** /t/<workspace number>/admin/dashboard, Add a card (or C).
- **Checked:** npm test (15 pass), lint and build. Not tried in a browser. Waiting for the user's review.
- **Still to build, one at a time:** leave handover, how-to library, simple rules, morning email, client view, waiting on (blocked cards), weekly update.

## Meeting-to-ticket, phase 1 (asked by the user, 14 Dec 2026)

Analysis: https://claude.ai/artifact/VZnEBiTtsJUdwM6goPYAzp.

- **Integrations page:** "Ticket suggestions" box. A switch reads meetings created from then on (checked every 2 minutes); "Suggest tickets" on a note reads one now. Each suggestion can be edited, then approved (new card, or a comment on an existing card) or rejected. Nothing is created without approval.
- **Backend:** `meetingWorker.ts`, `extract.ts` (Claude Opus 5.5, structured output, server-side fallback), `checks.ts`, `routes/meetingTickets.ts`; tables in migration client `0007`. Webhook receiver at `/api/webhooks/granola/<workspace number>` (signature checked).
- **Needs:** `ANTHROPIC_API_KEY` in `backend/.env`. Meetings are sent to Claude only after that.
- **Not tested** with Claude (no key) or with a real webhook (needs a public address).
- **Not built yet (phases 2, 3):** folder-to-board and client mapping, automatic creation, decisions kept across meetings, dependencies.

## Granola connected for real (asked by the user, 14 Dec 2026)

- Settles the Integrations page: the key is checked with Granola and stored encrypted (migration client `0006`, `backend/src/granola.ts`, `routes/granola.ts`). The page lists the 20 newest notes, has Refresh, and remembers which note became which card.
- Granola shares only notes with a generated summary. Keys: Granola desktop app, Connect → Personal API keys (https://docs.granola.ai/introduction).
- A key entered before today was never saved: connect again. **Not tested against Granola** (no key in development).
- **Review comment:** show the notes the way Granola does. The panel now starts with them (headings and points); transcript and talk time open with a button.
- **When a meeting ended** (user requirement): shown on each note and in Meeting details, from the last transcript line. Granola has no field for it (`updated_at` changes with any edit; the calendar time is only the plan). Not known without a transcript.
- **Meeting details** (same day): a panel per note with attendees, planned and estimated actual length, organiser, note and calendar IDs, talk time per speaker and the transcript. Read live, never stored; Workspace Admins only. Real names only when Granola identified the speaker. Cards made from a note carry its note ID. `npm test` in `backend/`.
- Open: add notes to a board automatically; older notes than the newest 20.

## Security test S1 to S6 (asked by the user, 16 Dec 2026)

Report: https://claude.ai/artifact/TmeD2V3CGy9Hiqd1J8LYXt. Tests, lint and both builds pass.

- S1 nothing to change: `support-tracker-token` is not from this app (not in the code or git history). Sign-in uses an HttpOnly, SameSite=Lax cookie (Secure in production), 12 hours, ended on the server at sign-out.
- S2 a card title over 120 characters is refused (400). S3 an assignee who is unknown, from another workspace or without board access is refused (400); someone already on the card may stay.
- S4 security headers on the API (`backend/src/securityHeaders.ts`) and the built pages (`frontend/securityHeaders.ts`, sent by `npm run preview`). The theme script moved to `public/theme-start.js`. **The production web server must send the same page headers** (there is none yet).
- S5 the automatic-reading hint now warns about secrets (new wording). Choosing notes for automatic reading is not built: by hand, use "Suggest tickets".
- S6 the build has no source maps and no `/src`. Comment pictures are now checked by their content too.
- Checked on throwaway databases: signed out, a User, a second workspace, uploads. Built app loaded in headless Edge (signed out only): nothing blocked.

## Site audit, deep test D1 to D8 (asked by the user, 16 Dec 2026)

Report: https://claude.ai/artifact/TmeD2V3CGy9Hiqd1J8LYXt. Tests, lint and both builds pass; not tried in the browser.

- D1 due date is saved once, on leaving the box or Enter (Escape cancels), and only from the year 2000 on (screens and backend).
- D2 board shows "No cards match" with Clear. D3 an unknown card shows "Card not found" (new wording and popup, not in the design).
- D4 a half-written comment (text, picture, reply) is kept per card until posted or the page reloads. The box still moves down when a step is added.
- D6 card titles: at most 120 characters (screens and backend), 3 lines on the board. D7 larger tap areas on narrow screens in the card popup.
- D5 not changed: requirements and design list only moves, assignment, priority and due date under Activity. **Asked the user** whether to add comments.
- D8 not changed: **asked the user** which of the "Inactive 7+ days" tile and panel to remove (the design has both).
- **Not tested** (from the report): archive and delete, removing assignees, a second user, the non-admin role, move to another board, attachments, mentions, email.

## Change password connected (asked by the user, 16 Dec 2026)

- Platform Admin profile and Workspace Admin settings now change the real password (`POST /api/auth/password`; current password and authenticator code). Before, the popup only pretended.
- As requirements 6.1 say, the change ends all of the person's sessions: "Done" goes to `/login`. "Last changed" / "Set" shows the real date.
- Tested end to end on throwaway databases (both account types); not tried in the browser.
- **Still open:** the breached-password check is only a list of 4 common passwords; a locked account is not told by email; forgot password, replace device and recovery codes are still pretend.

## Site audit, full control check (asked by the user, 16 Dec 2026)

Report: https://claude.ai/artifact/TmeD2V3CGy9Hiqd1J8LYXt. Tests, lint and both builds pass; not tried in the browser.

- N6 "Add stage" opens over the last column, so the board no longer scrolls sideways.
- N7 a collapsed column says "Collapsed", and a click anywhere on it opens it. It still stays collapsed after a reload (on purpose).
- N8 Change password: show/hide button on the three boxes, and the 12-character rule ticks while typing. Not in the design.
- N9 Granola note previews: the first 3 lines, headings and points apart.
- F4 the Notifications page chose "Yesterday" by the device's zone. It and the Activity Log now use the chosen zone. `npm test` covers the dates of the Dashboard, Activity Log, Notifications and Analytics weeks (the date functions, not the screens).
- N4 migration client `0008` adds "Board created" for boards made before the log recorded them. Applied on 17 Dec.
- N5 not changed, **asked the user:** is it right that every Workspace Admin reads the full meeting notes? N2, N3 already fixed; F9 unchanged (the design has both).
- **Not done:** automated tests of the areas the report lists as not tested.

## Site audit retest (14 Dec 2026)

- F4: card created and finished days, and "joined", were UTC days; now worked out in the chosen zone. `npm test` checks the date helpers with a zone unlike the device's (the screens themselves are not covered).
- N1 column titles wrap instead of being cut. N2 not-found pages use the saved theme. N3 the sign-in context is in its own file, so editing code no longer breaks it in development.
- F9 nothing changed: the design has both the "Inactive 7+ days" tile and the panel.
- N4 nothing changed: boards created before the log existed are not in it. **Open:** ask the user whether to add them.

## Site audit fixes, F1 to F18 (asked by the user, 14 Dec 2026)

Report: https://claude.ai/artifact/TmeD2V3CGy9Hiqd1J8LYXt. Lint and both builds pass; not tested in the browser.

- F1 refresh on a board stays there (waits for the boards); unknown board shows "Board not found".
- F2 top-bar search finds boards and cards (Workspace Admin pages only; the Users search still does nothing).
- F3 the Activity Log is read from the database (`backend/src/audit.ts`, `GET /api/workspace/activity`). Board, stage and card changes are recorded from now on. Invites, leave, integrations and settings are still browser-only, so they are not in it.
- F4 dates use the chosen time zone (personal, else workspace, else platform: Singapore). The choice is saved in the database (migration client `0005`, `GET/PATCH /api/workspace/time-zone`), so it stays on every device. The platform default is still browser-only.
- F5 invite popup returns to its tab. F6, F7 board fits the window, columns shrink. F8 analytics empty state.
- F9 six people tiles in one grid (the Inactive panel was kept). F10 Add a card and Create Board share one row, Create Board is secondary.
- F11 to F13 empty log inside the table, better empty notifications, larger toggles. F14, F15 not-found pages.
- F16 side menu says "Internal Tracker workspace". F17 tab titles. F18 loading text and dark start.
- **Not done:** the automated tests of the areas the report lists as not tested.

## Colourful board columns (asked by the user, 14 Dec 2026)

- To look unique: each column has its own colour and its cards pick it up (tint and a stripe). Open stages take blue, amber, purple, pink, cyan, orange in turn; Done is green. Light and dark themes. Colours: `--color-column-*` in `theme/colors.css`. Differs from the design.
- Four whole-app colour sets (teal, plum, sunset, sand) were tried and turned down; removed.

## Shortcut keys (asked by the user, 14 Dec 2026)

- Going to a page is one key now, not G and then a key (this differs from the design): **D** Dashboard, **B** Boards, **N** Notifications, **P** People, **S** Profile & Settings. Platform Admin: **D**, **W** Workspaces, **A** Audit Log, **S**. Users: **B**, **S**.
- As before, keys do nothing while typing or while a popup is open. **?** lists them.

## One sign-in page (asked by the user, 14 Dec 2026)

- Everyone signs in at http://localhost:5173/login. The sample sign-in pages of Workspace Admins and Users (`/t/1001/admin`, `/t/1001`) were removed; those addresses now send the person on. This differs from the Phase 2 and 3 designs.
- The wording of the sign-in and reset pages no longer says "Platform Admin". New wording, not from a design: waiting for the user's OK.
- **Open:** "Forgot password" still only pretends.

## Add a card popup on the dashboard (asked by the user, 14 Dec 2026, Phase 2)

- **Page:** http://localhost:5173/t/1001/admin/dashboard (button **Add a card**, or press C).
- Built from the user's reference screenshot, not from the design: board, title (required), "More options" (stage, assignee, priority, due date), Details with formatting, "Add the card". "Stage" is used where the reference says "column".
- Defaults: first board, first stage, assigned to yourself, Medium priority.
- **Review comment:** the button belongs in the top-left corner. It is there on the dashboard and on each board (not on archived boards); C opens it. **Review comment:** no adding inside the columns. **Add card** and **Add several** were removed from every column (this differs from the design); **Add several** is now next to the corner button.
- Pasting or dropping a picture now works in every formatted text box.
- **Open:** pictures and files in Details or descriptions are not stored by the backend yet, so they are lost on refresh.
- **Integrations reported blank:** the sample Granola notes were cleared on 11 Dec and Granola is not really connected, so the notes box was empty. It now says "No meeting notes yet". Waiting for the user to confirm this is what they saw.

## Move a card to another board (asked by the user, 11 Dec 2026, Phase 2)

- **Where:** open any card as Workspace Admin, e.g. http://localhost:5173/t/1001/admin/boards/q4-route-planning/cards/HF-146. The right column starts with **Board** and a **Move to another board** link.
- The popup asks for the board (active boards only) and the stage (first stage by default). Assignees with no access to the new board are taken off the card; the popup warns about it first. Comments, steps and activity move with the card; the card keeps its number.
- After the move the card opens on its new board, with a short message. The card's Activity and the Activity Log record it.
- Old links to the card (notifications, leave, Granola) open it on its new board.
- Not on archived boards (they are read-only). Not in the design: built from the user's description.

**Why only Workspace Admins can move a card to another board (the user's decision)**
- **They see every board.** A User sees only the boards they were added to, so they cannot pick the right board, and could move a card to a board nobody on their team can see.
- **It changes who can see the card.** Everyone on the old board loses the card, and assignees with no access to the new board are taken off it. That is a decision about access, and access to boards is managed by Workspace Admins (People and Board Access pages).
- **It changes another team's work.** The card lands in someone else's board and counts in that board's analytics and reminders. The admin is responsible for how work is split between boards.
- **It is recorded.** Each move is in the card's Activity and in the Activity Log with who did it, from which board and to which board, so the admin can trace it later.
- Users can still move cards between the stages of their own board. When Users' board pages are built (3.2), they will not get the Move to another board link.

## Integrations page (asked by the user, 11 Dec 2026)

- **Page:** http://localhost:5173/t/1001/admin/integrations
- **What it is (general):** a page where a Workspace Admin connects other apps to their own workspace, so work from those apps can come into the boards. Each workspace has its own connections. Only Workspace Admins see it, because connecting an app gives it access to the workspace's data. The user will explain the details later; what is built now is a first version.
- **Change (same day):** only Granola (AI meeting notes) is listed; Gmail and Outlook are gone. Connect asks for the API key (sample: any key of 12 or more characters). When connected, the page lists the meeting notes (3 samples); for each note the admin chooses a board and Create card adds it to the board's first stage, with the note as the description. Disconnect is on the Granola box. Connecting, disconnecting and each card are in the Activity Log.
- Understood "nodes" as Granola meeting notes. Not decided yet: sending notes to boards automatically, picking the stage, assignees.
- Moved Integrations out of Profile & Settings into its own item in the Workspace Admin left menu, below People. Each workspace has its own; Users and Platform Admins have none.
- Not in the design (the design has it inside Settings). Built from the user's description.

## 3.1 User sign-in and My Boards

- **Date:** 7 Dec 2026
- **Status:** built, waiting for review
- **Pages:** http://localhost:5173/t/1001 (sign-in), `/boards`, `/forgot-password`, `/invitation/1` and `/invitation/1/email`

**Built**
- Sign-in and forgot password of Users. Same code as for Workspace Admins.
- Invitation email (how it will look; the backend sends it) and the 3 onboarding steps of invited people. They become members and get their boards. The number in the address stands in for the secret link.
- My Boards, with the side menu and top bar of Users; "no boards yet"; "Page not found" for hidden pages, also for a User who opens an admin page.

**Decisions**
- Email instead of User ID, as everywhere, so "Forgot your User ID?" is not there.
- Users sign in at `/t/1001`, Workspace Admins at `/t/1001/admin`. Each page refuses the other's accounts. An admin who is signed in and opens a user page goes to the admin dashboard.
- The notes about the prototype under the sign-in card and the email are left out.
- The code step keeps "← email" to go back (the Phase 3 design has no way back).
- Priya Nair, the User in the design, is now a sample member with two boards and three cards, so she is also on the Phase 2 pages.
- "Cards assigned to you" counts open cards.
- The top search box does nothing yet, as in Phase 2.
- Until 3.4 there is no Sign out for Users: go to `/t/1001` to sign in as someone else.

**Review comments**
- None yet.

## 2.12 Board analytics

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/t/1001/admin/boards/q4-route-planning/analytics

**Built**
- Opened from the Analytics button or the board's "…" menu. Period switch, board health, five totals, two charts, card timeline, member performance.
- All numbers come from the sample cards, so moving a card to Done changes them. Cards now remember the day they were created and finished.

**Decisions**
- The sample board has only 9 cards, so the numbers are smaller than in the design.
- Below 1360 px the two tables are lists, not sideways-scrolling tables (design and requirements 3.11), as the user wants everywhere.
- The finished-per-week bars show their number on top (requirements: value labels), because touch screens have no hover.
- The period applies to cards created in it: totals, timeline and members. Open now, Overdue now, health and the charts do not change with it.
- Numbers are always current; the 15-minute refresh is for the backend.
- Sample dates of cards, the age of a comment on HF-128 and its reminder were adjusted so they agree with each other.

**Review comments**
- None yet.

## 2.11 Leave and reminders

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/t/1001/admin/people and `/boards/q4-route-planning`

**Built**
- People: Set leave / Edit leave under the status. Dates, reason, handing over open cards, End leave now.
- On leave: notice at the top of the person's boards (Dismiss), yellow dot on their picture, "Away until" in the assignee list and Board Access, and a question before they get a card.
- Reminder rule in the board's "…" menu. Send reminder box in every card (once a day).
- Four more notification choices: reminder, leave set, cards handed over, cards given back.
- All of it is in the Activity Log. The reason for leave never is.

**Decisions**
- The first day starts at today (the design shows a sample date).
- The notice says "Their open cards", not "His".
- The yellow marks only show while the leave lasts (requirements). Leave that starts later only shows as Edit leave.
- Without the backend: no emails, no automatic reminders, and cards are handed over or given back at once only when leave starts today or is ended by hand, not when a later day comes.
- Admins set their own leave in People too; the Phase 2 settings design has no Leave section (requirements 3.9 mention one).
- Not in the design: closing the leave popup asks before changes are lost; "Nobody else is assigned to this card" under a switched-off Send reminder.
- Archived boards have no leave notice, reminder rule or Send reminder.

**Review comments**
- None yet.

## 2.10 Image pins

- **Date:** 7 Dec 2026
- **Status:** built, approved
- **Page:** http://localhost:5173/t/1001/admin/boards/q4-route-planning/cards/HF-146 (Comments)

**Built**
- Attach image under the comment box: a large view opens, each click adds a numbered pin with a note (up to 20). Posted with the comment; the words are optional.
- In a comment: the note shows when hovering a pin; a click opens the picture with all notes and Reply.

**Decisions**
- The picture button in the toolbar still puts a picture inside the text, without pins. Only Attach image has pins.
- The sample picture is our own drawing (`frontend/public/samples`), because the design's picture is not in the files.
- Editing a comment does not change its picture or pins (requirements).

## 2.9 About and add several cards

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/t/1001/admin/boards/q4-route-planning and `/about`

**Built**
- About this board: panel on the right, opened from the About button or the board's "…" menu. Read and edit.
- Add several, beside Add card in every stage: up to 50 cards.
- New cards and changes to About are added to the Activity Log.

**Decisions**
- Both ask before unsaved typing is lost.
- Archived boards: About can be read but not edited.
- A board without About text shows one short line (the design has none).
- The panel does not open by itself the first time (only "Proposed" in the requirements).

**Review comments**
- Add several: first choose Common heading (one heading, rows ask only for a description) or Uncommon heading (rows ask for title and description). Changed: with a common heading, every card gets that heading as its title. This differs from the design and requirements 3.4.
- Cards on the board now show two lines of their description, so cards with the same title can be told apart.

## 2.8 Settings, notifications, activity log

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/t/1001/admin/settings, `/notifications` and `/people/activity`

**Built**
- Profile & Settings: photo, name, time zones, change password, replace authenticator, sign out other sessions, theme, notification choices, Sign out.
- Notifications: All, Unread, Read; mark one or all as read. The bell and menu counts are now real.
- Activity Log (tab of People): search, event type, dates, details popup, CSV. Shares `components/AuditLog.tsx` with the Platform Audit Log. Platform Admins are shown as "Platform Administrator".
- The log records invitations, board access, archived/deleted/restored boards, removed members and settings changes. The backend must record everything.

**Decisions**
- No User ID on the profile.
- Two sample notifications in the design name cards that are not on the sample boards or not assigned to Lena. Replaced with real sample cards, so the links work.
- No design for the Activity Log, so it copies the Platform one, without the workspace column.
- The notification choices are the nine in the design. Member added/removed (requirements 3.5) is not in it; leave and reminders come in 2.11.
- The chosen time zones are saved but dates still use the device's time zone until the backend exists.
- Read-only fields are grey, as in both designs.

## 2.7 People

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/t/1001/admin/people

**Built**
- All Members: list, Manage (board access of one member, in a panel), Remove (open cards can go to someone else).
- Invitations: list, invite, resend (at most 5 times in 24 hours), revoke.
- Board Access: choose a board, then who can see it. Asks before unsaved changes are lost.
- Losing access to a board also takes the person off its cards. Comments of a removed person say "Former member".
- The people numbers on the dashboard are now real.

**Decisions**
- No User ID anywhere (client users sign in with email).
- Leave ("Set leave" in the design) is left for 2.11; Activity Log for 2.8.
- Cards can only be handed to someone who can see all the boards they are on.

**Open questions**
- Requirements 3.6 also ask for Change role, Reset MFA, Deactivate and Reactivate, but the design has no buttons for them. Suggested a "…" menu on each member. Until then the remove popup does not mention Deactivate.

**Review comments**
- Add a search bar to Board Access. Added to the people of a board and to the list of boards.

## 2.6 Board menu

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/t/1001/admin/boards/q4-route-planning

**Built**
- Full-screen board: button at the top right, Shift + Z, Esc to leave. Each stage scrolls on its own. Not saved.
- Keyboard shortcuts (`hooks/useShortcuts.ts`) and their list (press ? or the keyboard button), also in Platform Admin.
- "…" menu: added About this board and Board analytics. Their pages come in 2.9 and the analytics module. The rest of the menu and the backgrounds were built with 2.3.

**Decisions**
- C opens the box for a new card in the first stage, instead of adding an unnamed card as the design does.
- Phones have no keyboard button (no keyboard there).
- Reminder rule in the menu is left for 2.11.

**Review comments**
- None yet.

## 2.5 Card details

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/t/1001/admin/boards/q4-route-planning/cards/HF-146

**Built**
- The card opens in a large popup over its board (full screen on phones): title, description, stage, assignees, priority, due date, labels, activity.
- Comments: newest first, reply with quote and jump, like, reactions, edit, delete, @mention.

**Decisions**
- The design only shows priority, due date and labels. Click them to change them.
- The description and comments use the Tiptap editor (free, MIT). Text is stored as JSON, not HTML, so it is safe to show.
- Left for later: image and pins (2.10), reminders and leave (2.11).
- The number of comments on board cards is now the real number, so it differs from the design.

**Open questions**
- Requirements 3.4 let Workspace Admins delete a card, but the design has no button for it.
- On phones the fields (stage, assignees and so on) are below all comments, as in the design. Suggested moving them above.

**Review comments**
- The user wants the card in a large popup in the middle, like Jira, not in the side panel of the design. Changed.
- Add a formatting toolbar (bold to redo, from a screenshot) to the description and comments. Added.
- Add image (PNG or JPG) and file buttons to the toolbar, up to 10 MB each, placed first, before bold. Added. The requirements had other files as an open question; the user wants them. Files last until the page is reloaded (no backend).
- Priority: show a High / Medium / Low switch instead of a pill that opens a list. Changed.
- Add a Steps checklist with a progress bar after the description. Added. The requirements leave sub-tasks out of the first version; the user wants this.
- Show a dark label with the shortcut key when the mouse is on a button, everywhere (`Tooltip`). Added.

## 2.4 Kanban board

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/t/1001/admin/boards/q4-route-planning

**Built**
- Stages: add, move left or right, collapse, delete (with moving its cards). Cards: drag and drop, move button, quick add, search, filters.
- The board's top bar with its "…" menu, and the board background.
- Archived boards open read-only with Restore. Board list: "…" menu with Edit, Manage access, Archive or Restore.

**Decisions**
- Move arrow on a card: a mouse click moves it to the next stage (as in the design). On touch, with the keyboard, or in the last stage, any stage can be chosen.
- Board and dashboard numbers are counted from the sample cards, whose due dates are days from today. So they differ from the design's numbers.
- Left for later modules: full screen and shortcuts (2.6), About and Add several (2.9), leave notice (2.11), analytics (2.12). Their buttons open the temporary page or are not shown yet.

**Open questions**
- Requirements 3.4 ask for renaming stages, and filters by assignee and label. The design does not show them.

**Review comments**
- 7 Dec 2026, phone: dark shadow at the edge, other stages hard to find, scroll bar, empty space. Fixed: no blur on phones, **stage tabs** above the cards (not in the design; the user agreed), hidden scroll bar, stages fill the height.

## 2.3 Boards

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/t/1001/admin/boards and http://localhost:5173/t/1001/admin/boards/new

**Built**
- Your Boards: search, All / Starred / Archived, sort, star, 12 per page.
- Create board popup: name, description, members.

**Decisions**
- Creating a board opens it (since 2.4).
- The number of members includes the Workspace Admins.
- The design shows 126 sample boards; ours has 6 active and 2 archived.

**Open question**
- Edit and Restore are not in the design of the board list. The user agreed to a "…" menu on each board; built with 2.4.

**Review comments**
- 7 Dec 2026: add a search for people in Create board. Done (name or email).

## 2.2 Workspace layout and dashboard

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/t/1001/admin/dashboard

**Built**
- Workspace side menu (☰ on tablet and phone) with starred and recent boards, More boards search, and each board's "…" menu: star, add people, background, archive, delete (type the name).
- Dashboard: card and people numbers, overdue and high priority cards, your boards, members inactive for 7+ days.

**Decisions**
- The design shows 6 boards on the dashboard but 126 in the menu. There are 6 sample boards everywhere.
- The design says 5 high priority cards but lists 3, so two were invented. Inactive members show their email, because there are no User IDs.
- The board background is saved but is only visible once the board page is built (2.4).
- Other workspaces than 1001 start empty.
- Pages not built yet show a temporary page with Sign out (it moves to Profile & Settings later).

**Review comments**
- 7 Dec 2026: admins and users of a workspace need separate addresses. **Workspace Admin (Phase 2): `/t/1001/admin/...`. Users (Phase 3): `/t/1001/...`**. Done for the admin; `/t/1001` is a temporary page until Phase 3. The workspace details page in Xignity Admin shows both links.

## 2.1 Sign-in and onboarding (client workspace)

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/t/1001/admin, http://localhost:5173/t/1001/admin/invitation and http://localhost:5173/t/1001/admin/forgot-password
- **Sample sign-in:** `pm@halcyonfreight.com` / `correcthorse`, code `730518`

**Built**
- Sign-in with email and password, then the authenticator code. Forgot password (5 steps, shared with Platform Admin).
- Invitation: 3 onboarding steps (workspace and details, password and terms, two-step verification).

**Decisions**
- Client users enter a code at every sign-in (requirements 3.1). The "new device only" rule is for Platform Admins.
- No design for an expired invitation: made in the same style. To see the expired one: `/t/1001/admin/invitation?link=expired`.
- Each workspace has its own invitation, accounts and sign-in session; these and newly created workspaces disappear on refresh. Only 1001 starts with a sample account.
- The terms text is still the design's placeholder; the business owner must supply it.
- After sign-in there is a temporary page until 2.2.

**Review comments**
- 7 Dec 2026, addresses and tenants (from the user). The addresses are built; the databases come with the backend:
  - Xignity Admin (Platform Admin) sign-in: `/login`.
  - Each workspace is a tenant with its own number and address, such as `/t/1001`, which is the sign-in page for that workspace's users.
  - The workspace details page shows the workspace's sign-in link (not in the design; the user agreed).
- 7 Dec 2026: the user wants client users to sign in with **email only, no User ID** (different from the design and requirements 3.1). Done: "Forgot your User ID?" and "Choose a User ID" are removed.
- Databases, later with the backend: one parent database for the Xignity Admin platform and a separate child database for each workspace, made when the workspace is created. No database work now.

## 1.8 Settings, profile, notifications

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/admin/settings, http://localhost:5173/admin/profile and http://localhost:5173/admin/notifications

**Built**
- Settings: light, dark and system theme; platform name and logo (shown in the menu and on the admin sign-in pages), time zone, audit retention.
- Profile: photo, name, time zone, change password, replace authenticator device, new recovery codes, active sessions, notification preferences link, sign out.
- Notifications: All, Unread, Read and Preferences; the bell number follows.

**Decisions**
- The profile design says "Only a Super Admin can change email addresses", but Super Admin was removed. It now says "Only another Platform Admin can change your email address" (requirements 2.6).
- There is no design for the three security popups, so they follow the other popups.
- The design lists 53 time zones; the requirements want every one, so the browser's full list is added.
- The theme is remembered in this browser and the sign-in pages stay light. Dark colours are our draft (`colors.css`). Other changes disappear on refresh.
- Time zone and audit retention are saved but change nothing until the backend exists.

**Review comments**
- None yet.

## 1.7 Admin users

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/admin/users

**Built**
- List of admins (cards on phones and tablets), invite popup, resend and revoke invitation, deactivate, reactivate, reset MFA.

**Decisions**
- Added, not in the design: a confirm popup before Deactivate, Reset MFA and Revoke, and a green message after each action.
- "Edit" on your own row opens the profile page (module 1.8). You cannot deactivate yourself, so one admin always stays active.
- Resetting your own MFA shows the QR setup at your next sign-in.
- Changes disappear on refresh.

**Review comments**
- None yet.

## 1.6 Audit log

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/admin/audit-log

**Built**
- Log table with search, workspace, event type and date filters, 50 rows per page, event details, Export CSV (exports the filtered records).
- Phones and tablets show a list instead of the table. Details open beside the table from 1400 px wide, and in a popup on smaller screens.

**Decisions**
- The design says 1,284 records; there are 120 sample records, so the counts shown are real. Their times count back from now, so "Today" always works.
- The design's date box has no choices: Last 7, 30 and 90 days and All time were added.
- Real recording of actions and the tamper check need the backend.
- To open the app on a phone on the same Wi-Fi: `npm run dev -- --host`.

**Review comments**
- Phone: the full-width Create Workspace button was too big, then a small one beside the title looked cramped; a + icon was tried too. The user chose the small button on the right, then asked for less empty space: the intro text is hidden on phones, and the title and button share one row. Audit log filters took too much space, now two per row with Export CSV.

## 1.5 Workspace details

- **Date:** 7 Dec 2026
- **Status:** approved
- **Page:** http://localhost:5173/admin/workspaces/kestrel-analytics (or click any client)

**Built**
- Details, invitation history, resend and revoke invitation, deactivate (reason required), reactivate, edit.
- "Resend" and "View" on the dashboard open the client's page.

**Decisions**
- No design for these, so they follow the style of the deactivate popup and the red message box: Edit popup, Reactivate button, expired and revoked messages, and a Resend button while an invitation is still valid.
- The email can be changed only while Pending; that sends a new invitation (requirements).
- Changes disappear on refresh. Writing them to the Audit Log needs the backend.

**Review comments**
- Add a contact number when creating a workspace: added (optional), also in Edit and on the details page. It is not in the design or the requirements document.

## 1.4 Workspace list and create

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/admin/workspaces and http://localhost:5173/admin/workspaces/new

**Built**
- Workspace list: status filter, search, sort, 25 rows per page. "Invitations Needing Attention" on the dashboard opens it filtered by Pending.
- Create workspace popup: checks required fields, email, domain and duplicates (name, email, domain), then the "Workspace created" message.

**Decisions**
- The design shows 9 clients but counts 48, so 39 sample clients were added to make the counts and page buttons work.
- New workspaces disappear on refresh (no backend). The dashboard numbers stay as in the design.
- Sorting uses the 3 choices in the design. The requirements say "any column"; ask before adding more.
- Rows and ⋮ open the workspace details page, which is temporary until 1.5.

**Review comments**
- Fix mobile. The popup was off-screen (a hidden table heading made the page wider than the phone): fixed. Phones and tablets now show workspaces as cards, and phones show the dashboard's inactive users as a list, instead of sideways-scrolling tables. Main buttons and filters are full width on phones. Use the same pattern for later tables.
- The Sort list went off-screen on phones: replaced with our own dropdown (`components/Select.tsx`).

## 1.3 Admin layout and dashboard

- **Date:** 7 Dec 2026
- **Status:** approved
- **Pages:** http://localhost:5173/admin/dashboard and http://localhost:5173/admin/verify

**Built**
- Side menu, top bar, ☰ menu on tablet and phone, dashboard. Menu pages that are not built yet show a temporary page.
- Sign out: at the end of the profile page, not in the menu (requirements). The profile page is temporary until 1.8.
- "Confirm it's you" page for a new device, with "Use a recovery code" (our own design; none existed).

**Decisions**
- First sign-in: QR setup. Same device again: straight to the dashboard. New device or IP: code page.
- The front end remembers the device in the browser. It cannot see the IP address; the backend must check that. To test a new device, sign in at `/login?device=new`.
- A refresh keeps the admin signed in (this browser tab only).
- The top search box does nothing yet: there is nothing to search until later modules.
- The user tests the pages; we no longer take screenshots.

**Review comments**
- None yet.

## 1.2 Authenticator and forgot password

- **Date:** 7 Dec 2026
- **Status:** approved to move on
- **Pages:** http://localhost:5173/admin/authenticator (sign in first) and http://localhost:5173/admin/forgot-password
- **Sample codes:** `482190` or `391742` (from the design)

**Built**
- Authenticator setup: QR code, setup key, 6-digit code, then 10 recovery codes with download and copy. "Go to dashboard" works only after "I have saved my recovery codes" is ticked.
- Forgot password in 5 steps: email, check your email, new password, authenticator code, done. The new password really works until the page is refreshed.
- Code boxes: move on by themselves, accept a pasted code, work with the keyboard.
- Wrong passwords and wrong codes count together: 5 in a row lock the account for 15 minutes (requirements 6.1).
- `frontend/README.md`: how to run the app, pages, folders.

**Checked**
- All 7 screens compared with the design. 1440: no differences except 33 pixels on the recovery codes screen. 768 and 390: the content matches within 2 pixels; the forgot password header is slim, as in 1.1.
- No sideways scrolling on 9 other sizes, from 280 px to 2560 px wide.
- All buttons, errors, lock, copy, download, lint, build, no browser console errors.

**Decisions made while building**
- The "Inbox preview" box is in the design, so it is built. It stands in for the real email and must be removed when the backend sends emails.
- For an unknown email, the steps look the same but the code is never accepted, so nobody can find out which emails exist.
- Phone: the line between the two authenticator steps is hidden and the success icon keeps its size (both look broken in the design).
- Left for the backend: expired reset links, the real data-breach check, refusing a code that was already used.

**Open questions**
- Contrast. Grey text (`--color-muted`) on the authenticator page background is about 4.3:1, below the 4.5:1 rule. Kept as in the design; fix it with the final palette.

**Review comments**
- Later sign-ins: ask for the code only on a new device or IP. Recovery code: the user asked us to design it. Both built with 1.3.

## 1.1 Setup and admin login

- **Date:** 7 Dec 2026
- **Status:** approved on 7 Dec 2026
- **Page:** http://localhost:5173/login
- **Sample account:** `alex.morgan@tracker-admin.io` / `correcthorse` (sample values from the design)

**Built**
- Project setup in `frontend/`: React, TypeScript (strict), Vite, Tailwind, React Router. The Inter font is included in the app, so nothing is loaded from the internet.
- All colours in `frontend/src/theme/colors.css`; `npm run lint` fails if a colour is written anywhere else.
- Basic button, input, link and error message.
- Platform Admin sign-in page, with error messages and a 15-minute lock after 5 wrong tries (resets on refresh).

**Checked**
- 1440: no pixel differences from the design. 768 and 390: form sizes match; the header differs (question 1).
- Keyboard use, errors, main colour change test, lint, build, no browser console errors.

**Decisions made while building (user to confirm)**
- The fields start empty. The email and password shown in the design are sample data.
- Wording was written for the error messages, because the design has none.
- "Sign in" and "Forgot password?" lead to a temporary page until module 1.2.
- The dark colours are a first draft and are not switched on until module 1.8.

**Open questions**
1. Tablet and phone header. The design file renders the full blue panel above the form. Requirements 6.4 and the design's own code ask for a slim header (the code does not take effect). Built: slim header, 72 px.
2. Error message look and wording: not in the design. Built: red text under the field, and a red box above the form.

**Review comments**
- 7 Dec: "Fix the scrolling." Fixed: the page now fits the screen height instead of the fixed 960 px in the design, so there is no scroll bar. Use this on the other full-page screens too.
- 7 Dec: "Make it properly responsive on all devices." Fixed: everything fits on phones held sideways; inputs use 16 px text on touch screens (stops the iPhone zoom); "Forgot password?" has a 44 px tap area; on phones the form is centred (the design puts it at the top) and lines up with the logo. Apply the same to later screens.
- 7 Dec: approved. The design is not final and will change later. Everything we do must be properly documented.

## 2026-12-29: review comment from testing

- A board card opened only from its title. Now a click anywhere on the card opens it (`components/KanbanCard.tsx`). Lint and build pass; not tried in a browser.
- Card popup harder to read than wanted (compared with Jira). The user chose a Jira-style layout, which changes the design: Board to Labels in one "Details" box (label beside value), Reminder in its own box, and divider lines between the left sections. New word: "Details". Lint and build pass; not tried in a browser.
