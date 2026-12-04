# Progress

## Rule: code review after every 3 steps

Every 3 completed steps, big or small, stop for a code review before starting the next step. No exceptions.

A review covers all changes since the previous review:

1. Run `/ponytail-review` and `/code-review` on the diff.
2. Run `/ponytail-audit` for dead code and dead files.
3. Fix every finding, or log why it was skipped, before the next step starts.
4. Record the review below: date, steps covered, findings and fixes.

## Now

- [x] Project setup (CLAUDE.md, vault notes, .gitignore, ESLint + Prettier, CI)
- UI overhaul + blank projects with customisable tools (paper nav, Add a tool, Customize tools page, day-grouped Latest activity, migration 0002 applied to the test DB) built on `claude/ui-overhaul`, stacked on step 6: home 3-column, project overview, nav search, avatars. Supabase test DB is connected, migrated, first Admin set (2026-11-30). Not seen on screen yet (screenshots froze): check home, project page and phone width by eye.
- Steps 4 and 5 are on their own branches (PRs pending). Step 6 built on `claude/step-6-shell`, stacked on step 5. Next: Review 2 (steps 4-6), then step 7
- Step 7 built on `claude/step-7-r2` (PR pending), now on Supabase Storage (R2 dropped: needs a card). Bucket `files` created; live round trip passes. Next: step 8
- Step 8 built on `claude/step-8-files` (PR pending; migration 0005 applied to the test DB). Next: step 9, then Review 3
- Step 8 not seen on screen signed in (no browser login): check `/projects/<id>/files` (turn Files on first), upload, new folder, rename, download, phone width, drag-and-drop, and worst-case names (Vietnamese, 200 characters). Project page tool cards: clickable panels, rename from the name, hover lift (checked on screen in the signed-in browser on desktop; phone width not seen). Migrations 0005 to 0007 applied to the test DB.
- Step 9 built on `claude/step-9-versions-trash` (PR pending; migration 0009 applied to the test DB). Trash and Files pages load on screen; not tried: replace a version, trash and restore clicks, phone width, worst-case names. Review 3 done, next: step 10.
- Steps since last review: 0 of 3 (Review 3 done 2026-11-30; next review after step 12)
- Step 6 not looked at signed in (no keys): only the sign-in page was checked on screen, desktop in dark mode. Phone width, the nav pill, light mode and break-ui worst-case data (Vietnamese names, long emails) still need a look once keys are in. Run `npm run db:migrate` for `0001_unaccent`.
- Step 5 not tried on real data (no keys). Needs `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. Check: invite a new email, copy the link, open it signed out, join, get the sign-in email; reuse the link and see "already used"; as Admin, deactivate and reactivate a user. break-ui worst-case pass on the invite form, accept page and users list not run yet.
- Step 4 not tried on real data yet (no keys). When keys are in: create a project, check it shows on home and opens, check a non-member gets "Not found", check one Activity row was written.
- Not tested against real Supabase yet (no keys). When keys are in `.env.local`:
  1. Run `npm run db:migrate`.
  2. Sign-in is now email + password (see Password auth below); no email template or redirect setup is needed.
  3. Try a real sign-in.

## Implementation plan

Tick a step when its PR is merged. Each step is one PR.

### Phase 1: Base

1. [x] Scaffold: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui; add `typecheck`, `test`, `build` scripts; Vitest + Playwright set up with one smoke test each
2. [x] Database: Supabase project, Drizzle config, `.env.example`, schema for users (role, deactivated), projects, memberships, invites, activity; first migration
3. [x] Sign-in: Supabase magic links, session middleware, user row on first sign-in, deactivated users blocked

**→ Review 1 (steps 1–3)**

4. [x] Projects: create, home list, `requireMember(projectId)` helper (Admins pass), Activity helper
5. [x] Invites and users: invite by email, accept invite, Admin deactivates or reactivates users
6. [x] App shell: layout, project nav, the owner's font (they will supply it; Geist is a placeholder and has no Vietnamese subset), accent-insensitive search helper (`unaccent`)

**→ Review 2 (steps 4–6)**

### Phase 2: Files

7. [x] Storage: Supabase bucket, signed upload links (browser uploads straight to storage, 50 MB)
8. [x] Folders and files: per-project folder tree, upload UI, file records, download
9. [x] Versions and trash: upload a new version, version list, 30-day trash for files and folders

**→ Review 3 (steps 7–9)**

10. [x] Previews: images and PDFs
11. [x] File comments, plus Activity rows for uploads and comments
12. [x] File search by name (accent-insensitive)

**→ Review 4 (steps 10–12)**

### Phase 3: To-dos

13. [x] To-do lists and to-dos: create, edit, several assignees, due date, notes
14. [x] Complete and reopen, comments, Activity rows
15. [x] My assignments: open to-dos assigned to me across projects

**→ Review 5 (steps 13–15)**

### Phase 4: Message board and Schedule

16. [x] Message board: posts with Tiptap rich text; authors edit their own, Admins edit any
17. [x] Message comments, plus Activity rows
18. [x] Schedule events: create, edit, delete

**→ Review 6 (steps 16–18)**

19. [ ] Calendar view: events and to-do due dates together
20. [ ] Activity feed: per project and on home
21. [ ] In-app notifications: assignments, comments, mentions

**→ Review 7 (steps 19–21)**

### Phase 5: Polish and deploy

22. [ ] Trash UI for all tools, plus a daily job that purges items older than 30 days
23. [ ] Polish: mobile layout, dark mode, empty states, Playwright flows for the key paths
24. [ ] Deploy: Vercel, production env, smoke test

**→ Review 8 (steps 22–24)**

## Review log

### Review 6 (steps 16-18 plus the Message Board and Calendar copies of Basecamp), 2026-12-02

Ran `/ponytail-review` and `/code-review` (medium) on the diff since Review 5, plus an unused-export search.

Fixed:

- Agenda dropped events that began more than 60 days ago and were still running. Days now count from today (`agendaDays`, tested; cap is one year, same as the query).
- Project-home Message board card loaded every post; it now cuts in SQL (`listLatestMessages`). Message lists load only the first 600 characters of each body.
- A server error wiped everything typed in the event, message and category forms (React 19 resets uncontrolled forms after an action). They now submit by hand (`src/lib/submit-keeping.ts`); the add-category row clears only on success. Checked in Chrome.
- The Calendar card on the project home was not clickable (an edit that did not apply). Fixed.
- Previews turned `&amp;lt;` into `<`; entity decode order fixed. A body of only a non-breaking space was accepted; now refused. Editor links without a scheme get `https://`; `//host` links are dropped by the cleaner.
- A closed dialog no longer shows its old error when it reopens. Copy-link code is shared (`CopyLink`). All-day events sort first. The Agenda filter hides whole days. Category Delete works with an empty field. Adding a category writes an Activity row. Dropped four unused `export` keywords.
- Tests added: agenda days, entity decode, protocol-relative link, nbsp body (88 unit tests, 22 real-database tests).

Skipped, with reasons:

- Editing an event, pinning, and renaming or deleting a category write no Activity row: rule 6 covers create, complete, comment and upload only.
- Category Delete has no confirm step, and categories have no cap or unique name: a team of five, and a deleted category only unlabels posts. Revisit with trash (step 22).
- Not checked: phone width, the Sort and Filter menus and "Edit categories" on screen, break-ui (long names, many events a day).

### Review 5 (steps 13-15), 2026-12-01

Ran `/ponytail-review` and `/code-review` by hand on the diff since Review 4, plus an unused-export search (no dead files).

Fixed:

- Completing an already-completed to-do (two tabs, two people) overwrote "completed by" and logged a second `completed` Activity row. Completing now only touches an open to-do.
- The `completed` verb had no Activity icon (grey default). It now has a green check.
- The checkbox did nothing when its to-do no longer existed. It now refreshes the page.
- Project home loaded every list and to-do for the To-dos card. New `listTodoPreview` loads two lists and their open to-dos.
- Dropped `export` from `RowTodo` and `TodoFormValues`.
- Phone width (390px, checked in a frame): a long unbreakable title dropped under its checkbox and pushed the chips down. The title now shares the checkbox's line. A stray chevron in the to-do page breadcrumb is hidden on phones.
- Added tests: complete twice logs once, the home preview (two lists, open only), `todayDay`. 77 unit tests, 16 real-database tests.

Skipped, with reasons:

- Any member can complete any to-do: on purpose, like Basecamp.
- The To-dos page still loads every list and to-do (needed there; fine for a team of five).
- Not checked: several assignees on one to-do on screen (only one test user exists), the overdue colour, My Tasks with 50 tasks.
- Worst-case entries (a 200-character title with no spaces, a 5,000-character comment) stay in Test Project until trash exists.

### Review 3 (steps 7-9), 2026-11-30

Ran `/ponytail-review` by hand, plus an unused-export and unused-file search (no separate `/code-review`).

Fixed:

- `abortUpload` no longer deletes a storage key that a file version already uses (it could destroy a live file).
- A failed `saveFile` or `replaceFile` now removes the uploaded object, so no orphan stays in storage.
- A file whose folder is still in the trash can't be restored on its own; trashed files can't be renamed.
- Dropped five unused `export` keywords (`BUCKET`, `MAX_FOLDER_NAME`, `userRole`, two state types).
- Added `npm run test:db` (`tests/integration/`, real test database, skipped without `DATABASE_URL`): tree trash and restore, the folder-first rule, activity rows, versions. Unit tests: 65.

Skipped, with reasons:

- `src/lib/search.ts` (`containsFolded`) is the only unused file. Step 12 uses it.
- Not checked: phone width, a real upload, replace and download on screen, worst-case names.

### Review 2 (steps 4-6 plus the UI overhaul), 2026-11-30

Ran `/ponytail-review` and `/code-review` (medium). The ponytail audit's dead-code check was done by searching for unused exports.

Fixed:

- A failed sign-in email no longer spends the invite: the email is sent before the invite is claimed.
- Popovers close after a form inside is sent or a link inside is followed.
- Emails are lowercased on sign-in (migration 0004 fixes existing rows).
- `NEXT_PUBLIC_SITE_URL` missing now throws a clear error (`src/lib/site-url.ts`) instead of building `undefined/invite/...`.
- Midnight shows `00:05`, not `24:05` (`hourCycle: "h23"`).
- A new invite replaces any open invite for the same email and project.
- The home feed skips archived projects.
- The hue slider saves on release, cancelled touch and blur, and only a changed value.
- `listProjects` is cached per request (layout and home share one query).
- `setUserActive` ignores ids that are not UUIDs (`src/lib/uuid.ts`).
- Removed the unused `EmptyState` sentence option. Added `engines` (Node >= 20.12).
- Added tests: `requireAdmin`, `setUserActive`, site URL, midnight time (37 tests).

Skipped, with reasons:

- Invite acceptance does not prove the mailbox is the accepter's. Accepted for a trusted team of five (anyone who can invite can already add people to a project). Revisit before opening to outside people: join only after the first sign-in.
- Migration `0001_unaccent` names the `extensions` schema (Supabase only). It is already applied, so editing it would desync the database.
- `containsFolded` has no caller yet; step 12 uses it.
- Not checked: phone width, break-ui worst-case data.

### Review 1 (steps 1–3), 2026-11-26

Ran `/ponytail-review`, `/code-review` (medium) and `/ponytail-audit` (dead code).

Fixed:

- First sign-in race: two parallel first requests could mark a new user "deactivated". Now inserts on id conflict only, then re-reads.
- Sign-in hid every 400/422 Supabase error. Now only "otp_disabled" (no account) is hidden; others are logged.
- Callback now signs deactivated users out where cookies can be cleared.
- Magic links failed on a different device (PKCE). Callback now also accepts `token_hash` links.
- Magic-link redirect used the client's Origin header. Now uses `NEXT_PUBLIC_SITE_URL`.
- Proxy redirect dropped cookie changes. Now copies them.
- Dev hot reload opened a new DB pool each time. Now reuses one.
- Auth server actions moved to `src/server/auth/` (file layout rule).
- Invite tokens are stored as a SHA-256 hash (`token_hash`). The first migration was regenerated, since it had never been run.

- Follow-up re-check (after merge): RLS was off on every table, so Supabase's public API (anon key) could read and change all data. RLS is now on with no policies on all 5 tables. The app connects as the owner role, so it is not affected. The first migration was regenerated again (never run).

Skipped:

- `getCurrentUser` can't clear cookies from a page. The callback and proxy cover it.
- `lucide-react` is unused for now. shadcn components will use it.
- `docs/PLAN.md` was stale (Prisma, Auth.js, no Files). Deleted with the owner's OK.
- Not tested against real Supabase (no keys yet).

## Password auth (2026-12-01)

- Replaced magic links with email + password. Removed `/auth/callback`. Invite accept now asks new people for a password and signs them in. Admins add users at `/admin/users`.
- Not yet tried in the browser. Check: sign in, wrong password, deactivated user, accept an invite signed out, add a user as Admin. Existing Supabase users have no password: set one in Supabase Auth > Users.

## Step 10: previews (2026-12-01)

- The file page shows an image or PDF inline (signed link without the download header). PNG, JPEG, GIF, WebP, AVIF and PDF only; SVG is left out. Older versions have no preview.
- Not tried in the browser (sign-in needs the owner's password). Check: upload a PNG and a PDF, see both show; a `.docx` shows none; phone width.
- The PDF frame is unsandboxed (Chrome's viewer won't run sandboxed). Fine while only team members upload.
- Branch is stacked on `claude/password-auth` so sign-in works while testing; merge that PR first.

## Step 11: file comments (2026-12-01)

- New `file_comments` table (migration 0010, applied). Plain-text comments on the file page, 5,000 characters max; posting writes a `commented` Activity row. Uploads already wrote theirs in step 8. No edit or delete yet; rich text comes with step 16.
- `userRole` in `src/db/schema.ts` must stay exported: un-exporting it (step 9 review fix) made `drizzle-kit generate` emit `DROP TYPE user_role`.
- Real-database tests: `tests/integration/file-comments.test.ts`. Not looked at in the browser yet (sign-in needs the owner). break-ui pass on the comment list (long words, Vietnamese, 100 comments) still to do.

## Step 12: file search (2026-12-01)

- Search box on the Files page (`?q=`, plain GET form). Matches file and folder names anywhere in the project, ignoring accents and case; shows where each hit lives. Max 50 each, trashed items and anything in a trashed folder hidden. Not searched: file contents, comments, other projects.
- Real-database tests in `tests/integration/file-search.test.ts`. Not looked at in the browser (sign-in needs the owner). break-ui pass on results (long names, 0 and 50 hits) still to do.
- Review 4 (steps 10-12) is next.

## Files page like Basecamp (2026-12-01, replaces the step 12 results page)

- Files page is now a thumbnail grid (default) or a list (`?view=list`), sort Newest or Name (`?sort=name`), and a small live "Filter…" box that hides non-matching tiles in the current folder (accents and case ignored, in the browser). The blue "+ New…" menu holds Upload files and Make a new folder. Images show as pictures (one batch of signed links); folders and other files get icon tiles; a blue circle shows the comment count. Download and trash show on hover (always on touch screens).
- Removed: the project-wide server search (`searchFiles`, `src/lib/search.ts`, its test, the results list). The filter only covers the folder you are in, like Basecamp. The `unaccent` extension stays installed.
- Not done (Later): first-page picture for PDFs (needs a PDF renderer), File type chips, drag ordering ("Sort manually"), image lightbox, thumbnails on the project-home Files card, remembering the view per user, smaller thumbnails (Supabase image resizing is a paid feature, so the full image is loaded).
- Checked in the browser: page, toolbar, "+ New…" menu, empty-of-images folder view. Not yet seen with real images and PDFs, nor the break-ui pass (long names, 100 files, phone width).

## Tool cards like Basecamp (2026-12-01)

- Project home: tool cards in a 3-column grid (2 on tablet, 1 on phone), each square and clipped. The Files card is a flush 3x3 tile grid of the tool's top level (folders first, then files, newest first, max 9), images as pictures. Hover: darker outline, "Add a file" pill on the heading line (links to the Files page), trash icon bottom-right (removes the tool; re-add from "+", content stays). Touch screens show both always.
- `listRecentFiles` removed (the card now mirrors the top level, like Basecamp; a project whose files are all inside folders shows just the folders).
- Checked in the browser at desktop width with one tool. Not yet: phone width, 2+ tools in a row, break-ui (long names, 0 and 20 files).

## Files grid, list view and "+" tile (2026-12-01)

- Files grid: no block background, so a row of 1-3 files leaves no white cells; tiles overlap their borders.
- List view: 80px pictures, no white box (rows on the working space with thin dividers), the name larger; download and trash moved into a vertical "⋮" at the left of each row (hover, always on touch) with "Download" and "Put in the trash"; only the comment-count circle stays on the right.
- Project home "+" tile: click turns it into a card-sized "ADD A TOOL" square (dark round icon, name, one-line description per tool; Escape or an outside click closes). Tool descriptions are in `src/lib/tools.ts`.
- Not done: folder "N items" count in the list; folder links don't keep ?view and ?sort yet.

## Review 4 fixes (2026-12-01)

- New-folder menu stays open on a rejected name (shows the error); closes and clears only after a folder is made (`Popover closeOnSubmit`).
- Thumbnails: images over 150 KB get a 480px JPEG copy made in the browser at upload (`src/lib/thumbnail.ts`), stored under `files.thumb_key` and `file_versions.thumb_key` (migration 0011). Grid, list and home card show it (`previewKey`), older files fall back to the original. Checked: a 5.6 MB image got a 56 KB copy. **Step 22 (30-day purge) must delete `thumb_key` objects too.**
- CI now runs the real-database tests against a Postgres 16 service (creates the empty `extensions` schema first because migration 0001 uses it). Not yet run on GitHub; the Docker check could not be done locally (Docker Desktop was off).
- Comments are refused when the project's Files tool is off. Home Files card loads only 9 root files. Folder links and the breadcrumb keep ?view and ?sort. `ui/*` import `cn` from `@/lib/utils`. `search.test.ts` renamed `fold-accents.test.ts`; nav-search comment fixed. The `unaccent` extension (migration 0001) is unused for now; the migration is left as is.

## Step 13: to-do lists and to-dos (2026-12-01)

- New tables `todo_lists`, `todos`, `todo_assignees` (migration 0012, applied). Page `/projects/[id]/todos` (lists, to-do rows with assignee chips and due date, "+ New list", Filter, "Add a to-do" form in place) and `/projects/[id]/todos/[todoId]` (details and Edit). The project-home To-dos card is clickable and previews the first two lists. Creating a list or a to-do writes an `added` Activity row.
- Rules in `src/server/todos/validate.ts` (title 200, notes 5,000, real due date, assignees deduped); assignees must be project members; every action needs the To-dos tool on. Notes are plain text for now.
- Not done (on purpose): delete or trash for lists and to-dos (Later, with step 22 trash), reordering, subtasks, repeats; completing, the progress circle, the completed fold and comments are step 14.
- `Popover` focuses an element marked `data-autofocus` when it opens (autoFocus does nothing inside a closed dropdown).
- Checked in Chrome: turned the tool on, made a list with a Vietnamese name, added a to-do with an assignee, opened it. Not yet: editing in the browser, due-date entry, phone width, break-ui (long titles, many assignees, 0 and 50 to-dos). The test list and to-do remain in Test Project (no delete yet).

## To-do page like Basecamp (2026-12-01)

- `/projects/[id]/todos/[todoId]` now follows Basecamp's: breadcrumb `Project ‹ To-dos ‹ List` and an "Edit" text link in the top bar; big title, "Added by (avatar) Name on <date>", then a label column (Assigned to, Due on, Notes). Edit swaps in place: title becomes the heading input, due date is two radios (No due date / a date), Never mind and a blue Save sit in the top bar and again under the fields. `TodoPage` (client) replaces `EditTodo`; `TodoForm` has a `rows` variant for this and keeps the stacked one for "Add a to-do".
- Left out on purpose: "When done: notify", Repeat, multi-day, subtasks. Checked in Chrome: view, edit, top-bar Save. Not yet: phone width, changing the due date and notes in the browser.

## Step 14 and the list page like Basecamp (2026-12-01)

- Migration 0013 (applied): `todos.completed_at` / `completed_by_id`, new `todo_comments`. To-do list page: round checkbox completes or reopens, one-line rows with chips (notes, assignees, due date, blue comment count), a progress ring on each list, a "N completed" fold, "Add a to-do" at the top of the first list and under every list. To-do page: "Mark as complete" / "Completed. Reopen" button, "Completed by … on …", plain-text comments (5,000 characters).
- Completing writes a `completed` Activity row; reopening writes none; comments write `commented`. `CommentForm` and `CommentList` are now shared with the file page (`src/components/`); `CommentForm` takes a bound `post` action.
- Gotcha: in a Drizzle `sql` subquery on a single table, `${todos.id}` prints an unqualified `"id"` that binds to the subquery's own table. Write `"todos"."id"` by hand.
- Checked in Chrome: complete, fold, reopen, Vietnamese comment. Not yet: phone width, break-ui (long titles, many chips, 50 to-dos), the home To-dos card with a completed to-do. Left out: list/grid toggle, subtasks, notify-on-done, "..." menu. Not committed yet.
- Steps since last review: 0 of 3 (Review 5 done 2026-12-01; next review after step 18). Next: step 16.

## Step 15: My Tasks (2026-12-01)

- Page `/my-tasks` (link "My Tasks" in the bottom bar): my open to-dos across projects, grouped by project, due date first (undated last, overdue in red), list name and comment count on each row, Filter box, empty state "You don't have any tasks right now". The checkbox completes through the same `setTodoDone` as the To-dos page. `listMyTodos` skips archived projects, projects with the To-dos tool off, and projects I'm not in (Admins pass the membership rule). `memberOf` is now exported from `src/server/projects/queries.ts`; `todayDay()` in `src/lib/format.ts`.
- Real-database test added (16 tests in `tests/integration/todos.test.ts`). Checked in Chrome: list, complete from the page. Not yet: phone width, break-ui (long titles, 50 tasks), overdue colour.
- Left out (Later): "Stuff I've assigned" tab, "Emailing tasks every Monday", My Events / My Activity / My Notes. Dev server note: after a fix, Turbopack once kept serving the old build; restarting `npm run dev` cleared it.
- The test to-do "Lắp đèn chùm phòng ngủ" is now completed in the test project (checked from My Tasks).

## Step 16: Message board (2026-12-02)

- New `messages` table (migration 0014, applied). Pages `/projects/[id]/messages` (list), `/new`, and `/[messageId]` (post; `?edit=1` edits). Body is Tiptap HTML, cleaned with `sanitize-html` on every save (`src/server/messages/validate.ts`); allowed: p, br, strong, em, s, h2, h3, lists, blockquote, links (https, http, mailto; rel and target forced). Authors edit their own, Admins any. Creating writes an `added` Activity row (editing writes none). The project-home Message board card is clickable and shows the latest 3 posts.
- New dependencies: `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`, `sanitize-html` (+ types). `npm audit` flags cross-spawn and esbuild: not from these.
- Tests: `tests/unit/message-validate.test.ts`, `tests/integration/messages.test.ts` (author, other member, Admin, other project, tool off).
- Checked in Chrome: turned the tool on, posted Vietnamese text with bold, list, card, activity row, edit shows "edited". Not yet: phone width, break-ui (200-character title, long post, 50 posts), the toolbar link button (uses `window.prompt`; swap for an inline field), headings and lists on screen.
- Left out: comments (step 17), delete or trash, pinning, images in posts, mentions.
- Steps since last review: 1 of 3 (Review 5 done 2026-12-01; next review after step 18). Next: step 17.

## Step 17: message comments (2026-12-02)

- New `message_comments` table (migration 0015, applied). Plain-text comments on the post page, reusing `CommentForm` and `CommentList`; `addMessageComment` writes a `commented` Activity row; the list shows a comment count. Test added in `tests/integration/messages.test.ts` (19 database tests).
- Tool-card trash icon on project home is now the bare icon (no circle), shown on hover or focus, always on touch.
- Checked in Chrome: posted a Vietnamese comment, the box cleared. Not yet: comment count on the list, phone width, break-ui (5,000-character comment, 100 comments).
- Steps since last review: 2 of 3. Next: step 18 (Schedule events), then Review 6.

## Message Board like Basecamp (2026-12-02, branch `claude/message-board-like-basecamp`, stacked on step 17)

- Copied from Basecamp's Message Board (seen in the owner's account): toolbar `+ New message | All messages | Categories | Sort by | Filter`; Sort by Newest post, Latest comment, Alphabetically (A-Z) (`?sort=`); Categories menu filters (`?category=`) and ends with "Edit categories…" (`/messages/categories`: emoji + name, add, save, delete); a "Pinned" section; rows "emoji Category by Author · date · excerpt" with a blue comment count; empty state with an icon and a grey line; "…" menu with Copy link. Post page: author, date, category, Pin/Unpin (any member), Edit (author or Admin).
- New: `message_categories` table, `messages.category_id` (set null on delete) and `pinned_at` (migration 0016, applied; backfills the five default categories on every existing project; `createProject` seeds them). Defaults: Announcement, FYI, Heartbeat, Pitch, Question.
- Left out: draft on opening "New message", scheduled posting, "Notified N people" lines (step 21), Bookmark, Move. Category picker is a native select.
- Tests: `tests/unit/messages-sort.test.ts`, more cases in `tests/integration/messages.test.ts` (20 database tests, 82 unit tests).
- Checked in Chrome: toolbar, Categories menu, category on a post, pin and the Pinned section. Not yet: Sort menu and Filter on screen, the Edit categories page, phone width, break-ui (long category names, 50 posts).

## Step 18: Calendar (2026-12-02, branch `claude/step-18-calendar`, stacked on the Message Board branch)

- The Schedule tool is now called **Calendar** (id `schedule`, route `/projects/[id]/schedule`). New tables `events` and `event_participants` (migration 0017, applied). Dates are plain days and times plain "HH:MM" in the team's wall clock (Vietnam); `start_time` null = all day. Maths in `src/lib/calendar.ts`.
- Agenda (default): month headings, a date tile per day with events, today row highlighted ("No events today"), live Filter. Calendar view (`?view=calendar`, wide page): 6 weeks from the current week, Sunday first, weekends tinted, month starts tan, today highlighted, `<` `>` move 6 weeks. New event is a modal (name, start and end date and time, All day, "With" people chips, Notes, "Post this event" / Cancel). Event page with Edit (same modal) and Delete (two-step; hard delete, logs a `deleted` Activity row; trash comes with step 22). Any member can edit or delete. Creating logs `added`. The project-home Calendar card shows the month grid and the next two events.
- Left out: Repeat, Link, "Circle event", multi-day bars, to-do due dates on the calendar (step 19), My Events panel (step 19).
- Tests: `tests/unit/calendar.test.ts`, `tests/integration/events.test.ts` (22 database tests, 85 unit tests).
- Checked in Chrome: Agenda, New event, Calendar view with the event on today, event page, project card. Not yet: Edit and Delete clicks, All day, people chips, phone width, break-ui (200-character title, 20 events in a day, multi-day events).
- Steps since last review: 0 of 3 (Review 6 done 2026-12-02; next review after step 21).

## Several tools of one kind per project (2026-12-02, branch `claude/multi-tools`, stacked on step 18)

- A project can now hold any number of tools of one kind (two Files tools named "Drawings" and "Contracts"); the kinds are in `src/lib/tools.ts`, so a new kind (chat, card table…) is one more entry plus its own folder under `src/app/(app)/projects/[id]/<kind>/[toolId]`.
- New table `project_tools` (id, project, kind, name, position, `removed_at`). `folders`, `files`, `todo_lists`, `messages`, `message_categories` and `events` have a required `tool_id`. Migration 0018 turned each project's old tool list into tool rows (same names and order), moved all existing content under them, and re-created tools that were off but held content as removed tools. Migration 0019 made `tool_id` required and dropped `projects.tools` and `tool_names`. Both applied to the test DB; the test project's data came through (7 files, list, message, event, 5 categories).
- URLs carry the tool id: `/projects/<id>/files/<toolId>/…`, `/todos/<toolId>`, `/messages/<toolId>`, `/schedule/<toolId>`. Old links without a tool id now give "Not found" (no redirects: five-person team).
- Access: `requireTool` (pages) and `toolGate` (actions) in `src/server/access.ts`; `findTool` and `inActiveTool` in `src/server/tool-lookup.ts`. A tool of another project, the wrong kind, or removed is "not found". Actions on an existing item add `inActiveTool(...)` to their WHERE, so a removed tool is read-only until turned back on. Remove (trash icon on the card) only sets `removed_at`; content is kept.
- Customize page lists every tool (rename, On/Off) and has "Add another tool" for any kind. A second tool of a kind is named "Files 2" until renamed. Adding a Message board seeds its five default categories (`createProject` no longer does).
- Project home cards are now `ToolCard` (`projects/[id]/tool-card.tsx`), each loading only its own tool's preview. My Tasks lists to-dos from every To-dos tool that is on.
- Tests: `tests/integration/tools.test.ts` (new), and the messages, events, todos, file-comments and files-trash database tests now use tool ids and check two tools of one kind stay separate (87 unit, 26 database).
- Checked in Chrome: home with 5 tools, Customize page, added a second Files tool, renamed it "Hợp đồng" (Vietnamese), opened it empty. Fixed a hydration error (a form inside a `<p>` on the Customize page). Not yet: uploading into the second Files tool, phone width, break-ui (40-character names, 10 tools).
- Next: the design pass on a new branch with ui-ux-pro-max, emil-design-eng, design-taste-frontend, stageshow (gather buttons per tool into one menu, move Pin/Edit and category management, add missing functions), then break-ui.

## Speed pass (2026-12-02, branch `claude/speed`, stacked on multi-tools)

- Measured first: a tool page took 620-1080 ms warm even in a production build (two Supabase auth round trips of 170-530 ms each, plus sequential queries); in dev each first visit of a route also compiled for 2.6-10 s.
- `proxy.ts` and `getCurrentUser` now use `auth.getClaims()` (the token is checked locally; this project signs with an ES256 key). Deactivation is still immediate (our `users.deactivated_at` is read every request); a session revoked at Supabase lapses when its token expires (up to 1 h).
- `requireMember` is cached per request and is one join query (project + membership); `requireTool` runs the tool lookup beside it. Message board and Calendar pages load their independent queries together.
- `projects/[id]/loading.tsx` shows the notebook panel with quiet blocks at once; tool cards press down (scale .985).
- `npm run prod` = build + start on 2305 for real-speed use (dev compiles each route on first visit).
- Result, warm production build: Files 630-1080 -> 340-470 ms, To-dos 700 -> 430, Message board 640 -> 270, Calendar 680 -> 330. The rest is about 3-4 sequential database round trips (about 80 ms each to Singapore); a later step can cut the user-row lookup.
- Not run: `npm run test:db` (it writes to the production database, .env.local). The join in `requireMember` is covered by the unit test with a mocked DB and by the Chrome run above.

## Design pass 1: Calendar event page like Basecamp (2026-12-02, branch `claude/design-pass`)

- Event page now follows Basecamp's: project and calendar name in the back link, date tile beside the title, "Added by" with avatar, labelled When / With / Notes rows, "Add to my calendar" (downloads an .ics in Vietnam time; all-day events end the day after), comments under a divider, and Delete inside the "…" menu (two-step, still deletes for good until step 22).
- Event comments: new table `event_comments` (migration 0020, additive, applied to the database in .env.local, which is production for now); `addEventComment` checks membership and an active Calendar and writes an Activity row. Tests: ICS helper (unit), comments on events (database).
- Not copied yet: Bookmark, the notify list ("N people will be notified", Add/remove people, Notify me) and boosts (the rocket). Logged under Later in memory.md.
- Review 7 is due now: three steps since Review 6 (multi-tools, speed, this one).

### Review 7 (multi-tools, speed pass, Calendar event page with comments, one return link), 2026-12-02

Done with /ponytail-review and /ponytail-audit (dead code, dead files, unused exports and dependencies: none found beyond four needless exports). No Must-fix findings. Fixed all seven:

1. Tool actions now write Activity rows (added, renamed, removed, restored) in the same transaction; database test checks one row each and none for another project's tool.
2. New real-database test `tests/integration/access.test.ts` for `requireMember` and `requireTool` (member, Admin, outsider, bad id, wrong kind, removed tool, another project's tool).
3. "Add" on the Customize page is a `PendingButton` (disabled while sending), so a double click cannot add two tools. No component test (no DOM test setup); checked by reading and in the browser.
4. Four unused exports are no longer exported (`userRole`, `RenameToolState`, `ProjectInput`, `TOOL_NAME_MAX`).
5. `vault/memory.md` updated to the `project_tools` model and routes with `<toolId>`, plus the multi-tool decision.
6. The event When row never repeats dates (`whenLine`, unit tested for one-day, timed multi-day, all-day multi-day).
7. `.ics` lines fold at 75 bytes without cutting a character (`foldLine`, unit tested with Vietnamese text).

- Steps since last review: 0 of 3 (Review 7 done 2026-12-02; next review after three more steps).

## Design pass 2: the tool menu lives inside the tool, like Basecamp (2026-12-02, branch `claude/tool-card-menu`, stacked on design-pass)

- The project home is quiet again: each card is its name plus a live preview; clicking opens the tool. No icons or menus on cards (the first version of this step put a "…" on every card; the owner found the home too crowded and asked for it inside the tool, designed like Basecamp).
- Every tool page (Files, To-dos, Message board, Calendar) has a "…" at the right of its top bar. Menu: Customize tools…, Remove from project (hides the tool, content kept, then back to the project home), a divider, Copy link with a link icon. Same rows as Basecamp's tool menu (tool-specific items, divider, Copy link); the trigger greys while open; items indented so an icon can sit in the left margin.
- Rename is done on the tool's name itself: click the heading on the tool page (underlines on hover, Save / Never mind box), as the owner asked; also on Customize. Folder names inside Files are renamed from their heading too. "Edit categories…" stays in the Message board's Categories dropdown, as in Basecamp.
- Menus (all `Popover`s) now open with a 150 ms fade and slight grow from their trigger (`pop-in`, motion-safe).
- New: `components/tool-page-menu.tsx`, `removeToolAndLeave` in `server/projects/tools.ts`; `tool-menu.tsx` exports `MENU_ITEM`, `MenuDivider`, `MENU_TRIGGER`, `MENU_PANEL`, `MenuDots`; `RenameForm` split out of `RenameName`. Removed: `tool-card-menu.tsx`.
- Checked in Chrome: clean home, Calendar menu (rows, divider, grey trigger), clicking the name opens the rename box. Not checked: Remove from project (would hide the test tool), phone width, the other three tools' menus (same component).
- Steps since last review: 1 of 3.

## Design pass 3: one "+ New" button, one toolbar size (2026-12-02, branch `claude/new-button`, stacked on tool-card-menu)

- Audit (measured in Chrome): every tool page already had Basecamp's single blue "+ New ..." first in the row (New..., New list, New message, New event), but its height differed: 44 px on Files and To-dos (the Popover trigger's own 44 px minimum beat `h-9`), 36 px on Message board and Calendar; the Files sort was 44 px beside a 36 px Filter. The same classes were copied into four places.
- New `src/components/toolbar.tsx`: `TOOLBAR_NEW` (primary button: 36 px, 44 px on phones, press scale .97, hover step) and `TOOLBAR_SELECT` (sort buttons). Used by `NewMenu` (Files), `NewListMenu` (To-dos), `MessageToolbar` (New message and its sort), the Calendar's New event, and the Files sort. After the change every control in all four toolbars measures 36 px on the same line.
- Not changed: labels (they already follow Basecamp), the Filter box and view toggle (already 36 px), the order of controls.
- Not checked: phone width (44 px classes are in place but not measured), break-ui.
- Steps since last review: 2 of 3 (Review 8 after the next step).

## Design pass 4: message page menu (2026-12-02, branch `claude/message-menu`, stacked on new-button)

- The message page has one "…" in its top bar (Pin and Edit are no longer loose buttons): Edit message… and Pin / Unpin this message (each with an icon in the left margin), a divider, Copy link, Delete message. Edit and Delete are for the author and Admins; anyone on the project can pin. Matches Basecamp's menu (items, divider, Copy link, destructive last).
- New `deleteMessage` (author or Admin, only while the board is on; comments go with the message; one Activity row "deleted the message ..."). Deleting is for good with a two-step confirm, like events: messages have no trash yet, and trash for messages and events comes together in step 22 (this differs from the plan, which said "to the trash"; a trash needs a deleted_at column on messages and changes to every message query, so it was left for step 22).
- The two-step confirm is now one shared `components/delete-item.tsx` used by the event and message pages (`DeleteEvent` is a thin wrapper).
- New: `components/messages/message-menu.tsx`, `delete-message.tsx`, `components/delete-item.tsx`. Database test: author and Admin delete, another member and a removed board are refused, comments go, one Activity row.
- Checked in Chrome on a production build: menu rows, confirm text, Never mind. Not checked: pressing "Yes, delete" in the browser (real data), phone width.
- Found while testing: in dev mode (`npm run dev`) on the USB drive E:, a page can spend minutes in application code while Next compiles (the Node process stalls and stops reading database replies). A production build does not do this. Use `npm run prod` on E:, or move the repo to C:.
- Steps since last review: 3 of 3. Review 8 is due before the next step.

## Review 8 (2026-12-02, branch `claude/message-menu`, covers 9908ec8..98897b7)

Dead-code and dead-file check: no unused files; no unused dependencies. Findings and fixes:

1. Two exports left over (`RenameForm`, `longDate`): no longer exported. Fixed.
2. Unused `children` slot in `ToolPageMenu`: removed. Fixed.
3. Menus grew from top-centre: `Popover` now defaults to `origin-top-left`; the project menu and account menu (right-aligned) use `origin-top-right`. Fixed.
4. `deleteMessage` blamed "only your own" for every failure: it now looks the message up first ("That message no longer exists." vs "You can only delete your own messages."). Test extended (second delete, other member, removed board, unknown id). Fixed.
5. Stale delete confirm after closing the menu: `DeleteItem` resets itself when its menu closes. Fixed (not yet clicked through in a browser).
6. No test for `removeToolAndLeave`: database test added (hides the tool, one "removed" Activity row, redirect to project home). Fixed.

Not checked: pressing "Yes, delete" on a real message in the browser (the throwaway-message check was not run: creating data in the production database was not allowed in this session), phone width, the reset of finding 5 in a browser.
Steps since last review: 0 of 3.

## Design pass 5: project menu (2026-12-02, branch `claude/project-menu`, stacked on message-menu)

- The project "..." now uses the same parts as the tool and message menus (trigger, panel, rows, divider): Customize tools..., Trash, a divider, Copy link. Icons sit in the left margin like the other menus. The project menu's own copy of the row style is gone.
- "See items in the trash" wrapped onto two lines in the 240 px panel, so the row reads "Trash".
- Not added (no pages yet, outside the plan): project settings, Leave project, Delete project. The Trash page itself is step 22.
- Checked in Chrome on a production build (menu rows and layout, before the label was shortened). Not checked: the shortened label in a browser, clicking through to Customize and Trash, phone width.
- Steps since last review: 1 of 3.

## Design pass 6: search row stays on screen (2026-12-02, branch `claude/sticky-search`, stacked on project-menu)

- Basecamp keeps its logo, search box and Pings at the top while the page scrolls, and its panel's top bar sticks in the same row (search in the empty middle). Ours scrolled the search row away; only the panel bar stuck.
- `AppNav` header is now `fixed` from 1024 px wide (`lg:fixed`), still `absolute` below that (on a phone the search would cover the Back link and the "..."). The header ignores clicks (`pointer-events-none`); the wordmark, search and Notification take them back (`pointer-events-auto`), so the panel bar's buttons under the empty parts still work.
- Checked in Chrome on a production build at 1512 px: scrolled the project page, the search stays in the bar row, the "..." menu opens while scrolled. Not checked: 1024 px width, a tool page's Back link while scrolled, phone width.
- "Back to top" button: noted in memory.md under Later, not built.
- Steps since last review: 2 of 3.

## Fix: the "+" tile sat 8 px high (2026-12-02, branch `claude/add-tile-align`, stacked on sticky-search)

- The "+" tile's top offset was `pt-9` (36 px), but a card's heading row is `min-h-9` + `mb-2` = 44 px, so the tile sat 8 px above the cards (measured: tile 729, card 737). Now `pt-11`; measured again: both 737. The same offset places the open "Add a tool" square.
- Checked by measuring in Chrome on a production build at 1512 px. Not checked: a screenshot of it (the tab froze), the open square, phone width.
- Not counted as a design-pass step (a one-line fix). Steps since last review: 2 of 3.

## Design pass 7: hover buttons on tool cards (2026-12-02, branch `claude/card-actions`, stacked on add-tile-align)

- Like Basecamp: on hover or keyboard focus (always on touch screens) a card shows an "Add a …" button on its heading line (Upload a file, Add a list, Add a message, Add an event) and a trash icon at the bottom right.
- The add buttons open the tool with the form already open: Messages goes to `/new`; the others use `?add=1` (`Popover` and `EventDialog` got a `defaultOpen` option).
- The trash icon asks first ("Yes, remove"), then hides the tool with `setToolOn(false)` (Activity row, already tested). Customize tools turns it back on.
- Checks: lint, format, typecheck, 91 unit tests, production build. Not checked in a browser (the server was stopped for low memory).
- Steps since last review: 3 of 3. Review 9 is due before the next step.

## Review 9 (2026-12-02, branch `claude/card-actions`, covers dc198a3..49be574)

Dead-code and dead-file check: nothing unused (two script false alarms: `db/index.ts` is imported as `@/db`, `images.d.ts` is ambient). Findings and fixes:

1. `?add=1` stayed in the address, so a reload or Back reopened the form: new `ClearAddParam` removes it once the form is open (unit test for the URL helper). Fixed.
2. The Files card button said "Upload a file" but opens the New… menu: now "Add a file". Fixed.
3. `has-[details[open]]` sat on the Add link, which has no `<details>`: moved to the trash wrapper only. Fixed.

Not checked in a browser: hover states, trash confirm, the `?add=1` forms on the three pages, phone width, that Remove refuses a non-member.
Steps since last review: 0 of 3.

## Design pass 8: empty states on tool cards (2026-12-02, branch `claude/card-empty`, stacked on card-actions)

- New `CardEmpty` (tool icon, what is missing, the first step) replaces the three dashed "No … yet" boxes on the Files, To-dos and Message board cards. `PREVIEW_CARD` is now shared instead of copied four times.
- Calendar card: "No upcoming events" is now "Nothing scheduled".
- Checks: lint, format, typecheck, 92 unit tests, production build. Not checked in a browser (needs an empty tool; creating one in the production database needs the owner's OK).
- Steps since last review: 1 of 3.

## Design pass 9: pinned message is big on the Message board card (2026-12-02, branch `claude/pinned-message`, stacked on card-empty)

- Like Basecamp: a pinned post shows large (avatar, name and date, pin icon, title, three lines), then a divider, then two compact rows. No pinned post: four compact rows. Only the newest pinned post is big.
- The card loads four posts and reads the pin time and date it already had.
- Checks: lint, format, typecheck, 92 unit tests, production build. Not checked in a browser (needs a pinned message; pinning writes to the production database).
- Steps since last review: 2 of 3.
- Next: the same pass for To-dos, Files and Calendar cards, one per step, each measured against Basecamp first.

## Design pass 10: "Add a tool" list ends with Customize tools (2026-12-02, branch `claude/add-tool-customize`, stacked on pinned-message)

- The "+" tile list now ends with a divider and a "Customize tools" row (gear icon, links to the Customize page), like Basecamp.
- The heading and the Customize row stay in place; only the list of tools between them scrolls (like Basecamp).
- `TOOLS` is in Basecamp's order: Message board, To-dos, Files, Calendar (display order only; tool positions on projects are unchanged). Chat, Card Table and External link join the list when their own steps land (plan: A Customize tools, B External links, C Chat, D Card Table basic, E Card Table full; each needs migrations, asked before applying).
- Checks: lint, format, typecheck, 92 unit tests. Not checked in a browser.
- Steps since last review: 3 of 3. Review 10 is due before the next step.

## Review 10 (2026-12-02, branch `claude/add-tool-customize`, covers 704b529..51b897b)

Dead-code and dead-file check: nothing unused (same two script false alarms as Review 9). No bugs, no risks. Two small items, both fixed:

1. `PREVIEW_CARD` lives in `card-empty.tsx`, but all four previews use it: a better home is its own file (`preview-card.tsx`).
2. The pin icon in the big message has an `aria-label` but no `role="img"`, so some screen readers skip it. Fixed.

Not checked in a browser: the big pinned post (needs a pinned message), the empty cards, the fixed header and Customize row of the "+" tile, phone width.
Steps since last review: 0 of 3.

## Step B1: External links row (2026-12-02, branch `claude/external-links`, stacked on add-tool-customize)

- Walked through Basecamp first (notes in memory `basecamp-external-links.md`). New table `external_links` (migration 0021, applied to production with the owner's OK; the generated `DROP TYPE user_role` line was removed by hand: the enum is not exported from `schema.ts`, so drizzle wants to drop it, but `users.role` still uses it).
- "External links" row under the tool grid (shown only when there is a link): heading plus small "Add a link" button, one short card per link (icon, name, underlined URL; whole card opens the link in a new tab; hover shows Edit). "Add a link" and the new "External link" entry in the "+" list open a page of service tiles (Google Drive, Docs, Sheets, Slides, External Service); a tile opens the Link / Title dialog. Edit dialog also has Remove (asked twice).
- Rules in `src/server/links/validate.ts`: only http(s), a missing `https://` is added, a Google service only takes its own host (the browser's URL parser decides it, so `docs.google.com@evil.com` is refused). Actions check membership; add and delete write an Activity row; deleting is for good until step 22.
- Icons are bundled SVGs (nothing is fetched from Google). More services are one line each in `src/lib/links.ts`.
- Checks: lint, format, typecheck, 95 unit tests, 2 database tests, production build; in the browser: service page, wrong-host error, add + Activity row, hover Edit, edit dialog, remove (the page refreshes at once on a fresh server).
- Steps since last review: 1 of 3.
- Next: B2, Google links inside Docs & Files (its own table; comments on links come later).

## Fix: the whole tool card opens the tool (2026-12-02, branch `claude/card-click-area`, stacked on external-links)

- Owner report: some areas of a tool card did not open the tool. Found by testing what is under the mouse across each card: the Files tiles (positioned, after the link in the page) covered the card link, so a picture or folder tile did nothing; the hidden "Add a ..." button's wrapper was taller than the button (dead 6px strips); the rounded link corners left corner pixels.
- The card link is now above the preview (`z-[1]`, hover buttons stay at `z-10`), the button wrapper lets clicks through (`pointer-events-none`, only the button takes them), and the link corner is smaller.
- Checked in the browser: all five cards, every point is the card link, the Add button or the trash button; a click on a file picture opens Files.
- Steps since last review: 2 of 3. Review 11 is due after the next step (B2).

## Step B2: Google links in Docs & Files (2026-12-02, branch `claude/drive-links`, stacked on card-click-area)

- New table `drive_links` (migration 0022, applied to production with the owner's OK). "+ New..." has "Or link to files from... Google Drive", which opens Basecamp's "Link a Google Doc" page: title, pasted link, Doc / Sheet / Slide / Other (picks the icon), notes, "Post this". `?in=<folder>` adds the link inside a folder.
- Links show among files in grid and list (Google icon with a small link badge, name, who and when), share the Newest / Name order and the Filter box, and appear in the project page's Files card. Link page: title, who and when, big icon, "View on Google" (new tab), notes, Edit, "..." menu (Copy link, Put in the trash). Edit page reuses the form.
- Trash: a link is trashed and restored on its own, and with its folder (same shared timestamp, `trashItem` and `restoreItem` take kind `link`); the Trash page lists links. Add, trash and restore write Activity rows (subject `drive_link`).
- Only Google hosts (`docs.google.com`, `drive.google.com`) are accepted; the URL check is shared with step B1 (`parseWebUrl`).
- Left for later: comments on links, rich-text notes, Move, Copy, Archive; the form's icon follows the saved kind only (not the radio you are choosing).
- Checks: lint, format, typecheck, 97 unit tests, 10 database tests, production build; in the browser: New menu, wrong-host error, add a Sheet, grid tile, list row, link page, View on Google address, trash and restore, edit page, Files card. Not checked: 390px width. A test link "Bảng giá thiết bị" (Google Sheet) is left in Test Project.
- Steps since last review: 3 of 3. Review 11 follows.

## Review 11 (2026-12-02, branch `claude/drive-links`, covers 1830de5..c4d28c6: B1 external links, card click fix, B2 Google links)

Dead-code and dead-file check (knip plus greps): no dead files. Findings, all small:

1. **Should fix, dead code.** `parseWebUrl` (`src/server/links/validate.ts`) is exported but used only in its own file; `DriveKind` (`src/lib/links.ts`) is exported and used nowhere. `DriveLinkState.id` and the `id` that `addDriveLink` and `updateDriveLink` return are read by nothing. (`CardAction` and `CardContent` in `ui/card.tsx` are old shadcn parts, left as they are.)
2. **Should fix, missing test.** Nothing proves that a member of project A cannot change or delete a link of project B by sending A's project id with B's link id (`updateLink`, `deleteLink`, `updateDriveLink`, `trashItem` all filter on the project id, so it is refused today, but no test fails if that filter is lost).
3. **Nice to have.** The icon on the "Link a Google Doc" form stays as it was when the page opened; it does not change when a kind is picked.

Risks checked and fine: addresses are checked at write (http or https only, Google hosts for Google links, `docs.google.com@evil.com` refused) and every outgoing link carries `rel="noopener noreferrer"`; every action checks membership; add, delete, trash and restore write Activity in the same transaction; one extra query per Files page and per project home, fine for five people.
Not checked in a browser: 390px width of the new row, dialogs and pages.
Steps since last review: 0 of 3.

## Review 11 fixes (2026-12-02, branch `claude/review-11-fixes`, stacked on drive-links)

All three findings fixed, no database change:

1. Dead code removed: `parseWebUrl` is no longer exported, the unused `DriveKind` type is gone, and the Google-link actions no longer return an `id` nobody read.
2. Two new database tests prove a link of another project cannot be changed, deleted or trashed by naming this project (`links.test.ts`, `drive-links.test.ts`).
3. The icon on the Google-link form follows the chosen Doc / Sheet / Slide / Other (checked in the browser).

Checks: lint, format, typecheck, 97 unit tests, 12 database tests, production build, knip (only the old shadcn `CardAction` and `CardContent` remain).
Steps since last review: 0 of 3.

## Step C: Chat (2026-12-02, branch `claude/chat`)

- Walked through Basecamp's Chat again first (notes in memory `basecamp-walkthrough.md`). New table `chat_messages` (migration 0023, applied to production with the owner's OK). "Chat" joins the Add a tool list after Calendar (`TOOLS`, icon, card).
- Chat page: day separators, messages grouped by person (one header of avatar, name and time; one bubble per message; a new header after another person, a 10-minute pause or a new day), the latest 50 messages with an "Earlier messages" link (`?n=`, up to 500), a text-only composer at the foot of the screen with no send button (Enter sends, Shift+Enter is a new line, never while a Vietnamese letter is still being typed). Author or Admin can delete a message (asked twice, for good until step 22).
- Card: the latest 6 bubbles stacked at the bottom; empty says "No messages yet / Start chatting"; no "Add" button on its heading (as in Basecamp, so the card's Add button is now optional).
- New messages from others arrive by a refresh every 10 seconds while the tab is visible (marked shortcut in `chat-live.tsx`; move to Supabase Realtime if the team grows).
- Every message writes an Activity row (project rule), so a busy chat fills "Latest activity"; collapse consecutive chat lines in the feed if it gets noisy.
- Checks: lint, format, typecheck, 100 unit tests, 8 database tests (chat and tools), production build; in the browser: add the tool, Vietnamese message, multi-line message, grouped header, delete, composer at the bottom, no send button. Not checked: 390px width, two people chatting at once.
- Steps since last review: 1 of 3.
- Next: Step D, Card Table basic (columns, cards, move between columns; two tables).

## Step D: Card Table basic (2026-12-02, branch `claude/card-table`)

- Walked through Basecamp's Card Table first (notes in memory `basecamp-walkthrough.md`). New tables `card_columns` and `cards` (migration 0024, applied to production with the owner's OK). "Card Table" joins the Add a tool list after Chat; adding it creates Triage, "Figuring it out", "In progress", Not now and Done (owner: names don't matter, people add and edit their own).
- Board page `/projects/[id]/cards/[toolId]`: Triage row on top, the columns side by side (horizontal scroll), a "+" to add a column before Not now and Done, "Add a card" dialog (column picker, title, "Save and add another"), Filter box. Columns have a "..." menu (Add a card, 8 colours, Rename, Delete when empty and added by people). Cards and the added columns are dragged with native drag and drop (owner's choice); every card also has "Move to..." (phone and keyboard). Card page: title, who added it, Column chip with "Move along to...", Delete (asked twice).
- Project card: each column as a row with its colour and count; empty says "No cards yet / Track work by moving cards across columns", hover "Add a card".
- Every create, move to another column and delete writes Activity. Deleting a card or column is for good until step 22 (a column must be empty first).
- Checks: lint, format, typecheck, 103 unit tests, 9 database tests (cards and tools), production build; in the browser: add the tool, add cards (Vietnamese titles, add another), drag a card to another column and reorder inside one, drag a column, "Move to...", rename, card page, project card. Drag events were fired by script (the browser tool cannot do real HTML5 drags). Not checked: 390px width, a real mouse drag, two people moving cards at once.
- Fixed on the way: "Save and add another" kept the old title and Enter did not close (stale flag, now a ref); the column menu was clipped by the scroll row (row has a minimum height).
- Steps since last review: 2 of 3.
- Next: Step E, Card Table full (assignees, due date, notes, subtasks, comments, Not now and Done rails, On hold). Then the Roadmap plan, and the Admin-only permanent tool delete (own PR).

## Step E: Card Table full (2026-12-02, branch `claude/card-full`)

- Decisions (owner): one PR; rich-text notes (the Message board editor); one assignee per subtask now, several later; Not now and Done as narrow right-edge strips with their own pages like Basecamp; features first, design pass later (Basecamp project-home design details saved in memory `basecamp-walkthrough.md`).
- Migration 0025 (applied to production with the owner's OK): `card_assignees`, `card_comments`, `card_steps`; `cards.notes/due_on/on_hold/moved_at`; `card_columns.on_hold_enabled`.
- Card page: Edit form (title, people, due day, rich notes), subtasks (add, edit, tick, delete asked twice), comments, "Put on hold" and Copy link and Delete in the "..." menu. Board tile shows people, due day, subtasks n/m and comment count.
- On hold: a column's "..." menu turns it on; held cards sit last under an ON HOLD line; moving a card to another column releases it; turning the switch off releases all.
- Not now and Done: narrow strips with count and vertical name; drop a card on one to move it; clicking opens a page with a Filter box and the cards grouped by the day they were moved (new `moved_at`).
- Every update, comment, hold, subtask add and tick writes Activity.
- Checks: lint, format, typecheck, 105 unit tests, 14 database tests (cards, card details, tools), build; browser: edit form with Vietnamese notes, tile extras, subtask add and tick, comment, rails and the Done page, column menu. Not checked in the browser: dropping a card on a strip, the ON HOLD line, 390px width.
- Fixed on the way: the edit form wiped its fields after an error (React 19 resets forms; now submitKeeping).
- Steps since last review: 3 of 3. Review 12 done (see below).
- Next: Review 12 (ponytail-review and dead-code check), then the Admin-only permanent tool delete (own PR), then the Roadmap plan.

## Review 12 fixes (2026-12-02, branch `claude/review-12-fixes`)

- Review 12 covered steps C, D and E (ponytail-review plus the dead-code check; knip finds only the old shadcn `CardAction` and `CardContent`, kept for Review 13). No must-fix findings.
- Fixed: deleting a column locks it, and adding a card waits on that lock, so a card added at the same moment can no longer vanish with the column; `placeAt` puts a card last when the position is not a number; one `END_OF_COLUMN` constant instead of two copies.
- Tests: `placeAt` with NaN and Infinity; a column with a card is refused and the card survives; a deleted column takes no new card.
- Checks: lint, format, typecheck, 106 unit tests, 10 database tests (cards), build. No migration, no browser change.
- Steps since last review: 0 of 3.
- Next: the Admin-only permanent tool delete (own PR, plan already agreed), then the Roadmap plan.

## Tool delete (2026-12-02, branch `claude/tool-delete`)

- Admin-only permanent delete of a tool. `deleteTool(projectId, toolId, typedName)` in `src/server/projects/tools.ts`: `requireAdmin`, tool must belong to the project, typed name must match exactly (`nameMatches`), one transaction deletes the tool (every table cascades from `project_tools`) and writes the Activity row "deleted the tool X"; Storage files (files + versions) are removed after the commit (failures are ignored: stray files, never a half-deleted tool). Then redirects to the project home.
- UI: `delete-tool-dialog.tsx` (type-the-name dialog; trash icon on the card, Admin only) and "Delete tool…" in the tool page's "…" menu (Admin only; `tool-page-menu.tsx` is now a server wrapper over `tool-page-menu-client.tsx`). Removed `RemoveToolButton` and `removeToolAndLeave`; members hide a tool with "Turn off" in Customize tools.
- Tests: DB test (member refused, wrong/empty name, wrong project, files + version keys sent to Storage, cards and messages tools cascade, Activity row) and unit test for `nameMatches`. 107 unit tests pass. No migration.
- Not done: no item count in the dialog (says "everything in it"). Browser check on a throwaway tool waits for the owner's OK (production data).
- Steps since last review: 1 of 3.

## Review 12, second pass (2026-12-03, branch `claude/card-full`, same range: C Chat, D Card Table basic, E Card Table full)

Ran `/ponytail-review` and a dead-code check (knip: only the old shadcn `CardAction` and `CardContent`; no dead files). Fixed:

1. Ticking a subtask twice (two tabs, a double click) rewrote the finish time and logged "completed" twice. Ticking now touches only an open step (same rule as `setTodoDone`). Test ticks twice and expects one Activity row and the same time.
2. A chat Activity row held the first 80 characters of the message, so a deleted message stayed readable in the feed. The row now says only "wrote in <tool>". Test checks the feed never holds the text. Rows already in production keep their old text (cleaning them is a data change, not done).
3. `allMembers` was copied in the cards and to-dos actions: now one `src/server/members.ts`.

Skipped, with reason: chat polling refreshes the layout every 10 seconds per open tab (marked `shortcut:`, fine for five people; Supabase Realtime later).
Not checked: phone width, a real mouse drag onto the Not now and Done strips, the ON HOLD line, two people editing at once.
Checks: lint, format, typecheck, 105 unit tests, 52 database tests.
Not a new step: the count stays as set by the tool delete entry above (1 of 3).

## Tool delete cleanup (2026-12-03, branch `claude/tool-delete-cleanup`, off main)

- Found when re-checking the merged tool delete: thumbnail copies (`thumb_key` of files and of older versions) were not removed from Storage, and a tool switched off could not be deleted because Delete was only on the card and the tool page. Both fixed: the thumbnail keys are sent to Storage too, and every row of Customize tools has an Admin-only "Delete…" that opens the same type-the-name dialog (`delete-tool-link.tsx`).
- Test: the tool delete database test now has thumbnails on a file and an older version and expects all four keys to reach Storage. 107 unit tests, 53 database tests.
- Left as it was: Storage failures are still ignored (stray files only) and the deletes still go one request each; fine for five people. Browser check on a throwaway tool still waits for the owner's OK (production data).
- Steps since last review: 1 of 3 (a fix to the last step, not a new step).

## Roadmap step 1: Objectives (2026-12-03, branch `claude/roadmap-objectives`, off main)

- New tool kind "Roadmap" (after Card Table in Add a tool; icon Target). Migration 0026 (applied to production with the owner's OK): `objectives` and `key_results`, both cascade from `project_tools`, so the permanent tool delete covers them. Page `/projects/[id]/roadmap/[toolId]`: an Objectives tab (Timeline tab shown greyed, comes in step 2), "+ New objective", Filter box, objective cards (status chip, owner, dates, description, progress bar "n of m done") with their key results (status dropdown on the row, owner, dates, effort S/M/L, "..." menu: Edit, Move up, Move down, Delete asked twice), "Add a key result" under each. One dialog serves both; a refused save keeps what was typed.
- Five shared statuses (Not started, On track, At risk, Blocked, Done) in `src/lib/roadmap.ts`; progress is done key results over all (automatic from linked items comes in step 3). Any member can create and edit; owners must be members. Activity rows: objective and key result added and deleted, and a key result reaching Done (once). Editing and moving write none. Deleting is for good until step 22.
- Project card: top 3 objectives with a status dot and a bar; empty "No objectives yet / Set goals and track them here"; hover "Add an objective" opens the page with the dialog open (`?add=1`).
- `src/server/members.ts` (shared `allMembers`) is the same file as on `claude/card-full`; identical content, so the two merge cleanly.
- Tests: `tests/unit/roadmap.test.ts` (statuses, progress, validation), `tests/integration/roadmap.test.ts` (members only, other project and other tool refused, owner must be a member, Done logged once, ordering, cascade, removed tool). 111 unit tests, 54 database tests.
- Checked in Chrome on a production build (screenshots time out in this tab, so by page text and element tree): the `?add=1` link opens the dialog, a Vietnamese objective with status, owner and dates saves, a key result with end before start is refused with the message and keeps the fields, a valid one saves, setting it to Done shows "1 of 1 done" and writes the feed rows, the project card shows the objective. Not checked: phone width, Move up and down and the delete clicks in the browser, Edit dialogs, break-ui (long titles, 20 key results).
- Test data left in Test Project: a Roadmap tool with one objective and one key result. Delete it from the tool's "..." menu (Admin, type the name).
- Left out (Later): comments, quarters, owner or effort roll-ups, exports, notifications, drag ordering, the year on date labels ("Wed 20 Jan").
- Steps since last review: 2 of 3. Next: Roadmap step 2 (Timeline), then Review 13.

## Roadmap step 2: Timeline (2026-12-03, branch `claude/roadmap-timeline`, stacked on `claude/roadmap-objectives`)

- The Roadmap page now has two real tabs, Objectives and Timeline (`?view=timeline`, `roadmap-tabs.tsx`). The Timeline is a read-only Gantt of the same dates, no migration, no new query, no Activity rows: objectives and their key results down a pinned left column, bars on a fixed 10 px a day scale (month headings, week lines, a red today line), horizontal scroll, bars coloured by status, Done dimmed with a check, dashed bar for an objective with no dates that borrows the span of its key results, a diamond for an item with one date, a "No dates yet" list with "Add dates" links, every bar a link to its row on the Objectives tab (`#o-id`, `#k-id`). Each bar has a text label with status and dates.
- Date maths in `src/lib/roadmap-timeline.ts` (range with a week of air and at least four weeks, bar place and width, month bands across a year boundary); `daysBetween` is now exported from `src/lib/calendar.ts`. Date labels on the Objectives tab now carry the year (`formatDueYear`).
- Tests: `tests/unit/roadmap-timeline.test.ts`. 116 unit tests, 54 database tests (unchanged).
- Checked in Chrome on a production build, by reading the page (screenshots time out in this tab): 4 objectives added (a 120-character Vietnamese title across the year end, one with no dates whose key result has dates, one with nothing, one with a one-date key result); every bar's left and width matched the maths (for example 10 Dec at 140 px, 42 days at 420 px, the 10 Jan marker centred), month bands Nov to Feb, the undated item in its list, the tabs. Not checked: how it looks (no screenshot), phone width and the pinned label column while scrolling, keyboard focus on a bar, a roadmap longer than two years.
- Test data left in Test Project's Roadmap: 4 objectives and 3 key results (delete the tool from its "..." menu as Admin, or each item from its menu).
- Left out (Later): drag to reschedule, dependencies, zoom, a "jump to today" button, export, quarters.
- Steps since last review: 3 of 3. Review 13 is due before step 3 (Links).

## Review 13 (2026-12-03, branch `claude/roadmap-timeline`, covers 65e97ed..HEAD: tool delete and its cleanup, Roadmap step 1 Objectives, Roadmap step 2 Timeline)

Ran `/ponytail-review` and a dead-code check (knip: only the old shadcn `CardAction` and `CardContent`; no dead files). Fixed:

1. A mistyped year (`0202-12-10`) would stretch the Timeline over 1,800 years (about 22,000 month boxes, a chart 6.6 million pixels wide). Roadmap dates now accept only 2000 to 2100 (`yearOk` in `src/lib/roadmap.ts`, used by the validator). To-do and Calendar dates keep their old rule.
2. New database test: every foreign key that points at `project_tools` must be ON DELETE CASCADE, so a future tool kind cannot be undeletable.
3. Tool delete now removes Storage files in groups of 1,000 per request (`deleteObjects`, `chunk` in `src/lib/chunk.ts`) instead of one request per file.
4. Roadmap actions: one `shift` for moving objectives and key results, one `logDone` for "reached Done", one `ownerError` for the owner check (about 30 lines fewer).

Skipped: nothing. Not checked: how the Timeline looks (screenshots time out), phone width, the pinned label column while scrolling.
Checks: lint, format, typecheck, 119 unit tests, 55 database tests.
Steps since last review: 0 of 3. PR order: card-full, then Objectives, then Timeline. Next: Roadmap step 3 (Links), after the two ideas the owner raised (see below).

## Roadmap on the project front page: wide card with timeline and status pie (2026-12-03, branch `claude/roadmap-front-page`, stacked on `claude/roadmap-timeline`)

- The Roadmap card on the project home is now two cards wide (`sm:col-span-2`, one column full width and taller on a phone). Left: a small read-only timeline of the first 5 dated rows (objectives, each followed by its key results; undated ones skipped; dashed bar for an objective that borrows its key results' span; a diamond for a one-date item; month headings; red today line), positions as percentages of the shown range so it never scrolls. Right: a donut of the objectives by status with a legend (count and whole-number percent, all five statuses, adding up to 100). Empty states: "No objectives yet", and "Add dates to see the timeline" when nothing has dates. The whole card is still one link to the Roadmap; hover "Add an objective" and the Admin trash icon are unchanged. Owner's choice: the wide Roadmap card itself, not a separate Timeline tool.
- New: `statusShares` in `src/lib/roadmap.ts` (largest-remainder rounding), `status-pie.tsx` (plain SVG, no chart library), `ROADMAP_CARD` sizing in `roadmap-preview.tsx`; `CardEmpty` takes a `className`. `listObjectives` lost its unused `limit` argument (the card now needs all objectives for the pie). No migration.
- Test: `statusShares` (all five statuses, adds up to 100, empty). 120 unit tests, 55 database tests.
- Checked in Chrome on a production build, by measuring the page (no screenshots): the Roadmap card is 663 px wide beside 320 px cards (exactly two cards plus the gap), pie label and arcs 50 / 25 / 25 for 2 not started, 1 on track, 1 at risk, legend text, mini-timeline bars at the expected percentages (for example 10 Dec at 15.9%, 42 days at 47.7%), month bands, today line at 8.52%. Not checked: how it looks, phone width and stacking, a project with two Roadmap tools, a long list of rows being cut at five.
- Left out: clicking a pie slice to filter, the pie on the Objectives tab (owner did not ask), a separate Timeline tool.
- Steps since last review: 1 of 3.

## Roadmap step 3: Links (2026-12-03, branch `claude/roadmap-links`, stacked on `claude/roadmap-front-page`)

- A key result can be linked to to-dos, Card Table cards and Calendar events of the same project. Migration 0027 (applied to production with the owner's OK): `roadmap_links` (exactly one of `todo_id`, `card_id`, `event_id`, enforced by a check; each target has a real foreign key with ON DELETE CASCADE, so deleting a to-do, card or event removes its link; one link per key result and item; cascades from the key result and from `project_tools`, so the tool delete covers it).
- Progress is automatic: a to-do is done when completed, a card when it sits in the Done column, an event once its last day has passed. A key result's progress is done links over all links; with no links it is 100% when its status is Done, else 0%. An objective's bar is the average of its key results, and its text reads "58% · 2 of 5 key results done" (the x of y part still counts key results by status). The status is never changed automatically.
- UI: link chips under a key result's title (kind or a check when done, title, opens the item's own page); "Links…" in the key result "..." menu opens a dialog with the current links (remove button each) and a picker (To-do, Card or Event, search by name ignoring accents, up to 20 results, Add).
- Server (`src/server/roadmap/actions.ts`): `searchLinkTargets`, `addLink`, `removeLink`; members only; the item and the key result must be in this project and in tools that are on; a duplicate is refused; adding writes one "linked" Activity row, removing writes none. `listObjectives(projectId, toolId)` now returns each key result's links (three extra queries).
- Tests: unit (`keyResultShare`, `progress` with links, `isEventDone`), database (links to each kind, foreign and unknown items refused, once each, done flags, search, cascade on delete, remove, stranger and removed tool refused, one Activity row each). 123 unit tests, 56 database tests.
- Checked in Chrome on a production build, by reading the page: linked a to-do, a card and an event from Test Project; chips and their addresses are right; the objective shows 33% (1 of 3 done, the past event); "lap den chum" finds "Lắp đèn chùm". Not checked: finishing a to-do or moving a card to Done in the browser (the database test covers it), how it looks, phone width, a key result with many links.
- Test data left in Test Project: 3 links on "Buổi huấn luyện 1" (a to-do, a card and an event).
- Left out (Later): linking files and messages, automatic status changes or a hint when all links are done, linking an objective directly, links shown on the to-do, card and event pages.
- Steps since last review: 2 of 3.

## Check-ins step 1: questions (2026-12-03, branch `claude/check-ins`, off main)

- Walked through Basecamp's Automatic Check-ins first (notes in memory `basecamp-check-ins.md`; Basecamp was read-only, so answers and replies were not seen). New tool kind "Check-ins" (after Roadmap in Add a tool; icon MessageCircleQuestion). Migration 0028 (applied to production with the owner's OK): `checkin_questions` (text, frequency daily / weekly / biweekly / monthly, weekdays 0 = Sunday to 6, `at_time` "HH:MM" in Vietnam time, `start_on` anchor for every other week, `paused_at`) and `checkin_askees`; both cascade from `project_tools`, so the tool delete and its cascade test cover them. The answers table is not created yet: it comes with step 2 (a small change from the plan, which had all three tables in one migration).
- Page `/projects/[id]/checkins/[toolId]`: "+ New question" opens a dialog laid out like Basecamp's (question, how often with day chips for daily or a weekday for the others, 9:00am / 4:30pm / your own time, who to ask) and a list of questions with the schedule in words ("Every weekday at 9:00am", "Every other Friday at 9:00am", "On the first Wednesday of each month at 9:00am"), who is asked, a Paused tag, and a "..." menu (Edit, Pause or Resume asking, Delete asked twice, for good until step 22). The project card lists the first questions with their schedule; empty says "No questions yet / Ask your team a recurring question"; hover "Add a question" opens the dialog (`?add=1`).
- Rules: any member can ask or edit; the people asked must be members and at least one; a daily question needs a day, the others one weekday; a bad time is refused. Adding writes one "asked the check-in question" Activity row, deleting one more; editing and pausing write none. Changing how often resets the every-other-week anchor to today.
- Found by the unit test: a missing weekday was read as 0 (Sunday); the validator now treats an empty value as missing.
- Tests: `tests/unit/checkins.test.ts` (schedule wording, question validation), `tests/integration/checkins.test.ts` (members only, another project's tool, people not on the project, edit, pause, delete, Activity, stranger, removed tool). 126 unit tests, 57 database tests.
- Checked in Chrome on a production build, by reading the page: added the tool, the card and its empty state, "Add a question" opened the dialog and cleared `?add=1`, day chips hide for a weekly question, a Vietnamese weekly question on Friday at 4:30pm saved and reads "Every Friday at 4:30pm", Edit reopens with the same values, card and feed show it. Not checked: pause and delete clicks, the daily day chips and custom time in the browser, how it looks, phone width.
- Test data left in Test Project: a Check-ins tool with one question.
- Left out (Later): answering and the question page with answers (step 2), emails and notifications (step 21), rich-text answers, replies, a Bookmark button.
- Steps since last review: 3 of 3. Review 14 is due before step 2 (answers).

## Check-ins step 2: answers (2026-12-03, branch `claude/check-ins-answers`, stacked on `claude/check-ins`)

- Done before Review 14 at the owner's request ("do step 2 before the review"). This overrides the "review after every 3 steps" rule once: Review 14 now covers four steps (Roadmap on the front page, Roadmap Links, Check-ins step 1, Check-ins step 2) and must run before anything new starts.
- Migration 0029 (applied to production with the owner's OK): `checkin_answers` (question, user, `for_date`, body; one answer per person per asking; cascades from the question and the tool). Plain-text answers, 5,000 characters (`parseComment`), like comments.
- When is a question open? No background job: `latestAsking` in `src/lib/checkins.ts` finds the last scheduled time that has passed in Vietnam time and came after the question was set up (daily on its days, weekly, every other week counted 14 days from the first matching weekday, monthly on the first such weekday of the month). Only that latest asking can be answered; a missed one stays the latest until the next. The viewer has it open when they are asked, the question is not paused, and they have not answered it. `isAskingDay`, `latestAsking`, `zoneParts` (in `format.ts`).
- Tool page: each question links to its page, shows "n of m answered" for the latest asking, an amber "Waiting for your answer" tag, and a banner "You have N check-ins to answer". Question page `/checkins/[toolId]/q/[questionId]`: the answer form when open (reuses `CommentForm`, now with `label` and `button` props), "Still waiting on" the people who have not answered, and every answer by day, newest first (avatar, name, time, text). Project card: an amber "N waiting for your answer" line.
- `answerQuestion` (`src/server/checkins/actions.ts`): members only, the question in this project and its tool on, the person must be asked, not paused, something due, once per asking ("You already answered this one."); writes one "answered" Activity row.
- Tests: unit (`isAskingDay` for daily, every other week and monthly; `latestAsking` for before and after the time, a Saturday, set up after the time, weekly with nothing due yet, a missed asking), database (open flag, answer once, refused for another project / not asked / paused / not yet due / removed tool / stranger, answers grouped by day, who is still waiting, one Activity row per answer, deleting the question deletes its answers). 128 unit tests, 58 database tests.
- Checked in Chrome on a production build, by reading the page: the question list links to the question page; a question that is not due shows no answer form and "No answers yet". **Not checked in the browser: posting an answer, the banner and tag, the card line.** To see them a question must already be due, and a brand-new question only becomes due after its next scheduled time; the database test covers the whole flow. (A direct SQL row for a due test question was refused by the auto-mode safety check and not worked around; the owner can add one by hand or wait for the Friday 4:30pm question.)
- Left out (Later): emails and notifications (step 21), rich-text answers, replies, editing or deleting an answer, a feed of answers on the front page.
- Steps since last review: 4 of 3 (owner's decision). Review 14 next.

## Review 14 and its fixes (2026-12-03, branch `claude/review-14-fixes`, off `claude/check-ins-answers`)

- Review 14 covered the Roadmap front-page card, Roadmap Links, Check-ins steps 1 and 2. No must-fix. Fixed all findings:
  1. Deactivated people are no longer counted or waited on in "n of m answered" and "Still waiting on" (their old answers stay).
  2. Resuming a paused question no longer reopens missed askings: migration 0030 adds `checkin_questions.resumed_at` (applied with the owner's OK); `latestAsking` starts from `resumedAt ?? createdAt`.
  3. Tests for the every-other-week anchor reset on a frequency change, replacing the people asked, deactivated askees, pause then resume.
  4. `ROADMAP_CARD` no longer exported (knip).
- 129 unit tests, 58 database tests. Steps since last review: 0.

## Tool-card redesign, step 0: project home hang (2026-12-03, branch `claude/redesign-step-0`, off `claude/review-14-fixes`)

- The redesign of every tool card and page starts (owner: "do the redesign", Basecamp walkthrough plus the design skills). Plan agreed: one page frame, chat bubbles right for the viewer, a new Roadmap Objectives and Timeline, new cards on the home, then Files, Calendar and Cards. Files default order: **oldest first** (owner, 2026-12-03), on the home card and on the Files page.
- Found while looking at the pages: the project home loaded once and then hung on every later request (and one database test had hit "statement timeout" earlier). Cause: `postgres.js` pipelines a second query onto a busy connection by default, and Supabase's pooler never answers it, so any page with more queries than connections never finishes. The home runs 25+ queries. Fix: `max_pipeline: 1` in `src/db/index.ts`. Measured: 30 queries on 10 connections hang with the default, 260 ms with the fix; the home now loads 5 times in a row in 0.5-0.9 s.
- `PRODUCT.md` added at the project root for the Impeccable design skill (product truth only, from this vault; the owner can correct it). Not committed: the design tool's files are git-ignored.
- 129 unit tests, 58 database tests, lint, format and build pass. Steps since last review: 1 of 3.

## Tool-card redesign, step 1: shared page shell and rows (2026-12-03, branch `claude/redesign-step-1`, off `claude/redesign-step-0`)

- New `ToolPage` (`src/components/tool-page.tsx`): panel, back link, "..." menu, the tool's name, one toolbar row, then the content; the spacing lives only there (title 32px under the bar, toolbar 20px under the title, content 24px under the toolbar). New `row.ts`: `ROW_LIST`, `ROW`, `ROW_LINK` (hairline rows with a soft hover tint, no boxes).
- Moved onto them: Messages, To-dos and Check-ins. Check-ins rows are no longer boxed cards: question and schedule on the left; "Waiting for your answer" tag, "n of m answered" and the asked people's avatars on the right; the whole row opens the question. The New question button now lives in the toolbar (a `QuestionsProvider` holds the dialog so the button and the row menu both open it; `?add=1` still opens it). Chat, Roadmap, Files, Calendar and Card Table adopt `ToolPage` in their own steps.
- Checked in Chrome on a production build, by reading the page and screenshots: all three pages put title, toolbar and content at the same heights; New question, Edit and `?add=1` open the dialog. 129 unit tests, 58 database tests, lint, format, build pass; knip lists only the old shadcn items.
- **Owner's notes for later steps (2026-12-03):** (a) the vertical gap between the tool cards on the project home is too big, and so is the gap from each card's title to its card (step 4); (b) the Card Table tool card on the home and the Card Table page are far from Basecamp and look silly (steps 4 and 5: Basecamp's card is vertical coloured column strips with counts and the name written vertically; its page has a Triage row, tinted columns with a coloured top, "Not now" and "Done" rails; see the 2 Dec walkthrough).
- Steps since last review: 2 of 3.

## Tool-card redesign, step 2: Chat bubbles and Files order (2026-12-03, branch `claude/redesign-step-2`, off `claude/redesign-step-1`)

- Chat (page and home card), copied from Basecamp's chat seen live: the name and time sit inside the first bubble of a person's run; other people on the left with their avatar and a warm grey bubble; **the viewer on the right** with a pale blue bubble, "time You" in the header and their avatar on the right; a hairline day separator; no tails. The Chat page now uses `ToolPage` (new optional `footer` keeps the composer at the foot). Left (other people's) bubbles checked only on a copy of a bubble in the browser, because the test project has one person; reactions and quoted replies are not built (Later).
- Files default order is **oldest first** (the order added), on the Files page (Sort menu: Oldest first, Newest first, Name A-Z; `?sort=` only when not the default) and on the home card (once more than 9 exist, the newest 9 are kept, shown oldest first). Checked in Chrome: images first, the newer Google Sheet link last, on both.
- 129 unit tests, 58 database tests, lint, format, build pass. Steps since last review: 3 of 3: **Review 15 is due before step 3 (Roadmap)**.

## Review 15 and its fixes (2026-12-03, branch `claude/review-15-fixes`, off `claude/redesign-step-2`)

- Review 15 covered redesign steps 0 to 2 (database pipeline fix, `ToolPage` and rows, Chat bubbles, Files oldest first). No must-fix. Fixed all findings:
  1. A database test (`tests/integration/db-pool.test.ts`) fires 30 queries at once; it passes with `max_pipeline: 1` and times out without it (checked both ways).
  2. One helper, `orderEntries` in `src/lib/files-order.ts`, orders files and Google links for both the Files page and the home card; 6 unit tests (oldest, newest, name, keep-newest-N, keep 0, ties, file-or-link).
  3. A Check-ins row tints on hover like the other lists (`ROW_HOVER` in `row.ts`).
  4. `ToolPage`'s `wide` prop stays (Roadmap and Card Table need it); its comment says so.
  5. The two chat bubble colours live in `src/components/chat/bubble.ts`.
  6. `PRODUCT.md` stays in the repo; its stale "Open decisions" now says "Decisions".
- Also: lighter lines between the tiles of the Files home card (owner's note).
- 135 unit tests, 59 database tests, lint, format, build pass; knip lists only the old shadcn items. Steps since last review: 0.

## Tool-card redesign, step 3a: Roadmap Objectives (2026-12-03, branch `claude/redesign-step-3a`, off `claude/review-15-fixes`)

- Owner chose **option A all the way** after seeing mockups (Impeccable, static HTML in the scratchpad): the panel is **1216px on every page** (`PageFrame` 76rem, was 68rem); the project home becomes a uniform grid of 368px cards with 16px / 20px gaps and a 30px title row, the Card Table card as Basecamp's vertical coloured strips, the Roadmap card two columns wide with a bigger donut ("31% complete" in the middle, legend only of statuses in use); the Roadmap Timeline as a wide Gantt (sticky labels, soft status fills, progress inside bars, today pill, zoom). The home changes are step 4; the Timeline is 3b; the home Roadmap card is 3c.
- 3a (this step): the Objectives view on `ToolPage`: a toolbar with an Objectives | Timeline switch, New objective, Filter and Collapse all; no boxes. Each objective is a group: fold chevron, title (with description under it), status pill with its own icon, owner and dates, progress meter and "n% · done of total", "..." menu. Each key result is a hairline row: status icon (click it to pick a status: the old always-visible dropdown is gone), status name, owner and dates, its own progress, "n linked" (opens a list of the linked items, with "Manage links..."), "..." menu (Edit, Links, Move up/down, Delete). Menus show on hover; on a touch screen they always show; narrow screens wrap the row.
- New: five status icons (a shape each, never colour alone), status colour tokens `--s-*` (soft fill) and `--d-*` (deep ink) in `globals.css`, `RoadmapProvider` (dialogs, fold state, errors, shared with the coming Timeline), `dayLabel` and `datesText` (short dates). Removed: `RoadmapTabs`, `StatusChip`.
- Checked in Chrome on a production build: the page matches the mockup; the status picker changed a key result's status (set back to Blocked after); Collapse all and Expand all work; Messages on the wider panel looks right. Not checked: phone width; New/Edit dialogs after the move (the dialog code is unchanged, wiring only).
- 138 unit tests, 59 database tests, lint, format, build pass. Steps since last review: 1 of 3.

## Tool-card redesign, step 3b: Roadmap Timeline (2026-12-03, branch `claude/redesign-step-3b`, off 3a)

- The Timeline is a Gantt that fills the panel: a pinned 300px name column, a day scale that stretches to the panel width (no more fixed 10px a day), Week | Month | Quarter zoom (scrolls sideways when zoomed in), a Today button, weekly lines, and a red "Today · 3 Dec" line and pill.
- Bars: soft status colour with a darker progress part; key results slimmer than objectives; objectives without dates borrow their key results' span (dashed outline); a one-date item is a diamond; the name sits inside the bar when it fits, else beside it (right, then left). Hover or focus shows a card (status, dates, progress, linked count, owner); click a bar or a name to open the Edit dialog. "Not scheduled" rows have an "Add dates" button that opens the same dialog.
- Code: `chartPx`, `placeLabel`, `mondays`, `ZOOMS` in `lib/roadmap-timeline.ts` (`PX_PER_DAY` removed), `TimelineControls` in `roadmap-context.tsx`. Page toolbar carries the switch, New objective and the zoom.
- Checked in Chrome (production build): fit-to-width, Week and Quarter zoom, hover card, Edit dialog. Not checked: phone width; bars cannot be dragged (a `shortcut:` comment says so).
- 140 unit tests, lint, build pass. Steps since last review: 2 of 3.

## Tool-card redesign, step 3c: Roadmap home card (2026-12-03, branch `claude/redesign-step-3c`, off 3b)

- The card (still two columns wide) has the same soft status bars as the Timeline with a darker progress part, a status icon on each row name, a wider name column (8rem), short month labels (tiny months hidden), a today line with a dot, and "+N more" past five rows.
- The donut is bigger and thinner with the overall percent complete in the middle (`overallShare`: average of the objectives' progress), a legend of only the statuses in use (icon, name, count), and "N objectives · M key results" under it. The legend's zero rows are gone.
- Removed the now-unused `dot` and `stroke` class fields of `STATUSES`.
- Checked in Chrome on the project home (data present). Not checked: empty card, phone width.
- 141 unit tests, 59 database tests, lint, format, build pass. Steps since last review: 3 of 3, so Review 16 (3a to 3c) is next.

## Review 16 fixes (2026-12-03, branch `claude/review-16-fixes`)

- Fixed: dead `formatDueYear`, Collapse all label, tiny donut slice, Today pill, list hover from `ROW_HOVER`, needless `useMemo`.
- Timeline: whole-row hover tint, bar outline, a date guide that follows the mouse; legend and long empty-state text removed.
- Home Roadmap card: kept the name-column layout; short month labels, even weekly grid lines only, rows stretch to fill the card height. A rewrite with names beside the bars was tried and dropped (owner preferred the earlier one).

## Tool-card redesign, step 4: project home (2026-12-03, branch `claude/redesign-step-4`, off review-16-fixes)

- Gaps 16px sideways, 20px down; title rows 30px, 6px under; + tile cell `pt-9`; + tile border darkens on hover.
- Card Table card: vertical strips (colour bar on top, count, name written downward, up to 3 mini cards), up to 6 columns.
- Checked in Chrome at desktop width. Not checked: phone width, the + tile opened, an empty Card Table. Steps since last review: 1 of 3.

## Tool-card redesign, step 5a: Card Table (2026-12-03, branch `claude/redesign-step-5a`, off step-4)

- Checked against Basecamp's Card Table: Triage is a full-width band on top with "Not now" as a strip at its right; the columns share the row equally; "Done" is a full-height strip at the far right; + after the last column.
- Board: grid (`1fr` + 3rem rail), columns `flex-1`, wide panel via `ToolPage wide`. Column and rail tops are a colour bar (`bar` in `COLUMN_COLORS`) instead of an accent border (hook findings in `board.tsx` gone). Rails read flat on a phone.
- Home card: Triage band (name, count, up to 3 mini cards) over the column strips.
- Skipped: "Watching" avatars (no such data). The card and column pages still use `look.top` (step 5b).
- Checked in Chrome at desktop width. Not checked: phone width, a board with many columns. Steps since last review: 2 of 3.

## Card Table follow-ups (2026-12-03, branch `claude/redesign-step-5a`)

- Home card: numbers only (no mini cards); Triage band shows name and count.
- Smoother drag, cards and columns: pointer events instead of the browser's drag. The dragged item is lifted (shadow, slight tilt) and follows the pointer, the others slide aside live (FLIP, 160ms), it settles into its slot on drop and saves in the background; Esc cancels. Pure helpers `slotIndex`, `moveCardIn`, `moveColumnIn` in `lib/cards.ts` with `tests/unit/cards-drag.test.ts`. No new dependency.
- Mouse and pen only; touch still uses "Move to…" (marked `shortcut:`), no auto-scroll while dragging.
- Checked in Chrome: card to another column and back, column swap and back, a plain click still opens the card, order kept after reload. Not checked: dragging into Not now or Done, Triage row, many columns, phone width.

## Tool-card redesign, step 5b: Calendar, card and column pages (2026-12-03, branch `claude/redesign-step-5b`, off step-5a)

- Compared Basecamp's Docs & Files, Calendar and card page with ours. Files: already the same (tiles, sort, filter, grid/list); no change. Card page: same structure; no change.
- Calendar: opens on the six-week grid (Agenda is `?view=agenda`, was the other way round); built on `ToolPage` (`wide` for the grid); event chips show the time, the title and up to 4 assignee avatars.
- Card page and column page: the coloured top is a bar (`bar`) like on the board, no accent border (last hook findings in the cards code).
- Skipped on purpose: the "Docs | File type" chips of Basecamp's Files (a new filter; the owner was asked and did not take it).
- Checked in Chrome at desktop width: Calendar, Agenda, card page. Not checked: the column page with cards, phone width, an event on several days. Steps since last review: 3 of 3, so Review 17 (steps 4, 5a, 5b) is next.

## Review 17 fixes (2026-12-03, branch `claude/work`, off main)

Review 17 covered steps 4, 5a and 5b (cards drag, Card Table page and home card, Calendar grid, card and column pages) with a business logic and features check. Server actions (membership, Activity, index rules) were fine. Fixed:

1. Releasing a card over empty space after crossing Done or Not now moved it there. New pure `dropTarget` in `lib/cards.ts` (a strip is forgotten when the pointer leaves it); tests added. Checked in Chrome with real pointer events.
2. Dead `top` and `left` colour fields removed from `COLUMN_COLORS`.
3. The slide animation saves positions from the board's corner, so scrolling mid-drag no longer makes cards jump.
4. Unused shadcn `CardAction` and `CardContent` removed (knip is clean).
5. Left as is, marked `shortcut:` in `board.tsx`: a refresh landing in the middle of a drag.

Checks: lint, format, typecheck, unit tests, knip, build. Not checked: `test:db` (no server change), phone width, touch. Steps since last review: 0 of 3.
Branches: only `main` and `backup/main-before-rewrite`, plus `claude/work` while a PR is open; the owner merges it.

## Tool-card redesign, step 6: phone width and consistency (2026-12-03, branch `claude/work`, off main)

- Looked at every tool page at 390px. Fine as they were: project home, Files, To-dos, Message board, Chat, Check-ins, Roadmap Objectives, Card Table (columns scroll sideways, Done below).
- Roadmap Timeline: the pinned names column is 136px under 600px wide (300px above), so the chart has room. The width is read with `offsetWidth`: with `clientWidth` a scrollbar appearing and disappearing made the chart resize forever.
- Calendar grid: no 44rem minimum on phones; seven columns fit, events are small dots, "Today" and the month-start label are short. Desktop unchanged.
- Consistency: the line under a page title is the same everywhere (`mt-2 text-sm text-muted-foreground`) on Trash, Tools, New link, Categories, File and Link pages. Titles and back links were already the same.
- Checked in Chrome (390px frames): Calendar, Timeline, Trash. Not checked: a real phone or touch, the other changed pages at 390px. Steps since last review: 1 of 3.

## Redesign list, step A: motion foundation (2026-12-03, branch `claude/work`, off main)

Owner's list (2026-12-03): drag home cards (1), same smooth menus everywhere (2), native Docs (3), one status design (4), drag Timeline rows (5), Gantt scrollbar (6), smoother effects everywhere (7), Google Meet, YouTube and GameVui.vn links (8), To-dos grid view (later). This step is 2 and 7.

- `globals.css`: one curve and the durations as variables (`--ease-out`, `--dur-menu-in` 180ms, `--dur-menu-out` 120ms, `--dur-dialog-in` 220ms, `--dur-dialog-out` 140ms, `--dur-fold` 220ms). Change the speed there. All of it is off under reduced motion.
- Menus: the shared `Popover` grows in (180ms) and fades out (120ms) on trigger click, outside click, Escape and after a link or form inside. Closes on `animationend` with a safety timer. One item look for every menu (`MENU_ITEM` with a gutter, new `MENU_ROW` without), one panel padding (`p-1.5`); the bottom bar menu opens upward from its bottom edge.
- Dialogs: one CSS rule for all 8 native dialogs (rise and fade, backdrop fades, leaves quicker; Safari before 17.4 just switches).
- Folds: new `Collapse` (grid-rows 0fr to 1fr, inert when shut, clipped only while moving) for an objective's key results; `details.fold` for the To-dos "completed" row (Chrome and Edge animate it, other browsers switch).
- Calendar: the earlier and later arrows moved onto the toolbar line, the "Next 6 weeks" text is gone, so the grid fits without scrolling.
- Checked in Chrome (opacity and height sampled): menu open and both closes, dialog open and close, objective fold and unfold. Not checked: the To-dos fold, phone width, every menu by hand. Steps since last review: 2 of 3.

## Redesign list, step B: one status design, Gantt scrollbar, three new links (2026-12-03, branch `claude/work`, off main)

- Status (item 4): one `StatusBadge` (icon and name on a 14% tint of the status colour, dark text). It replaces the bordered pill on objective rows, the plain words on key-result rows (that badge now opens the status picker; the old icon-only picker is gone), the words in the Timeline hover card, and the donut legend. The icon alone stays as a row marker (Timeline names, picker rows).
- Gantt (item 6): the unusable scrollbar was my step 6 change: the chart was sized from the border box, 2px too wide. It is now sized from the room inside the borders (`offsetWidth - 2 * clientLeft`); Month and Quarter zoom show no scrollbar, Week keeps the real one.
- External links (item 8): Google Meet, YouTube and GameVui.vn added (after Slides, before External Service). Hosts are exact: `meet.google.com`; `youtube.com`, `www.`, `m.` and `youtu.be`; `gamevui.vn` and `www.`. The GameVui logo is `public/logos/gamevui.jpg` (from `assets/logo/`); Meet and YouTube are drawn small. Test added. No migration (the service is plain text).
- Checked in Chrome: Objectives view, Timeline hover card, home Roadmap legend, the link picker, scrollbar at the three zooms. Not checked: phone width of the new badges, adding a real link of each new kind. Steps since last review: 3 of 3, so Review 18 (steps 6, A and B) is next.

## Review 18 fixes (2026-12-03, branch `claude/work`)

Review of steps 6, A and B (business logic and features included). Fixed: `Collapse` stayed clipped after the first fold with reduced motion (no transition end to unclip it), which cut off the status picker and "..." menu in key results; the unused `chip` class on every status; a stale comment in the Timeline. Link hosts, Popover close paths, status picker save and the to-dos fold were checked and fine. Review counter back to 0 of 3.

## Redesign list, step C: drag the project home tool cards (2026-12-03, branch `claude/work`)

- New `ToolGrid` (client) wraps the server-drawn cards: keeps the order, slides the others aside (FLIP, offsetLeft/Top so scrolling does not look like a move), lifts a copy under the pointer, saves on drop. `ToolCard` is now a plain div inside the grid's `li` (Roadmap keeps its double width; the "+" tile stays last, not draggable).
- Mouse and pen lift after 5px. A finger must hold 350ms (a quicker swipe scrolls the page); after the hold the page stops scrolling, the phone buzzes once, and near the top or bottom edge the page scrolls by itself. Escape cancels. The click that ends a drag does not open the tool.
- `moveTool(projectId, toolId, index)` in `server/projects/tools.ts`: any member or Admin (owner's choice), one transaction, renumbers the shown tools 0..n (older rows were all 0), tools that are off keep their number, Activity row "moved the tool X", nothing written when dropped where it was. No migration.
- Tests: grid drop cases for `slotIndex` (unit); `moveTool` order, no-op and bad ids (integration, written, NOT run: needs the production database, ask first).
- Checked in Chrome with synthetic mouse and touch events: lift, slide, Escape restore, swipe does not lift, hold does. Not checked: a real saved drop (it writes to production), a real phone, the board (untouched). The Card Table board still has its own drag code (kept apart on purpose).
- Steps since last review: 1 of 3.

### Step C fix: wrong order, jumping, lag (2026-12-03)

Owner reported wrong orders, cards jumping to another line and extreme lag when dragging home cards. Reproduced the jumping (three reorders in three frames for a few px of movement): the drop slot was worked out from the live grid, and every reorder reflowed the rows (400px tall cards, a double-width Roadmap), so the card under the pointer changed and the order flipped again. Fixes: slots are matched against a layout frozen at pointer down (`slotAt` in `lib/cards.ts`, pure, tested), so a still pointer can never change the answer; one frame loop paints the copy and checks the slot (no work per pointer event); the slide-aside measure runs only after a reorder; auto-scroll starts 40px from the edge, speeds up with depth, and ignores the bottom bar (was 70px and a fixed 840px a second, scrolling and reordering fed each other); the lifted copy gets `will-change: transform`. Re-measured in Chrome: 1 reorder (was 3) for the same path, 0 flips with a still pointer, dragging back restores the order, Escape restores, 91 fps during a drag. Extreme lag could not be reproduced here (synthetic events); the auto-scroll loop is the likely cause. Owner to retry on their own screen.

## Redesign list, step D: drag the Timeline rows (2026-12-03, branch `claude/work`)

- Drag a row by its name in the Timeline (scheduled and "Not scheduled" lists). An objective moves with its key results among the objectives; a key result moves inside its own objective (moving between objectives is not built, owner's call). The dragged row's names cell is lifted as a copy, the row (and its group) dims, the rows slide aside. Escape cancels; a click on the name still opens Edit. Mouse and pen lift after 5px, a finger after a 350ms hold. Nothing to reorder (one objective, one key result) means no drag.
- New `lib/drag-sort.ts`: `startDrag` (the gesture, frozen-layout slots, frame loop, auto-scroll, settle, click swallow) and `measureSpots`/`slide` (FLIP). Both `ToolGrid` and the Timeline use it, so the two drags cannot drift apart. The Card Table board keeps its own code.
- Server: `moveObjective` and `moveKeyResult` now also take an index (`"up" | "down" | number`, via `placeAt`); the "..." menu calls are unchanged. Like the up/down moves they write no Activity row (only creates, completes, comments and uploads do; the home tool move does, as a customise action).
- Tests: integration cases for moving to an index and back (written, NOT run: needs the production database).
- Checked in Chrome (synthetic mouse): objective group lifts and dims (2 rows), 3 steady reorders along a path, 0 flips when still, drag back and Escape restore; home cards unchanged after the refactor. Not checked: key result drag (the test project has one per objective), touch hold on the Timeline, a saved drop.
- Steps since last review: 2 of 3 (C, D).

## Redesign list, step E: native Docs in Docs & Files (2026-12-04, branch `claude/work`)

Owner's answers: a draft is visible only to its author; comments are plain text; no images in the body for now.

- Tables `documents` (title, sanitised HTML body, `postedAt` null = draft, folder, trash columns) and `document_comments`; migration `0031_many_miss_america.sql` (generated, see "Not done").
- "+ New…" has "Start a new doc" at the top: makes an empty draft and opens the editor (`files/<tool>/d/<id>/edit`). Editor: title, the Message board's Tiptap editor, "Post this document", "Save draft", "Never mind" (throws an unposted draft away for good). A posted doc has "Save changes" instead; its author or an Admin can edit.
- Doc page (`.../d/<id>`): title, author and date, body, plain-text comments. A draft opens in the editor instead. "..." menu has Copy link and Put in the trash.
- Folder view: docs show before files and links (grid tile with a body preview and comment count, list row); the author's own drafts show with a "Draft" badge. The Filter box matches title and preview text, accents ignored. The trash page lists docs; trashing and restoring a folder moves its docs too (drafts stay put).
- Activity: a row when a doc is first posted and for each comment. Creating an empty draft is not logged (it is private).
- Server: `src/server/docs/{actions,validate}.ts`; each action checks membership (or Admin). Body cleaning is the Message board's `cleanBody`. `getFolderView` returns docs only when given `viewerId`; the project home Files card does not show docs yet.
- Tests: `tests/unit/doc-validate.test.ts` (rules, ordering), folder trash test counts the extra statements; `tests/integration/docs.test.ts` written, NOT run (needs migration 0031 on the production database, ask first).
- Not done / not checked: migration not applied, so nothing checked in Chrome yet; docs on the home Files card; image or table in the body; notifications. Steps since last review: 3 of 3 (C, D, E), so Review 19 is next.

### Step E follow-ups (2026-12-04)

- Owner tried Docs: it works. Asked for: default tool name "Docs and Files", the editor's Link button fixed, and the "+ New" link list widened like Basecamp.
- `src/lib/tools.ts`: the Files tool's default name is now "Docs and Files" (new tools only; an existing tool keeps its name until renamed on its page).
- "+ New" > "Or link to files from…": Google Drive, Doc, Sheet, Slides, Meet, External link. Each opens `link/new?kind=<id>`. `DRIVE_KINDS` got `meet` and `external` (plain text kind, no migration) and a `group`; Google kinds still need a Google address, Meet needs `meet.google.com`, External takes any http(s) address. The form hides the Doc/Sheet/Slide/Other radios for Meet and External; the link page says "Open in Google Meet" / "Open link".
- Editor Link button (`rich-editor.tsx`, shared with the Message board): the browser prompt is gone; an inline address field opens. With text selected it links that text; with nothing selected the address becomes linked text (the old code did nothing then). Enter adds the link, not the page's form.
- Checked in Chrome: link field and Enter (no save), New menu with all six, Meet form. Not checked: saving a link of each kind (writes to production), External form, the link in a posted doc's page. Steps since last review: 3 of 3, Review 19 next.

### Step E follow-up 2: docs in adding order, home card as a list (2026-12-04)

- Docs are now mixed with files and links in one list by the day they were added (a doc counts from its posting day; a draft from its start). `orderEntries(files, links, docs, sort, keep?)` returns entries with `kind` ("file" | "link" | "doc"); the separate `orderDocs` is gone. Files page, home card and tests use it.
- Home "Docs and Files" card is now the page's list view in small (`FilesPreview`): a small icon or picture, the name, "author · date" (a draft says "Draft ·"), 7 rows (`FILES_CARD_ROWS`), folders first, newest kept when there are more. Always a list (owner OK'd the recommendation); no Grid/List setting saved, so no migration.
- The existing tool row (project Test Project) was renamed "Files" to "Docs and Files" directly in the database (one row, matched by id, kind and old name). No Activity row, since no person did it in the app.
- Checked in Chrome: the home card with images, a Google Sheet link, the doc and a Drive link in order. Not checked: a card with more than 7 items, phone width, a draft on the card.

## Review 19 fixes (2026-12-04, branch `claude/work`)

Review 19 covered steps C (drag home cards), D (drag Timeline rows) and E (native Docs, link kinds, editor link, home card list) with a business logic and features check. Ran `/ponytail-review`, `/code-review` (medium) and the dead-code check (knip clean, every new export used). Fixed:

1. "Never mind" deleted a draft with saved work. Now it only removes a blank draft; a draft with saved work has "Delete draft" with a confirm (`deleteDraft`, author only).
2. Blank drafts piled up. A blank draft (title and body both empty; text-less HTML is stored as nothing) is no longer listed on the page or the home card.
3. The home card loaded every doc. The docs query now has the card limit.
4. `moveTool` now locks the rows (`for update`), like `moveObjective`.
5. `/code-review`: the docs limit and order used the start day, not the posted day, so a just-posted old draft could drop off the card. Both now use `coalesce(posted_at, created_at)`. The doc preview now strips tags before cutting. "Delete draft" appears after a first "Save draft", and "Draft saved." clears on typing.
6. Tests: unit case for text-less bodies; `tests/integration/docs.test.ts` run against the database, 4 passed (blank draft hidden, Never mind keeps saved work, Delete draft, card limit, privacy, post once, comments, trash).

Skipped, with reasons:

- Any member can trash any posted doc (`trashItem`): same as files, which the owner chose.
- "Start a new doc" writes a row at once and no Activity row until posting: a private blank draft, deliberate (rule 6 is met when the doc is posted). Purging old blank drafts is in "Later".
- A draft left open in a folder that someone then trashes: Cancel lands on a 404 page. Rare; fix if it ever happens.

Not checked: "Delete draft" click path in Chrome, phone width, a real touch drag (steps C, D). Steps since last review: 0 of 3.

### Step E follow-up 3: the home Docs and Files card follows the tool's Grid/List switch (2026-12-04)

- Owner's answers: one setting for the whole team, stored on the tool; the default is grid (the page's old default).
- New column `project_tools.view` (text, default `grid`), migration `0032_short_grey_gargoyle.sql` (generated; NOT applied yet, ask first). `filesView()` in `lib/tools.ts` turns anything but "list" into "grid".
- The page's Grid/List switch is now two small forms calling `setFilesView(projectId, toolId, view)` (`server/projects/tools.ts`: any member or Admin, Files tools only, "grid" or "list" only, no Activity row). The page reads the saved view; the old `?view=` link parameter is gone (sort stays).
- Home card: `FilesPreview` takes `view`: grid is the 3x3 tiles (9 items, doc tile added), list is the compact rows (7 items); `tool-card.tsx` loads the right number.
- Tests: `filesView` unit case; `setFilesView` integration case (written, NOT run until the migration is applied).
- Not checked in Chrome yet: it needs the migration. Steps since last review: 1 of 3.
- Applied migration 0032 and ran `docs.test.ts` (5 passed, including `setFilesView`). Checked in Chrome: the page's Grid and List buttons each save the choice (read back from the database), and the home card follows (grid tiles, list rows, doc tile in both). Found and fixed on the way: `listTools` picked columns by name and left `view` out, so the card never saw it. The tool was set back to grid afterwards. Once an earlier List click read back as grid and I could not reproduce it; watch for it. Steps since last review: 1 of 3.

## Queue item 1: REM Design external link (2026-12-04, branch `claude/work`)

- New link service "REM Design" in `lib/links.ts` (after GameVui.vn, before External Service): only `rem-design.co` and `www.rem-design.co`, hint `https://rem-design.co/`. Icon: the stored stacked REMSTUDIO logo (`public/logos/remstudio-stack.png`; a local copy is in the ignored `assets/logo/`): REM over STUDIO, made from the wordmark letters (the one-line wordmark was too small to read at icon size, owner asked for a bigger two-row version). No migration, no link row created (the owner wanted only the option).
- Unit test: the allowed and refused addresses (`rem-design.co.evil.com`, `rem-design.com`). Checked in Chrome: the Add a link picker shows the tile. Not checked: adding a real REM Design link (writes to production), phone width.
- Steps since last review: 2 of 3.

## Queue item 2: emoji picker (2026-12-04, branch `claude/work`)

- Owner's answers: emojis in Chat, comments and check-ins; a bigger list with work-related emojis, in groups.
- `src/lib/emoji.ts`: `EMOJI_GROUPS` (Faces, Hands, Work, Status, Lighting and building, Celebrate and fun, 75 emojis) and a pure `insertAt` (at the cursor or over a selection, null when it would pass the box limit). `src/components/emoji-button.tsx`: a smiley (shared `Popover`, opens upward, scrolls inside a 16rem panel) that inserts into a textarea, keeps its focus and cursor and fires `input` so the box resizes.
- Wired into `ChatComposer` (inside the box, right) and `CommentForm` (inside the box, bottom-right corner, like Chat), which also serves check-in answers, so every comment box and the check-in answer box have it. Not in: the Message board and Docs editor, check-in question form, titles, reactions (Later).
- Tests: `tests/unit/emoji.test.ts` (insert positions, limit, list has no duplicate). No migration.
- Checked in Chrome: Chat picker opens above the box; picking 👍 in "Chào bạn" gave "Chào👍 bạn" with the caret after it and focus kept; the comment form on a doc shows it. Not checked: the check-in answer page, phone width, a box at its character limit. Nothing was sent.
- Steps since last review: 3 of 3, so Review 20 (queue items 1, 2 and the Grid/List switch) is next, before queue item 3.

## Review 20 fixes (2026-12-04, branch `claude/work`)

Review 20 covered the Docs and Files Grid/List setting, the menu-styles move, the REM Design link and logo, and the emoji picker (ran `/ponytail-review` by hand and `/code-review` medium; knip clean). No important bugs. Fixed:

1. Picking an emoji wiped the box's undo history. It now types the emoji through the browser (`insertText`), so Ctrl+Z removes only the emoji (checked in Chrome); the old way stays as a fallback.
2. The picker opens upward only where asked (Chat); the comment boxes open it downward, so a short page near the top of the screen can't cut it off.
3. `tool-menu.tsx` no longer re-exports the menu class strings (the trap behind the "Put in the trash" bug); all client files import them from `menu-styles.ts`.

Skipped, with reasons:

- The picker closes after each emoji: one pick at a time is deliberate. Tapping the smiley on a phone may hide the keyboard; check on a real phone.
- Emoji buttons are labelled with the emoji itself, not a name: screen readers read emoji names on their own; a named list can come with a search box.
- Only `rem-design.co` and `www.rem-design.co` are accepted (not other subdomains): same rule as the other services; widen on request.
- The new logo file must be added to the commit with the code that uses it (`git add -A` does it).

Not checked: a real phone, the check-in answer page itself, a box at its character limit. Steps since last review: 0 of 3.

## Queue item: Boosts (emoji reactions, Basecamp's rocket) — built, migration 0033 applied to the database (2026-12-04)

- New table `reactions` (migration `0033_classy_valeria_richards.sql`): project, subject type + id, person, emoji; one row per person per emoji per thing. No foreign key to the thing, so a deleted thing leaves unread boosts behind (harmless; the project's delete removes them).
- `toggleReaction` (`src/server/reactions/actions.ts`): member or Admin; kind, id and emoji checked; the thing must belong to that project (`subject.ts`); a second click takes your own boost back. Deliberately writes no Activity row (owner's decision 2026-12-04: it would flood the feed).
- `Reactions` (`src/components/reactions.tsx`): a pill per boost (avatar and emoji), rocket opens 7 quick emojis (👍 👏 ❤️ 😂 😮 🎉 🙏) and a "…" for the whole picker list. Click your own pill to take it back.
- Placed on: message posts and comments, chat lines (rocket shows on hover), files and file comments, docs and doc comments, links, to-dos and comments, cards and comments, events and comments.
- Tests: `tests/unit/reactions.test.ts`, `tests/integration/reactions.test.ts` (needs the migration; run only with the owner's OK). 171 unit tests pass.
- Checked in Chrome: add and take back a boost on a doc, quick row on one line ending in "+" (the full list opens from it), Chat rocket floating on hover. Integration test passes (2 tests). Not checked: phone width, the Chat 10-second refresh showing others' boosts, the other pages.
- Steps since last review: 1 of 3.
- Follow-up (owner): a panel near the bottom of a short page was cut off and the page could not scroll. Both panels (boosts and the comment/Chat emoji picker) now open up or down by the room below the button, decided at each click (`src/lib/use-open-up.ts`). Boost quick row is one line ending in "+". Chat rocket floats over the bubble corner on hover.

## Queue item 3: files in Chat — built, migration 0034 applied (2026-12-04)

- Owner's decisions (2026-12-04): chat files stay in Chat (not in Docs and Files); up to 5 files per message.
- New table `chat_attachments` (migration `0034_third_spencer_smythe.sql`): message (cascade), storage key (unique), thumbnail key, name, size, type.
- Composer: paperclip, paste and drop; files upload at once (progress chip, ✕ to remove); Enter sends text and finished files; a message may be files only. Rules in `src/server/chat/validate.ts` (`parseAttachments`: at most 5, keys inside the project, sizes, no key twice).
- `sendChat` also refuses a key that Docs and Files already uses (deleting the message would delete that file). `deleteChat` and `deleteTool` remove the stored files; `abortUpload` never removes a chat file's key.
- Room: pictures show inline (small copy, click for full size in a new tab); other files are chips that download (`downloadChatFile`, signed link). The home Chat card shows "Sent a file" for a files-only message.
- shortcut: files picked but never sent stay in storage unseen (no sweep job).
- Tests: `tests/unit/chat-files.test.ts`; `tests/integration/chat-files.test.ts` (needs the migration; run only with the owner's OK). Not covered: deleting a whole Chat tool removing its files (same code path as Docs and Files keys).
- Steps since last review: 2 of 3 (boosts, chat files).
- Checked: integration tests pass (chat-files 3, chat 3). In Chrome: attached a picture and a text file, sent with text, the picture loaded inline, the file chip showed, then deleted the message (message and files gone). The Chat rocket moved beside the bubble (next to the trash icon) so it no longer covers a file chip. Attachments of one message keep their picked order (each gets its own timestamp). Not checked: paste and drop, a file over 50 MB, phone width, the download click itself.

## Queue item 4 (first part): Docs editor features — divider, code, strike, text colour

- Owner's decisions (2026-12-04): build 1 to 3 now (divider, code, text colour); table is its own later step; no body images or attach (earlier decision). The same editor and sanitizer serve Docs, Message board and Card notes, so all three get the new buttons.
- Toolbar now: bold, italic, strikethrough, heading, bulleted and numbered list, quote, code, code block, divider, text colour, link. New package `@tiptap/extension-text-style` (Color).
- Colour: 7 palette colours (dark enough for the cream paper) in `src/lib/text-colours.ts` plus "No colour". The sanitizer (`cleanBody`) keeps only a `span` with exactly one of those colours; every other style, class or handler is removed. Tests added in `tests/unit/message-validate.test.ts` (divider, code, block, colour kept, 6 kinds of bad style stripped, mixed style keeps only the colour).
- `.rich` styles for code, code block and divider in `globals.css`. `plainText` treats `pre` as a block so words don't merge.
- Checked in Chrome on the doc editor (nothing saved): inline code chip, red text, divider, code block with Vietnamese. Not checked: saving and reopening a doc with these (the sanitizer tests cover it), the Message board and Card editors, phone width of the longer toolbar.
- Later: table (needs `@tiptap/extension-table`, sideways scroll on phones).
- Steps since last review: 3 of 3 (boosts, chat files, editor features). Review 21 is due before the next step.

## Review 21 fixes (2026-12-04, branch `claude/work`)

Review 21 covered boosts, files in Chat and the editor features (`/code-review` medium plus my own checks; knip clean). Fixed:

1. **Colours lost when a coloured post was edited and saved again** (the browser hands a loaded colour back as `rgb(…)`, which the sanitizer dropped). The sanitizer now turns `rgb()` back into the palette hex before filtering; test added (round trip, outside-palette rgb still removed).
2. **Storage keys shared between records** (a Docs and Files upload could reuse a chat file's key, a chat file could reuse another chat file's thumbnail key, `abortUpload` could delete someone else's thumbnail): one shared check `keysInUse` (`src/server/files/key-use.ts`: files, versions, chat files, both key columns) now used by `saveFile`, `replaceFile`, `sendChat` and `abortUpload` (each key checked on its own). Integration test extended.
3. The 5-file limit in the Chat composer counted from a stale render; it now counts from a ref, so two quick pastes cannot pass it.
4. The home Chat card no longer signs picture links it never shows (`listChat(…, withLinks)`).

Skipped, with reasons:

- Size and type of a chat file are taken from the browser, and the object is not checked to exist: a member can only hurt their own message (a broken chip); fix with a storage lookup if it ever matters.
- Removing a file while it uploads can leave the finished object unreferenced: same class as the known "never-sent files" shortcut; a sweep job covers both.
- Boosts of a deleted thing stay unread in `reactions`: decided earlier (harmless; the project's delete removes them).
- `deleteObjects` hides storage errors and does not log the keys: existing behaviour for all deletes; add logging with the sweep job.
- After loading a coloured text the colour button may not show as pressed (rgb vs hex): cosmetic.

Steps since last review: 0 of 3.

## User settings — step 1: Account & Settings page, Change password (built, not committed)

- Owner's decisions (2026-12-04, "ok" to my suggestions): scope A to E in order; photo upload later; footer gets My Events and My Activity only (Bookmarks, Notes, Support go to "Later"); the colour slider moves into Preferences (step C); skip time zone and 12/24-hour; skip Adminland, notification settings, Out of Office, devices, apps, 2FA.
- Order: 1 Account & Settings + Change password (this step), 2 My Profile (name, job title), 3 Preferences (colour slider moves there), 4 My Drafts, 5 footer My Events and My Activity.
- Avatar menu now has "Account & Settings" (above Log out); colour slider stays in it until step 3. `/settings` lists the pages (only "Change password" for now). `/settings/password`: current password, new twice. `changePassword` (`src/server/users/password.ts`): any signed-in person; checks the current password first (`signInWithPassword`), then `updateUser`. Rules in `src/lib/password-change.ts` (8 to 72 bytes, both equal, different from the old one). The form keeps the typed fields after an error (`submitKeeping`).
- Tests: `tests/unit/password-change.test.ts` (rules and the action with Supabase mocked: wrong current password never updates). Checked in Chrome: page, wrong current password gives the error and changes nothing, fields kept. Not checked: a real successful change (would change the real password; the unit test covers it), phone width. Note: Chrome offers to fill a generated password into the "new password" fields; the person must choose.
- shortcut: no rate limit of our own on the current-password check; Supabase limits sign-in attempts.
- Steps since last review: 1 of 3.

## User settings — step 2: My Profile (built, migration 0035 applied 2026-12-04)

- Owner's decisions (2026-12-04): name change writes **no** Activity row (my suggestion of one was wrong: Activity needs a project and a name belongs to none); Location and Current status left out.
- `users.job_title` (nullable, migration `0035_careful_maximus.sql`). `/settings/profile`: name (required, up to 100, the same limit as when an Admin adds a person), job title (optional, up to 80), email read-only. Rules in `src/lib/profile.ts` (NFC, spaces and line breaks collapsed). `updateProfile` (`src/server/users/profile.ts`) edits only the signed-in person's row (id from the session). The job title shows on Admin → Users. The form keeps typed values after an error.
- Tests: `tests/unit/profile.test.ts`; `tests/integration/profile.test.ts` (needs the migration; run with the owner's OK).
- Steps since last review: 2 of 3.
- Checked: integration tests pass (2). In Chrome: saved a Vietnamese name and job title ("Saved.", accents kept, the bottom-bar initials changed), then restored the test account's original name and cleared the title (confirmed in the database). Not checked: phone width, the job title on Admin → Users (same list code as the email).

## User settings — rework to a popup (2026-12-04, built, not committed)

- Owner: settings do not need big pages; a popup is enough; the colour slider stays where it was; dark mode / light / device is **later** ("the mode can be discussed and built later"); footer features should open as a fixed sheet rising from the bottom, as big as the other pages (for wide pages like Card Table or the calendar, the page underneath slowly fades away as the sheet rises).
- Done: the `/settings` pages (list, profile, password, preferences) are deleted. Avatar menu = colour slider, Account & Settings, Log out. "Account & Settings" opens one centred popup (`SettingsDialog`) with My Profile and Change password; the forms moved to `src/components/settings/`, rules, actions and tests unchanged. `AccountMenu` (client) owns the menu and the popup; `BottomBar` passes name, hue, job title and email.
- Checked in Chrome: menu, popup, Esc closes. Not checked: saving from inside the popup (same forms as checked before), phone height with the keyboard open.
- Steps since last review: 3 of 3 (this rework revises steps 1 to 3). Review 22 is due next, on this final shape, before the sheet work.
- Next (planned, owner-approved direction): sheet component (fixed, page-sized, rises from the bottom, the page beneath fades), via Next intercepting routes so the same address also works as a full page; then My Tasks as the first sheet, then My Events and My Activity, then My Drafts (avatar menu).

## Review 22 (2026-12-04, branch `claude/work`)

Covered Change password, My Profile, the settings popup and the avatar menu: `/code-review` medium with a business-logic check, plus a dead-code and dead-file audit (knip in normal and production mode, dependency usage, assets, database tables and columns, `/settings` leftovers, CI steps). Business logic matches the owner's decisions: any signed-in person edits only their own profile and password (id from the session), no Activity row for profile changes, no Location or Status, colour slider in the avatar menu, dark mode is Later.

Fixed:

1. After one successful password change, the next failed attempt wiped every field (the form was keyed on `state.ok`). It now remounts only after a success (a counter).
2. Only a real `invalid_credentials` says "That isn't your current password"; a rate limit or an outage says "Could not check your password. Try again." (test added).
3. After a password change the person's other sessions are signed out (`signOut({ scope: "others" })`, test added).
4. "Saved." and "Your password is changed." hide as soon as the person edits again (checked in Chrome for the profile).
5. A name or job title of only invisible characters (zero-width spaces) now counts as empty; they are stripped (test added).
6. The password-length message explains bytes ("an accented letter counts as 2 or 3").
7. Opening the settings popup twice quickly no longer throws (`showModal` on an open dialog).

Skipped, with reasons:

- "Magic-link people have no password": not true here; sign-in is email and password since 2026-12-01 (`vault/memory.md`). `CLAUDE.md` still says "magic links" in its stack line: the owner should update that line.
- The profile form shows the typed text, not the trimmed saved text, until reopened; harmless.
- `updateProfile` is not guarded against a row deactivated mid-save: harmless.
- No rate limit of our own on the current-password check (Supabase limits sign-in attempts; already noted).

Dead code and files: knip is clean (no unused files, exports, dependencies; no config file). All 19 dependencies and 14 dev dependencies are used (`@tiptap/pm` is Tiptap's required peer). Production-mode knip lists 8 exports and 2 types used only by their own file or by tests (`withoutAdd`, `foldLine`, `isAskingDay`, `insertAt`, `INVITE_DAYS`, `REACTION_TYPES`, `isZoom`, `fitWithin`; types `Person`, `AnswerRow`): pure helpers kept exported so tests can call them, so left as they are. `users.avatar_url` is unused on purpose (photo upload is Later). No `/settings` leftovers; every table is used; both public logos are used; CI runs lint, format, typecheck, tests, build and e2e.

Steps since last review: 0 of 3.

## Footer features as panels (2026-12-04)

- Footer features are not pages. `footer-features.tsx` holds the open state; `footer-sheet.tsx` is the panel (the same column as the workspace, sits on the footer, rises out from behind it, drops on close); `server/footer-views.tsx` is one server action that returns the content, fresh each open. The page beneath fades (`data-sheet` on `#app-ground`). Basecamp reference: a `<dialog>` tray above the footer, same column width, active tab a dark pill.
- Hover: a light pill; the open feature is a dark pill. Click the open feature again, the X, Esc or outside to drop it.
- Removed: the `/my-tasks` page and the intercepting route.
- My Events (`listMyEvents`, test in `tests/integration/events.test.ts`), My Activity (reuses `listActivity` and `ActivityTimeline`, latest 100), My Notes (one private rich-text note per person, table `user_notes`, migration 0036 applied 2026-12-04, autosaves after 0.8 s and on close; a client component that loads its own text, because a client component reachable only through a server action is missing from Next's client manifest in dev). Tests: `tests/integration/notes.test.ts`.
- Activity wording: chat says "sent a chat message", Message board "posted a message: Title". Moving a home tool no longer logs, and old "moved the tool" rows are hidden by `listActivity`. Old rows keep their old wording.
- Next: Review 23 (it is overdue: four steps since Review 22), then My Drafts.

## Review 23 (2026-12-04, branch `claude/work`)

Covered the footer panels (My Tasks, My Events, My Activity, My Notes), migration 0036, the Activity wording and unlogged tool moves: `/ponytail-review` with a business-logic check, plus a dead-code and dead-file check (knip clean). Business logic matches the owner's decisions: panels are scoped to the viewer's projects (an Admin sees every open project), My Notes touches only the signed-in person's row and writes no Activity row.

Fixes, all done:

1. A link inside a panel left the panel open over the new page. Now any link click inside a panel closes it, and a change of address closes it too.
2. The click-away layer covered the footer, so the footer buttons and the avatar were not clickable while a panel was open. It now stops at the footer. Checked in the browser.
3. The hidden page was still reachable by Tab. It is now `visibility: hidden` after the fade, and focus moves into the panel when it opens. Checked in the browser.
4. Phone width: the feature strip scrolls sideways to the right of the avatar (not checked at phone width: Chrome froze on resizing).
5. My Notes saves when the tab is hidden; last-write-wins across two windows is left as a `shortcut:` comment.
6. Stale comment in `bottom-bar.tsx`.

Found while checking in the browser, not by the review: a server-rendered panel could not use client pieces (the Filter box, the to-do tick) that the page underneath had not loaded ("Could not find the module ... in the React Client Manifest"). The panels now get plain data from `server/footer-data.ts` and draw it in the browser, as My Notes already did. Rule: never return client components from a server action.

Counter: 0 of 3. Next: My Drafts (avatar menu), then Review 24 after three steps.

## My Drafts (2026-12-04, step 1 of 3 since Review 23)

- Avatar menu "My Drafts" opens a panel (the footer panel host listens for an `open-footer-panel` event, so there is one panel at a time and Esc, links and the drop work the same). `listMyDrafts` in `server/files/queries.ts`: my unposted, untrashed docs with something saved, open projects I belong to (Admin: any), Docs tool on, newest edit first, at most 100. Rows link to the editor; the bin asks "Delete for good?" then calls the editor's `deleteDraft` (author only, no Activity row, like the editor's own button). Test in `tests/integration/docs.test.ts`.
- Not tried in the browser: a row with a real draft and the delete buttons (the test project has no draft).
- My Boosts page dropped; My Bookmarks planned in `vault/memory.md`.

## My Drafts to the footer, My Bookmarks (2026-12-04, steps 2 and 3 since Review 23)

- My Drafts moved from the avatar menu to the footer (order: My Tasks, My Events, My Bookmarks, My Activity, My Notes, My Drafts). The `open-footer-panel` event is gone.
- My Bookmarks: table `bookmarks` (person, project, kind, item id, saved at; unique per person and item; migration 0037 applied 2026-12-04, no foreign key on the item id because it points at six tables). Kinds: tool, doc, message, event, todo, card. "Bookmark / Bookmarked" button at the top right of those pages (`BookmarkToggle`; tool pages get it through `ToolPageMenu`). `setBookmark` checks membership and that the item belongs to that project; private, no Activity row. `listMyBookmarks` reads titles live, hides gone, trashed, draft or switched-off items and archived projects (the row stays, so it returns), newest first (300 max), sort by date or name, Filter box. Tests: `tests/integration/bookmarks.test.ts`, `tests/unit/bookmarks.test.ts`.
- Checked in the browser: saving the test project's Calendar, the button flips to "Bookmarked", the row shows in the panel. Not tried: the other kinds in the browser, the Name sort, phone width. Files and links are not bookmarkable yet (Later).
- Counter: 2 of 3 since Review 23 (Drafts to footer = 1 earlier, Bookmarks = 2); the next step is followed by Review 24.

## Review 24 (2026-12-04, branch `claude/work`)

Covered My Drafts in the footer and My Bookmarks (migration 0037): `/ponytail-review` with a business-logic check, plus a dead-code check (knip clean). Nothing in "Must fix": bookmarks are private, saved only for pages that belong to a project the person is in, a double click saves once, gone, trashed, draft or switched-off items are hidden.

Fixes, all done:

1. My Drafts delete: a refused delete (for example the person was removed from the project while the panel was open) is caught and shown as a message instead of crashing the panel.
2. Bookmark rows of items that were deleted for good stay in the table (hidden in the list, tiny): added to Later with the sweep job.
3. `footer-features.tsx`: one `FEATURES` list of `{ key, label, load }` instead of an `if / else if` chain. A new footer feature is one entry. Checked in the browser: all six panels open and switch.
4. `BookmarkToggle`: dropped `aria-pressed` (the label already says "Bookmarked").

Not checked: the Bookmark button on to-dos, messages, docs and cards in the browser (only the Calendar), phone width of the six-button strip, the My Drafts delete buttons with a real draft.

Counter: 0 of 3. Next step: not yet chosen.

## Step 2a: bookmark files and Google links (2026-12-04)

- Kinds `file` and `link` (Google link) added to bookmarks; Bookmark button on the file page and the Google link page; My Bookmarks lists them (trashed ones hidden, row kept). No migration (`kind` is text). External links on the project home have no page, so they are not bookmarkable.
- Tests: unit (href, kinds) and integration (save, href, trashed hidden). Review counter: 1 of 3.

## Step 2b: Admin clean-up (sweep) (2026-12-04)

- `src/server/sweep.ts` `runSweep(apply)`, Admin only: purges trash older than 30 days (files, folders, Google links, docs; then their Storage files after commit) and boosts and bookmarks whose item is gone. Dry run runs the same deletes in a transaction and rolls back, so counts match the real run.
- Button: "Clean-up" card at the bottom of `/admin/users` (Check, then Delete for good).
- Not done: stray Storage files with no row (needs a bucket listing); a daily cron (needs a secret in Vercel); blank doc drafts older than a day.
- Tests: integration dry run + Admin-only. The real run is not in tests because it would purge production data. Review counter: 2 of 3.

## Step 3a: tables in Docs (2026-12-04)

- `@tiptap/extension-table` added. Docs editor (`tables` prop on `RichEditor`) has a Table button (3x3, header row) and Add/Delete row, column, table. `cleanBody` keeps table, thead, tbody, tr, th, td and colspan/rowspan; messages and card notes get no button but would show a table. Wide tables scroll sideways (`.rich` overflow-x).
- Checked in the browser: insert, type, 3x3 at full width. Unit test for the sanitiser. Review counter: 3 of 3, so Review 25 next, then 3b (images, migration 0038 approved) and 3c.

## Review 25 (2026-12-04)

Diff e09b90c..1eb8b7b. Fixed: (1) a draft doc inside a purged folder is moved to the top level, not deleted with the folder; the sweep's deletes moved to `src/server/sweep-core.ts` (`purge(tx)`) so a test can run the real deletes in a rolled-back transaction; (2) the boost and bookmark table lists are typed by kind, so a new kind must be added; (3) `exists()` in bookmarks is a `switch`. Counter: 0 of 3. Next: 3b images (migration 0038 approved), 3c blank drafts.

## Step 3b: pictures in Docs (2026-12-04)

- Migration 0038 (`document_images`) applied to production with the owner's OK. Image button in the Docs editor (PNG, JPEG, WebP, GIF, up to 10 MB), straight to Storage on a signed link (`startDocImage`, `addDocImage`, `uploadDocImage`). The body holds `<img data-image="id">` only (sanitiser drops src and everything else); `withImageLinks` gives each id of that doc a signed link on the doc page and the editor. A doc of only a picture counts as content (was stored as blank: found in the browser).
- Cleanup: Delete draft and Never mind, deleting a tool, and the sweep (docs purged, pictures no body uses after one day) remove the Storage files; `keysInUse` knows the table so an aborted upload can't delete a live picture.
- Checked in the browser: upload, save draft, reload (signed link shows), Delete draft (rows gone). Not checked: a posted doc page, Storage object really gone, phone width. Review counter: 1 of 3. Next: 3c blank drafts in the sweep.

## Step 3c: blank drafts in the sweep (2026-12-04)

- The sweep (`purge`) also deletes drafts with no title and no text that are over a day old, with their pictures' Storage files; a new "blank drafts older than a day" line in the Clean-up card. Test: a blank old draft with a picture, in the rolled-back run. Section 3 (Docs) is done. Review counter: 2 of 3. Next: section 4 (Calendar and Message board).

## Step 4a: multi-day event bars in the Calendar grid (2026-12-04)

- `weekBars(events, week)` in `src/lib/calendar.ts` (bar start column, span, lane, cut at the week's edges); the grid is now one row per week with the bars in a layer under the day numbers; chips sit below the bars (`--lanes`). One-day events stay chips; on a phone, bars are hidden and multi-day events stay dots. Unit tests for bars, cuts and lanes; checked in the browser with a 3-day and a 9-day event (deleted after). Review counter: 3 of 3, Review 26 next.

## Review 26 (2026-12-04)

Diff 1eb8b7b..54340cd. Fixed: (1) `addDocImage` refuses a key that a file, version, chat file or picture already uses (`keysInUse`); (2) integration tests for that and for `deleteDraft` removing picture rows and asking Storage to delete the keys; (3) the editor only accepts pictures with an id (`img[data-image]`), so a web picture pasted in is not shown and then lost. Counter: 0 of 3. Idea noted in memory: the 404 page look for dark mode. Next: section 4 (Repeat events, Link and Circle event, scheduled posting) after the pause to push and merge.

## Step 4b: repeat events (2026-12-04)

- Migration 0039 (`events.repeat`, `events.repeat_until`, both nullable) applied to production with the owner's OK. Repeat choices: every day, weekday, week, month, year, with an optional Until date. One row per event; `occurrences()` in `src/lib/calendar.ts` works out each run for the dates on screen (`expand` in `src/server/events/queries.ts`; each run has a `key`). A 31st (or Feb 29) takes the month's last day. My Events shows a repeat once, at its next run. The event page has a "Repeats" row and the .ics file gets an RRULE. Editing or deleting changes the whole series (owner's choice); no single-date changes.
- Tests: unit (`occurrences`, input rules, .ics), integration (a weekly event listed per run). Checked in the browser: weekly event shows 6 chips in the 6-week grid, "Repeats: Every week" on its page (test event deleted). Review counter: 1 of 3. Next: 4c Link and Circle event buttons.

## Step 4c: Link and Circle event (2026-12-04)

- Migration 0040 (`events.link` text, `events.circled` boolean default false) applied to production with the owner's OK. The event form has a Link field (checked by `parseWebUrl`, http/https only, "https://" added if missing) and a "Circle event" switch. A circled event gets a ring on its Calendar chip or bar, a circle icon in the Agenda and My Events, and "Circled" on its page; the link shows on the event page (new tab, `noopener`) and goes into the .ics as `URL:`. Applies to the whole series. The link field is plain text (a `type=url` field refused "meet.google.com/abc" before the server could add https).
- Tests: unit (link rules, circle switch), integration (save and read back). Checked in the browser: ring on the chip, "Circled" and the link on the page (test events deleted). Dev server: after editing files the Turbopack cache went stale twice ("Duplicate use of selection JSON ID cell", "parseWebUrl is not a function"); stopping the server and deleting `.next/dev` fixed both. Review counter: 2 of 3. Next: 4d scheduled posting on the Message board.

## Step 4d: scheduled posting on the Message board (2026-12-04)

- No migration. A message's post date is `created_at`; a scheduled one just has a future `created_at` (and its Activity row the same). "Post later" (date and time, Vietnam time, 1 minute to 1 year ahead; `parsePostAt`) on New message, and on Edit while the post is still scheduled (empty = post now, using the database's `now()`, not the app's clock). `listMessages`, `listLatestMessages` and `getMessage` take the viewer and hide future posts from everyone but the author (not Admins, owner's choice); comments on a hidden post are refused; `listActivity` skips rows dated ahead. The list row says "Scheduled for 5 Dec, 09:00"; the post page says only the author sees it. Nothing runs in the background: a post becomes visible when its time passes.
- Tests: unit (`parsePostAt`), integration (author only, others get nothing, comments refused, feed waits, post now makes it visible); existing message tests now pass the viewer. Checked in the browser: scheduled for tomorrow 09:00, label in the list and on the page, time correct (test post deleted). Review counter: 3 of 3, Review 27 next (4b to 4d).

## Review 27 (2026-12-04)

Diff db194b6..c9e8be3 (repeat events, Link and Circle, scheduled posting) plus dead-code check (knip clean, 94 lint warnings unchanged, no stray files). Fixed: (1) a scheduled message's own comments are dated for the post's time and deleting a scheduled message removes its waiting Activity rows and logs nothing (no leaked title, no ghost "posted" line); rescheduling or posting now moves every waiting row; (2) a repeat opened from a chip carries `?on=<day>` (`eventPath`) so its page shows that run's date; (3) integration tests for both; (4) `updatedAt` follows the post time while scheduled, so no false "edited"; (6) the `Repeat | null` type. Known limit (5): the .ics file and our grid differ for monthly repeats on the 29th to 31st, yearly Feb 29, and weekday repeats starting on a weekend (a `shortcut:` comment in `calendar.ts`). `CLAUDE.md` still says "magic links" (owner not yet asked). Counter: 0 of 3. Next: section 5 (Chat and Card Table extras).

## Step 5a: edit your own chat message (2026-12-04)

- Migration 0041 (`chat_messages.edited_at`, nullable) applied to production with the owner's OK. `editChat` (author only, not Admins; same text rules as sending; files stay; no Activity row) and a pencil beside your own bubble (`chat-edit.tsx`, a Popover with the text, Save, Never mind) next to the trash; an "(edited)" tag after the text. The room's 10-second refresh shows edits to everyone. Tests: integration (author edits, blank refused, an Admin refused, marked edited); `ChatLine` gets `editedAt`. Checked in the browser: sent, edited, "(edited)" shows (test message deleted). Review counter: 1 of 3. Next: 5b quoted replies.
- Redone after the owner called the pencil and trash icons clumsy ("take the credit from Basecamp"): Basecamp shows one "..." beside the bubble on hover with a menu (Edit, Reply, Bookmark, Bubble up, Copy link, Delete) and edits in place in the bubble. Now `chat-line.tsx`: one "..." with Edit (own line) and Delete (own, or Admin; asks again inside the menu), edit in place with Save and Never mind (Enter saves, Escape cancels); `chat-edit.tsx` and `chat-delete.tsx` removed. Checked in the browser (menu, in-place edit, save, delete). Reference saved in memory (basecamp-chat-line).
- The quick emoji row (boost) is also at the top of the chat line's "..." menu, then a divider, then Edit and Delete, like Basecamp (owner's request); the "..." now shows on every line (others' lines get only the emoji row); the rocket beside the bubble stays. Same `toggleReaction`, no migration. Checked in the browser: boost from the menu, shows as taken, take back (test message deleted).
- Chat lines no longer have the floating rocket button (owner's request): boosting a chat line goes only through the "..." menu, and the rocket is now a real emoji, 🚀, the 8th in the quick row (`QUICK_EMOJIS`, so every other quick row has it too; their rocket buttons stay for now). `Reactions` got `pillsOnly` (replaces `quiet`); the line shows its pills only when it has boosts. Checked in the browser (test message deleted).

## Step 5b: quoted replies in Chat (2026-12-04)

- Migration 0042 (`chat_messages.reply_name`, `reply_text`, nullable) applied to production with the owner's OK. "Reply" is in the line's "..." menu (all lines); the composer shows a "Replying to <name>" strip with the first line and an X; the sent bubble shows a quote block (bar on the left, name, 2 lines). The quote is a copy taken when sending (like Basecamp; owner chose this): it outlives edits and deletes of the original. `sendChat` reads `replyTo` and only quotes a line of the same room and project (else it sends plain); `quoteText` cuts at 200 characters and says "Attachment" for a files-only line. The menu and the composer talk through a browser event (`REPLY_EVENT` in `src/lib/chat.ts`). Tests: unit (`quoteText`), integration (quote saved, cut, foreign id ignored, quote survives the original). Checked in the browser (reply, strip, quote, cancel; test message deleted). Not built: tap a quote to jump to the original. Review counter: 2 of 3. Next: 5c Card Table extras.

## Step 5c: Move, Copy and Close comments on a card (2026-12-04)

- Migration 0043 (`cards.comments_closed`, boolean default false) applied to production with the owner's OK. The card page's "..." menu now follows Basecamp's order: Edit card, hold, Copy link, Copy..., Move..., Close comments (becomes Open comments), Delete. Copy... and Move... open a dialog (`card-transfer-dialog.tsx`): pick one of the project's Card Tables (`listCardTargets`) and a column. `moveCardToTable` moves the same card (its comments, subtasks, boosts and links come along; it goes to the end of the column, off hold, and lands on the card at its new address because the table is in the URL); `copyCard` makes a new card with the same title, notes, due day, people and open subtasks, "added by" the copier, no comments or boosts. Both stay inside the project (owner's choice), check membership and that the column is in a switched-on Card Table of this project, and write an Activity row. `setCommentsClosed` and `addCardComment` refuse new comments on a closed card; the page says "Comments are closed on this card." Tests: new `tests/integration/cards-transfer.test.ts` (copy, move, another project refused, close and reopen comments). Checked in the browser: menu items, Copy dialog, copy landed on the new card, Close comments and Open comments (test copy deleted); Move not clicked in the browser (only one table in the test project; covered by the integration test). The card tile's "..." (move to a column) is unchanged. Review counter: 3 of 3, Review 28 next (5a to 5c).

## Review 28 (2026-12-04)

Diff a4fc91f..b892851 (5a edit, 5b replies, 5c move, copy, close comments; the chat menu redo and the emoji row) plus dead-code check (knip clean, 94 lint warnings unchanged, no leftovers of chat-edit, chat-delete or `quiet`). Fixed: (1) saving a chat edit with the same text no longer marks it "(edited)" (`editChat` compares; test); (2) the "..." menu forgets the Delete question when it closes (`Popover` got `onOpenChange`; checked in the browser); (3) boosting from the menu uses a transition, ignores a failed call and refreshes; (4) the Move and Copy button is off when the table has no column; (5) the component is `ChatLineView` (the type is `ChatLine`). Known and chosen: a reply's quote is a copy, so a deleted message's text stays in replies that quoted it (like Basecamp). `CLAUDE.md` still says "magic links" (owner not yet asked). Counter: 0 of 3. Next: section 6 (Roadmap and Check-ins extras).

## Step 6a: edit, delete and hide Check-in answers (2026-12-04)

- Migration 0044 (`checkin_answers.edited_at`; new table `checkin_answer_hides`: answer, user) applied to production with the owner's OK. Each answer on the question page has a "..." menu (`answer-item.tsx`). Your own answer: Edit (in place, Save and Never mind; same text is not an edit; "(edited)" tag) and Delete (asks first; gone for everyone, for good; the question is open for you again; its "answered" Activity row stays). Someone else's answer (an Admin too): "Hide from me" (asks first; gone from your view only, for good, no way back; others still see it and it still counts as answered). Only the author edits (owner's choice). `editAnswer` and `removeAnswer` check membership; edit and hide write no Activity row. Tests: integration (author-only edit, same text, blank, other project, hide vs delete, counts, stranger). Checked in the browser: menu (Edit, Delete), in-place edit box (cancelled). Hide menu not clicked in the browser (only one answer, by the test user). Review counter: 1 of 3. Next: 6b replies to answers, or the owner's pick. `CLAUDE.md` sign-in line fixed (the file is git-ignored, so not in the repo).

## Step 6b: replies under a Check-in answer (2026-12-04)

- Migration 0045 (new table `checkin_answer_replies`: answer, author, body, created at; cascade with the answer) applied to production with the owner's OK. Under each answer: its replies (name, date, text; plain text, 5000 characters) and a "Reply" link that opens a small box (Reply, Never mind, Escape). Any member can reply, not only the people asked; an Admin too. Posting writes an Activity row (verb "replied", on the question). Only the author deletes a reply (an Admin cannot; owner's choice): "..." menu, asks first, for good. No edit. A hidden answer's replies are hidden with it. `replyToAnswer` and `deleteReply` check membership, the project and that the tool is switched on. Tests: integration (member who was not asked replies, logged, blank and other project refused, only the author deletes, replies go with the answer, stranger refused). Checked in the browser: reply posted and shown, menu, delete asks, deleted (test reply removed). Phone width not checked. Review counter: 2 of 3. Next: 6c Roadmap comments on objectives, then the review.

## Step 6b+: boosts on Check-in answers and replies (2026-12-04)

- No migration. Two new boost keys, `checkin_answer` and `checkin_answer_reply` (`src/lib/reactions.ts`, project lookup in `subject.ts`, orphan cleanup in `sweep-core.ts`'s `BOOST_TABLE`, so boosts of a deleted answer or reply are swept like every other kind). Each answer and each reply shows the usual boost pills and quick emoji row (`Reactions`); the question page loads both in two queries. Test: integration (member boosts an answer and a reply, other project refused, take back). Checked in the browser (boost and take back on an answer). Review counter: 2 of 3 (counted with 6b). Next: 6c Roadmap comments on objectives (new objective page, migration 0046 `objective_comments`; owner OK'd the migration and the page).

## Step 6c: comments on Roadmap objectives (2026-12-04)

- Migration 0046 (new table `objective_comments`: objective, author, body, created at; cascade with the objective) applied to production with the owner's OK. New page `roadmap/[toolId]/o/[objectiveId]` (owner chose a page, not the dialog): title, status, owner, dates, description, key results (status icon plus a hidden status name), then the comments with boosts and the comment box. In the Objectives list the title is a link to it, with a small comment count after it when there are any. Any member (an Admin too) can comment; posting writes an Activity row ("commented on the objective ..."). `addObjectiveComment` checks membership, project and that the tool is on; no edit or delete of comments (like events). New boost key `objective_comment` (project lookup, sweep). Tests: integration (a member comments, logged, blank and other project refused, counted in the list, `getObjective` null for another project or tool, stranger refused, comments go with the objective). Checked in the browser: link from the list, page, comment posted, count in the list (test comment removed). Phone width not checked. Review counter: 3 of 3, so Review 29 is next (6a, 6b, 6c).

## Review 29 (2026-12-04)

Diff a0f014d..5db8fbc (6a to 6c, boosts on answers and replies) plus dead-code check (knip clean, 94 lint warnings unchanged, no stray files). No Must fix. Fixed: (1) deleting your own answer now says it also deletes its replies ("This also deletes 2 replies."); (2) `getQuestion` loads only this page's hides, not all of the viewer's; (3) the "..." menu with an ask-again Delete is one component, `confirm-menu.tsx`, used by answers, replies and chat lines (was three copies; checked in the browser on both pages); (4) the objective page is reached from the Timeline too: the Edit objective dialog has an "Open page and comments" link. Also corrected: the Roadmap tile on the project page does link (my earlier "no link" was a loading-time slip). Not checked: phone width of the answer menu, the reply box and the objective page. Counter: 0 of 3. Next: the rest of section 6 (the owner picks), then 8, then 1 and 7.

## Step 6d: the Roadmap link shown on to-do, card and event pages (2026-12-04)

- No migration. A to-do, card or event that a key result links to now shows a chip "Roadmap: Objective › Key result" (target icon) under its details, above the boosts; it opens that objective's page. Nothing shows when it is not linked; a switched-off Roadmap is skipped. `listRoadmapOf(projectId, kind, itemId)` in `src/server/roadmap/queries.ts` (one query) and the server component `roadmap-chips.tsx`, used by the three item pages. Test: integration (linked item gets the chip with the right address; another item, kind, project or a removed Roadmap gets none). Checked in the browser on all three pages (test links on "Buổi huấn luyện 1"). Phone width not checked. Review counter: 1 of 3. Next: 6e the "all linked items are done" hint with a Mark done button.

## Where we stopped (2026-12-04, end of session)

Section order from the owner: 2, 3, 4, 5, 6, 8, then 1 and 7. Done: 2, 3, 4, 5 (5a to 5c), and in section 6: 6a, 6b (with boosts), 6c, Review 29 and its fixes, 6d. Last commit: `4a4decf` on `claude/work`, pushed. Review counter: 1 of 3 (6d). The owner opens the PR and merges; Claude never does.

**Rest of section 6 (plan approved by the owner, in this order; notifications and emails are left to section 7):**

- 6e "All linked items are done" hint on a key result, with a **Mark done** button (uses `setKeyResultStatus`; the status never changes by itself). No migration.
- 6f Link files and messages to key results: migration 0047 (`roadmap_links.file_id`, `message_id`, keep the "exactly one target" check); picker gets File and Message; they show as chips only and do not count toward progress (owner OK'd). Ask before the migration. **Review 30 after 6f.**
- 6g Owner and effort roll-ups: a third Roadmap tab, People (per owner: counts by status, effort S/M/L on open key results, an Unassigned row). No migration.
- 6h Quarter filter on Objectives and Timeline (picker Q1 2027 with arrows; objectives whose dates overlap; All is the default). No migration. The Quarter zoom already exists.
- 6i Export CSV in the Roadmap "..." menu (one row per key result; UTF-8 with BOM; built in the browser). No migration.
- **Review 31 after 6i.**
- 6j Drag a Timeline bar to reschedule (sideways moves dates, edges resize, vertical stays reorder; saves on release, no Activity row). No migration. Riskiest: check mouse and touch.
- 6k Bookmark button on a Check-in question (`BookmarkKind` gets "checkin_question"). No migration.
- 6l The 3 latest answers on the project home Check-ins card. No migration.
- **Review 32 after 6l.**
- 6m Rich-text answers (the message editor; old plain answers still display; replies stay plain). No migration. Last.
- Left out on purpose: dependencies between items (big, little value for 5 people), and notifications and emails (section 7).

Then section 8 (project settings, leave and delete project, trash page, webhooks), then 1 (dark/light/device mode, Support link, profile photo) and 7 (Pings, email notifications, "notify N people", Watch, Bubble up).

Open questions for the owner: which 404 look they mean for dark mode (ask before planning dark mode). Known not checked in the browser: phone width of the new Check-in answer menu and reply box, the objective page, the Roadmap chips, the chat "..." menu, repeat chips and the Move dialog; a scheduled post appearing live for others; Move to another Card Table.
