# Internal Tracker – Design Handoff

Read this first in a new session. Last updated: 4 Dec 2026 (doc v1.16, item 17). Nothing is in progress.

## What this project is
A multi-organization Kanban tracker (inspired by Jira and Fizzy, with its own branding). There are three phases:
- **Phase 1 – Platform Admin:** the platform team creates one workspace per client organization, monitors clients and reviews the audit log.
- **Phase 2 – Client Workspace (Workspace Admin):** the client's admin manages people, boards, board access and cards.
- **Phase 3 – Users:** regular workspace users. They see only the boards they have been given, the cards on those boards, each board's member list and their own profile.

## Files
| What | Where |
|---|---|
| Latest requirements (use this) | `Internal_Tracker_Phase_1_and_Phase_2_Requirements_v1.16.docx` |
| Older versions (history only) | `..._Requirements.docx` (v1.0) and `..._v1.1` to `..._v1.15.docx` |
| Word document generator | `_source/doc-generator/build.js` (v1.16; `build_v1.15.js` is the previous one) plus `_source/doc-generator/docx-package/` (the original v1.0 package: styles, header, footer) |
| Reference screenshots from the user | `_source/reference/` (`stage-menu/` was done in v1.12) |
| Design canvas source files | `_source/canvases/phase1-platform-admin`, `phase2-client-workspace`, `phase3-users` (a `canvas.json` plus one `.dc.html` file per screen). These match the live canvases as of v1.16; edit here, then publish with publish_files (`as` = `project/<file>`). |

### Rebuilding the Word document
1. Edit the content in `build.js`. It uses the helpers H1/H2/H3, P, BL (bullets), NL (numbered list), T (table) and CALLOUT. Text wrapped in `**…**` becomes bold.
2. Copy `docx-package` to a temporary folder, then run `node build.js <that folder>`. This rewrites `word/document.xml`, the numbering and the footer.
3. Zip the folder into a .docx, with `[Content_Types].xml` first and forward slashes in entry names. On this machine, PowerShell's .NET ZipFile works; `zip` and Python are not installed.
4. Check the result in Word (Word is installed and can be driven through COM).
5. For each release, bump the version in three places: the cover line, the version history table and the footer string.

## Design canvases
| Phase | Link | Screens |
|---|---|---|
| Phase 1 – Platform Admin | https://claude.ai/artifact/Rc5dYRe54tRxug52tr4ByQ | 12 desktop + 4 mobile + 2 tablet |
| Phase 2 – Client Workspace | https://claude.ai/artifact/4dPQUFhHiPjMqfL1b4DpkP | 22 desktop + 5 mobile + 2 tablet |
| Phase 3 – Users | https://claude.ai/artifact/ETtyyoJRp589oEppr8sCjH | 12 desktop + 5 mobile + 2 tablet |

Mobile (`Mobile*.dc.html`, 390 px) and tablet (`Tablet*.dc.html`, 768 px) frames are thin wrappers that `dc-import` the desktop screen, so their layouts come from each screen's own media queries. Change the screen, not the wrapper. `MobileMenu.dc.html` passes `nav-open` to show the slide-in menu open (Dashboard in P1/P2, MyBoards in P3 read `this.props.navOpen` into the checkbox's `defaultChecked`).

**Responsive layer (v1.15)**: every sidebar screen ends its stylesheet with a block starting `/* responsive v1.15`. Breakpoints: desktop ≥1024 (sidebar shown, `.app` never wraps), ≤1023 (sidebar is a fixed drawer opened by a CSS-only checkbox `#navt` + `label.burger` in the top bar + `label.scrim`), ≤760 phone (search on its own row, 2-up stat tiles, one-column forms). Auto-fit grids use `minmax(min(Npx, 100%), 1fr)` so they never overflow. Sign-in, onboarding, MFA, card, create and states screens have their own `/* responsive v1.15 */` block. The scripts that added it are not in the repo; new screens copy the block from an existing one. **How to see the screens (works, use it): `_source/tools/shoot.sh <phase-folder> <Screen> <label> <widths…>` (env `DEMO=…` forces a demo state, `H=` sets height) does all of the following; its paths point at an old scratchpad, so set `S` to the current one and save the runtime there as `render/support.js` first.** a local server is blocked by the permission classifier, but headless Edge on `file://` works. Copy a phase folder to the scratchpad, save the canvas runtime as `support.js` next to the screens (`read_file` with `paths: ["artifact-type/dc-runtime.js"]` on any canvas; it bundles React), then run `msedge --headless=new --screenshot=… --window-size=W,H --virtual-time-budget=4000 file:///…/Screen.dc.html`. Edge will not go narrower than ~500 px, so for phone widths load the screen inside a page with an `<iframe>` of the exact width (plus `--allow-file-access-from-files`). Wrapper frames (`Mobile*`, `Tablet*`) can't render this way (dc-import needs fetch); shoot the screen itself at 390/768. Never kill all `msedge` processes (the user's browser).

All three are private; share them from each page's Share menu. Look: Inter font, blue #2563EB accent; Platform Admin has a dark navy sidebar and the client workspace a white sidebar. All names and data on the screens are sample data (sample client Halcyon Freight; Workspace Admin Lena Okafor; User Priya Nair).

## Decisions made with the user (in order)
1. **v1.1:** fixed the v1.0 review gaps. Added Kanban board and card rules, roles, User ID onboarding, a single status model, the audit design, non-functional requirements and the build order. These are marked Proposed in the decision register unless listed below.
2. **v1.2:** automatic sign-out after **7 days without activity** for everyone. This replaces the earlier 15/30-minute idle limits; a shorter limit for Platform Admins was offered and not yet answered. An "Inactive 7+ days" metric and list appear on both admin dashboards. **Gmail and Outlook integration** is future scope, to be discussed.
3. **v1.3:** removed the contact number from the Platform Admin profile. Time zones cover **every world time zone** with a searchable picker, at three levels: platform default, then workspace default, then personal. **No Integrations in Platform Admin** (client workspace only).
4. **v1.4:** card comments are newest first, with WhatsApp-style replies (tap the quote to jump to the original), likes, emoji reactions, edit and delete. The author edits or deletes their own; a Workspace Admin can delete any. Adds a "Reply to my comment" notification.
5. **v1.5:** removed every "Copy link" option from cards and comments.
6. **v1.6:** drag-and-drop animation: hover lift, a dashed placeholder where the card was, a "Drop here" slot in the target stage and a bounce when the card lands. Respects the device's "reduce motion" setting.
7. **v1.7:** **Phase 3 – Users** (section 4). The Member role is renamed **User**. Users have no dashboard and land on My Boards. They see only their boards, plus a read-only member list per board. Card panel shows comments only, no Activity tab. They cannot see People, activity logs or board creation, and hidden pages show "Page not found". Sections 4–9 were renumbered 5–10.
8. **v1.8:** **parent (admin) database plus one child database per workspace** (section 7.1). The child database is created when a workspace is created. The parent keeps the sign-in directory (User ID and email → workspace, no passwords). Platform Admin sees only summary counts from each workspace.
9. **v1.9 (user answers, 3 Dec):** Phase 3 notifications are **email only** (no bell). Users can **create cards but not delete any**; only Workspace Admins delete or restore cards. The **7-day sign-out applies to Platform Admins too** (no shorter limit). "Child admin" is confirmed to mean a **child database** per workspace. The canvases already matched, so none were changed.
10. **v1.10:** client onboarding is **3 steps**: (1) workspace name (pre-filled; only the first Workspace Admin can edit it, later members see it read-only) + full name + User ID; (2) password with the **terms box and I-agree checkbox below it** (Continue stays disabled until ticked); (3) Microsoft Authenticator QR + code. **No recovery codes for client users** (Phase 2 and 3); a lost phone is reset by a Workspace Admin, or by a Platform Admin for a Workspace Admin. Platform Admins (Phase 1) keep recovery codes. Phase 2 canvas (onboarding, sign-in, settings) and Phase 3 canvas (sign-in, settings, note) were republished.

11. **v1.11:** **one Platform Admin role** (no Super Admin; everyone has full access, and at least one must stay active). **Forgot password** for all users is email only: reset link (30 min, single-use) → new password → authenticator code (section 6.2; new ForgotPassword screen on each canvas). **Sign out** is removed from menus and sits at the end of the profile page. **Fully responsive** (section 6.4; phone frames added). **Workspace Admin sidebar**: Starred boards, Recent (last 4 opened or changed), More boards search popover, and a board "…" menu (star, add people, colour, archive, delete). Your Boards handles 100+ boards with search, tabs, sort and 12-per-page paging (section 3.3). Interactive sidebar is on the Phase 2 Dashboard; other Phase 2 screens show it statically.

12. **v1.12:** **stage "…" menu** on the Kanban board (screenshots in `_source/reference/stage-menu/`). Workspace Admins get **Move left** (hidden on the first stage), **Move right** (hidden on the last) and **Delete status**. Deleting a stage with cards opens a dialog to choose the stage to move them to (left neighbour pre-selected); the Done stage and the only remaining stage can't be deleted. This rule is marked **Proposed**: the user said "the 3-dot menu is all we need" and did not choose a rule. **Set limit is not needed now**: future scope, section 9.2. **Collapse/expand** per stage (narrow vertical strip with name, count and colour) is **per person, for everyone**; Users (Phase 3) get collapse only, with no "…" menu. The doc covers it in section 3.4 (Stage header and "…" menu; Collapse and expand stages), section 4.5, section 7 (`board_stage_prefs`) and section 9.2. The Phase 2 Board and the Phase 3 Board are republished; the mobile frames inherit through the 760 px CSS.

13. **v1.13:** the user rejected the stage colours (dot and coloured top line) copied from their screenshots. **Take features from reference screenshots, never their look; keep our existing design.** Stage colours were removed. **Create Board has no Template field** (Kanban only). **Full-screen board mode**: toolbar button at top right, Shift+Z toggles, Esc exits; hides sidebar, top bar, banners (and the Users members panel); 100dvh; stages full height with their own scroll and a sticky header; 0.3 s animation (section 3.4). **Keyboard shortcuts** (section 6.5, key set marked Proposed): ?, /, G then D/B/N/P/S, Esc, Shift+Z, C, M, Ctrl+Enter. On the canvases they work on the Board screens only. The canvas rules forbid global keydown handlers, so the board root has `tabIndex=-1` + `onKeyDown`; click the board first, then use the keys.

14. **v1.14:** **board actions menu (…)** in the Board top bar, the same as the sidebar menu on the Dashboard: Add to starred, Add people, **Set board background ›** (side flyout: 6 solid colours, 6 gradients, Remove background), Archive, Delete (red, typed-name confirm), footer with badge and live stage/card counts. The **Board colour** row was removed from the menu (now set at creation and in board settings; Proposed). The background fills the board area under the top bar; stages turn **frosted glass**; each swatch has light and dark versions. The Board screen has a `theme` tweak (light/dark) to preview dark mode; cards are unchanged. Users see the background but have no board menu (doc only; the Phase 3 canvas is unchanged). Shared flyout markup and palette were generated from a script (kept in the session scratchpad, not the repo).

**Fix after v1.14 (same day):** the Board screens merged state as `{...state, ...seed()}`, so seed values overwrote clicks (background, collapse, stage moves never stuck) and a card move left the state without stages. Both boards now use `const st = { ...this.seed(), ...(this.state || {}) }`. **Test logic starting from EMPTY state** (the runtime does not call seed()). The canvas shows only the closed state, so open menus need their own frames: P2 frames **14 · Board menu + background (light)** (`BoardMenu.dc.html`) and **15 · (dark)** (`BoardMenuDark.dc.html`) dc-import Board with `demo="menu"`, `bg`, `theme`.


15. **v1.15 (user: "mobile responsive is not good… needs to work on desktop, mobile, tablet")**: responsive rework on all three canvases (no visual restyle). Old phone menu (a sideways-scrolling strip) replaced by a ☰ menu button and slide-in drawer on tablet and phone; tablet breakpoint added (fixes the sidebar wrapping full width above the page at ~760–810 px); overflowing grids, code boxes and modals fixed; responsive rules added to the 8 screens that had none. New frames per canvas: Mobile · Menu open, plus two Tablet frames. Doc section 6.4 rewritten.


16. **Phase 3 UI fixes (user: "lot of mistakes in ui for phase three"), checked with screenshots at 1440/768/390:** My Boards Filter box was ~240 px tall (flex-basis in a column), "1 cards" plural, overlapping avatars hid initials. Board: the members panel opened by default and hid the board on phone and squeezed it on tablet; now on 1023 px and below it slides over the board from the right with a dimmed backdrop and starts closed (desktop unchanged). Phone board header hides the breadcrumb and avatar stack, so the title has room; the shortcut and full-screen buttons are hidden on phones. States no longer shows Sign out in the sidebar. The invitation email has lighter padding on phones. On all three canvases, the hidden menu no longer leaks a shadow at the left edge, and pages fill tall screens (`min-height:max(960px,100vh)`). Design-only fixes, no doc change.

17. **v1.16 (4 Dec, built and published):** seven features from the user’s list of ten. **Dropped:** #3 stage progress bar on cards, #9 comment visibility / Client tag (user: “9 not need now”; it clashed with replies, mentions, notifications and search, so it would need its own design if it comes back). Built:
   - **Leave and handover** (doc 3.9): the user (P3 Settings › Leave) or a Workspace Admin (P2 People › Set leave / Edit leave link under the status) sets leave for N days (1–90), optional reason (admins only see it), hands each open card to a member of that card’s board, “give cards back” switch (Proposed). Notice “X is not available from … to …” on the board (dismissable), avatar marker, Away tag in member list / People / assignee picker / analytics; assigning someone on leave warns first. Sample: Tom Briggs on leave 1–10 Dec, his open cards handed to Mei Kwan.
   - **Reminders** (3.10): one rule per board in the board “…” menu (Off/3/6/10/14 days, default 6) + Send reminder box in every card panel (confirm, max 1 a day: Proposed). Users get email only.
   - **Add several cards** (3.4): “Add several” under each stage, common heading + rows; titles become “Heading: Row”.
   - **About this board** (3.4): About button in the board top bar (and “…” menu on P2); admin edits, users read.
   - **Image comments with pins** (3.4): Attach image → split viewer, click to drop numbered pins with notes; hover shows note; click opens read-only viewer. Sample images are uploaded assets (`/_blob/…` ids differ per canvas), because the canvas rules forbid `data:` URIs.
   - **Board analytics** (3.11, P2 only): new `BoardAnalytics.dc.html` (health, 5 tiles, 2 single-colour charts with hover, card timeline, member performance; tables scroll sideways on phones).
   - **Weekly summary** (3.12): doc only.
   - New frames: P2 16–22 (`BoardAnalytics`, `BoardAbout`, `BoardBulk`, `BoardRule`, `CardPins`, `CardPinsAdd`, `PeopleLeave`), P3 09–12 (`BoardAbout`, `BoardBulk`, `CardPins`, `SettingsLeave`); wrappers pass `demo` = about / bulk / rule / lightbox / pins / leave. Mobile and tablet rows moved down. Each canvas has a “New in v1.16” sticky note.
   - Also fixed: the P2 board header on tablet/phone never hid the avatar stack (inline `display:flex` beat the rule; now `.hstack{display:none!important}`), and the phone header now hides the breadcrumb and the shortcut/full-screen buttons.
   - The patch scripts used are in `_source/tools/v1.16-*.js` (for reference; they have already been applied).

18. **Front-end development starting (7 Dec):** new folder, front end only (no API), one module at a time with the user’s review; plan in `BUILD_PLAN.md`. The colour palette is **not final**, so all colours must come from one file (`src/theme/colors.css`).

## Publishing details (for the next session)
- **Outside guests are invited to the P2 and P3 canvases**: the first publish attempt may be held; send the same call again.
- Canvas slugs: Phase 1 `c7413690-daf7-4178-b397-4d7bfc62f8d7`, Phase 2 `1d5fffc2-452d-49de-ae05-b8d8f5b82140`, Phase 3 `6d082d07-51fc-4850-8cae-41a58b563940`.
- Live versions after v1.16: P1 `1796308128-bbf0` (unchanged), P2 `1796392210-2494`, P3 `1796392217-74c8`. Call `list_files` before publishing to get the current version.
- Publish with `publish_files` (mode patch, `as: "project/<file>.dc.html"`, absolute `path` into `_source/canvases/...`). Add new screens to `canvas.json` (boards and order) and publish that file too.

## Still open: ask the user
- **v1.16 Proposed items:** give-cards-back default, 1 manual reminder a day, image limits (PNG/JPG, 10 MB, 20 pins), board health thresholds, bulk-add 50-row limit, About opening by itself the first time, reminder job time, weekly summary day/time, analytics refresh rate.
- **Delete board** (Proposed): typed-name confirmation, 30-day restore window, then permanent.
- **Starred and Recent for Users (Phase 3)** (Proposed): not yet in the Phase 3 canvas.
- **Delete a stage with cards** (Proposed, v1.12): move cards to a chosen stage, then delete.
- **Shortcut keys** (Proposed, v1.13): confirm the key set in section 6.5.
- Every item marked **Proposed** in the decision register (section 1.3) still needs sign-off.
- Section 10 open questions: data residency, terms of use, per-client branding, future support access, permanent deletion, card attachments.
