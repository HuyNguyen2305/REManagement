# Memory

Project facts and decisions. The single source of truth (the old `docs/PLAN.md` was deleted).

## Goal

A Basecamp-inspired project management app with its own name and look. Target: the team uses it daily.

## Scope

- Single company: a ~5-person lighting-design team. Free to run.
- No guests or clients in v1.
- English UI; all text must handle Vietnamese (diacritic fonts, accent-insensitive search).

## Roles

- Admin and Member.
- Only project members see a project; Admins see all projects.
- Anyone can create a project.
- Deactivated users can't sign in, but their content stays.
- Sign-in is email + password (changed 2026-12-01 from magic links: the free-plan email limit blocked sign-in, and 5 people don't need email). No open sign-up. New people join by invite, or an Admin adds them at `/admin/users` with a temporary password (no email sent). The first Admin is created by hand: in Supabase Auth > Users, add the user with a password and Auto confirm, sign in once, then set `role = 'admin'` on their `users` row.

- Invites (step 5): per project, any member or Admin can create one. No email is sent: the inviter copies the link (shown once, works once, expires in 7 days; only its hash is stored). Accepting while signed out creates the Supabase account (service-role key, server only), the invitee picks a password, and joins signed in. An invited email that already has an account must sign in first, then open the link again. Admins deactivate or reactivate users at `/admin/users`; deactivating doesn't end a live session until the next page load.

## Phase 1 tools

- **Files** (most used): per-project folders, uploads to Supabase Storage, versions, comments, image and PDF previews.
- **To-dos**: multiple assignees, due date, notes, comments, open or done. No columns, no subtasks.
- **Message board** (copy of Basecamp, decided 2026-12-02): title + rich text + comments, categories with an emoji (five defaults per project, editable), pinned posts, sort (Newest post, Latest comment, A-Z), live filter. Authors edit their own posts; Admins edit any; any member can pin.
- **Calendar** (the Schedule tool, renamed 2026-12-02; id stays `schedule`): Basecamp-style Agenda and 6-week Calendar views, events with start and end, All day, people and notes. Events and to-do due dates on one calendar come with step 19. The owner wants exact functional copies of Basecamp tools.
- **Activity feed**: every create, complete, comment or upload writes an Activity row.

Across tools: 30-day trash; in-app notifications (email later). Group chat comes next after phase 1.

## Stack

Next.js (App Router) + React + TypeScript, Tailwind + shadcn/ui, Supabase Postgres + Auth (email + password), Drizzle ORM, Tiptap, Supabase Storage, Vercel, Vitest + Playwright, ESLint + Prettier.

- Files go to Supabase Storage (private bucket `files`) on signed upload links, straight from the browser, never through a route. Chosen over Cloudflare R2 because R2 needs a credit card; limit is 50 MB per file on the free plan. To lift it: Supabase Pro, or swap `src/lib/storage.ts` for an S3 provider (R2 code is in git history, commit bf053c4).
- Supabase Storage was rejected: 1 GB free storage and a 50 MB per-file cap are too small for lighting-design files.

## Customisable tools (after step 6)

A new project is blank. Members (or Admins) turn tools on and off: the `+ Add a tool` tile on the project page, or `Customize tools` in the project's `…` menu (`/projects/[id]/tools`, On/Off switches). Stored in the `project_tools` table: a project can hold several tools of one kind, each renameable and with its own content (kinds from `src/lib/tools.ts`: files, todos, messages, schedule; migrations 0018-0019 replaced the old `projects.tools` and `tool_names` columns). Latest activity is always shown. Turning a tool off must never delete its data. All dates show in Asia/Ho_Chi_Minh (`src/lib/format.ts`). Nav and floating panels use the `paper` colour (same in light and dark). Layout copies Basecamp: no top bar (wordmark far left, project search centre, Pings far right, all floating on the ground, like Basecamp), fixed bottom bar (account menu at the left: name, hue slider, Sign out; the rest empty for now), and one full-height flat `Workspace` panel (notebook grid, dark-on-paper colours inside) between them. Panel top row (`PanelBar`) holds Invite people left and the `…` menu right. The `+` add-tool tile sits beside the last tool card on the same row. Keep UI text minimal: titles and icons, no explanatory sentences.

## Proportions (measured in Basecamp at 1920px wide)

Project panel ~1088px (`max-w-[68rem]`), content inset 40px; title 36px; tool headings 18px; Latest activity 28px; tool cards 325px square, 16px gaps; `+` tile 40px; search 300x40. Home: left column 16rem, panel 460px with one project card per row (~173px tall, 20px titles), right column 22rem; 40px gaps.

## Footer, account menu and + tile (measured in Basecamp)

Bottom bar 48px tall, avatar 32px at 10px from the left; the avatar opens a plain menu above it (270px wide, icon + label rows). Ours: background-colour slider and Log out. The `+` tile is 48x48, dashed, radius 8, level with the cards' top edge (it uses the same heading-height spacer as the tool columns).

## Layout (from Basecamp, UI overhaul after step 6)

See the auto-memory note `design-pattern-basecamp-rem`. Home: actions left, project cards (with member avatars) middle, recent activity right. Project page: title, description, collapsible people + invite panel, tool cards grid, latest activity (real Activity rows). Nav pill has a project search (accent-insensitive, in the browser for now). Shared pieces: `Avatar`, `AvatarStack`, `ListRow`, `EmptyState`, `ActivityList`.

## Look (set in step 6, from the REM Studio site rem-design.co, with the installed design skills)

- Flat light-grey ground (about #e0e1e1), navy ink, royal-blue accent (`oklch(0.42 0.17 264)`). Light mode only (no dark mode). The ground has soft glows from the REM hero in each person's own hue: `users.bg_hue` (0-360, default 264), changed with the rainbow slider in the bottom-left account menu (live preview, saves on release). Pings (top right) are notifications: placeholder until step 21. Small radii (0.5rem), no heavy shadows.
- Font: JetBrains Mono (OFL, covers Vietnamese) for all text, loaded from `src/app/fonts/`. User content (project names, messages) always stays mono.
- Display font: Matrix Sans Print (OFL, round-dot 5x7, covers all Vietnamese letters; woff2 in `src/app/fonts/`) via `--font-display` and the `display-title` class: fixed English labels and page titles only, uppercase, one weight. The `REMSTUDIO` wordmark is a PNG made from the Nothing 5x7 font (`src/assets/wordmark-*.png`, `Wordmark` component): its licence allows images, not serving the font as a web font (section 2.5), and it lacks Vietnamese. Never put the Nothing font in the app. `assets/` (downloads) is git-ignored.
- Floating translucent pill nav (`REMSTUDIO` wordmark, Projects, Users for Admins, Sign out), a menu below 640px. The sign-in page has the blue blob gradient hero.
- Linked cards lift 2px on mouse hover and press on touch; 44px touch targets on phones; inputs 16px on phones (no iOS zoom).

## Files storage (step 7)

Browser PUTs the file to a signed Supabase Storage link (private bucket `files`, max 50 MB), from `src/lib/upload-client.ts` (progress, cancel, 3 tries). The link comes from `startUpload` in `src/server/files/uploads.ts`, which checks membership first. Keys are `projects/<projectId>/<random id>`: Supabase rejects non-ASCII keys, so the real (Vietnamese) filename lives in the file record (step 8) and is used for display and as the download name (`cleanFilename`). Download links last 5 minutes (`signDownload`). Abort only accepts keys under that project. Live round trip test: `tests/unit/storage-live.test.ts` (runs when `.env.local` has the Supabase keys). File records, folders and download actions come in step 8.

## Known limits

- Invite links are the proof: whoever opens one can join as the invited email, so a member can add an address they don't own. Fine for a trusted team; before outside users, join only after the first sign-in.
- The database is Supabase-only (`unaccent` lives in the `extensions` schema).

## Folders and files (step 8)

Tables `folders` (parent_id nests; null = project root) and `files` (display name, size, mime, `storage_key`, uploader), both RLS on. Route `/projects/[id]/files/[toolId]/[[...folder]]`: one folder id per URL, breadcrumb built from the folder tree; that Files tool must be on. Upload: `UploadZone` sends each file with `uploadFile`, then `saveFile` records it plus an "uploaded" Activity row; creating a folder writes a "created" row. Download is a form action that redirects to a 5-minute signed link (`downloadFile`). Folders can be renamed, not moved. Delete, versions and trash come in step 9. File size in the row is what the browser reported (display only; the 50 MB cap is enforced by storage and checked again in `saveFile`).

## Later

- Calendar: Repeat (recurring events), Link and "Circle event" buttons, multi-day event bars across the grid. Message board: drafts, scheduled posting, "notified N people" (step 21).

- Basecamp project extras: Project settings (edit name/description), Leave this project, trash page, Delete project, webhooks, Notifications on, Add another tool / external link, rename and reorder tools (with Files, step 8)
- Basecamp extras outside phase 1: Card Table, Chat, Pings, Notes, Bookmarks, Spotlights, bottom bar (My Tasks / My Events: with steps 15 and 19)
- Toolbar row (`+ New`, filter chips, sort, filter box, grid/list toggle) and comment-count badge: build with the first tool that needs them (Files, step 8)

- "Back to top" button (seen in Basecamp 2026-12-02): a small "↑ Back to top" button, bottom-left above the bottom bar, shown after the page is scrolled; scrolls smoothly to the top and respects reduced motion. Not built yet: add it to the shared layout once the sticky search row (see progress.md) is done.

- Group chat (next after phase 1)
- Email notifications

## Working space and file panels (decided 2026-11-30)

Every page inside the app uses the same panel width (`PageFrame` in `src/components/workspace.tsx`, 68rem). Only a special tool that needs more room passes `wide` (90rem); none does yet. Home keeps its own 3-column layout. Files: no `source` column (the owner decided files don't need one; migration 0008 drops it). The Files tool lists every file row in the project. On a folder or file panel, clicking the panel opens it (folder opens, file downloads, until previews in step 10), and clicking the name opens a small dropdown with a text field and Save / Never mind to rename (`RenameName`).

## Tool cards on the project page (decided 2026-11-30)

A tool card is one clickable panel: clicking it opens the tool (only Files has a page so far); clicking its name opens a small dropdown (text field, Save, Never mind) that renames the tool for this project only (`projects.tool_names`, `toolName()` in `src/lib/tools.ts`, `renameTool`). The custom name shows on the card, the Add a tool list, Customize tools and the Files page. The Files card previews the five newest files from every source. Hovering a card lifts it 2px and darkens its border and shadow slightly (150ms, off under reduced motion). Folder and file rename stays too.

## Files: versions and trash (step 9)

- `file_versions` holds every upload including the first; `files.storageKey/size/mimeType` mirror the newest. Old versions are kept until the file is purged.
- Trash is a `deletedAt` flag on files and folders. A folder trashes its whole tree with one shared timestamp, and restoring it brings back exactly that set. Any member can trash and restore. The 30-day purge (and deleting storage objects) is step 22.
- File page: `/projects/<id>/files/<toolId>/f/<fileId>`; trash page: `/projects/<id>/trash` (project "..." menu).

- Later (Calendar event page, from Basecamp): notify list on an event (who is told when someone comments, Add/remove people, Notify me), Bookmark, boosts (small emoji reactions).

- Decision (2026-12-02): tools are multi-instance. Any number of tools of one kind per project (two Files tools called Drawings and Contracts), each with its own name and content; every content table has a required `tool_id`. URLs carry the tool id: `/projects/<id>/<kind>/<toolId>/...` (kind folders `files`, `todos`, `messages`, `schedule`). Removing a tool only sets `removed_at` (hidden, content kept, read-only until turned back on). Access: `requireTool` (pages) and `toolGate` (actions) in `src/server/access.ts`; `findTool` and `inActiveTool` in `src/server/tool-lookup.ts`. Adding, renaming, removing and restoring a tool each write an Activity row.
- Later (External links): more services (Figma, Slack, Notion, GitHub, ...) with their own icons, a custom image and description per link, trash for links (step 22). Google links inside Docs & Files (B2) get their own table; comments on them come after.
- Later (Google links): comments on a link, rich-text notes, Move, Copy, Archive, Bookmark; more link kinds (Basecamp links Adobe, Airtable, Box, Dropbox, Figma, Notion, OneDrive and others in the same New menu).
- Later (Chat): reactions, quoted replies, @mentions, attachments, voice notes, emoji picker, "Notify me when people chat", bubble up, edit a message, trash for chat (step 22), live push instead of the 10-second refresh, collapse chat lines in the Activity feed.
- Later (Roadmap tool, owner request 2026-12-02): a Roadmap tool with OKRs, task status and a Gantt chart, linked to many other tools in the project (to-dos, Card Table, Calendar, Files, messages). Not a Basecamp tool, so no page to copy. Plan it after Card Table (steps D and E): what it shows, how items link to the other tools, tables, migration question first.
- Decision (2026-12-02): deleting a tool from its card is permanent and forced behind a confirmation: Admin only, always type the tool's name. "Turn off" in Customize tools stays as the hide. Plan: after Card Table step D, its own PR (cascade rows, remove Storage files, Activity row, tests).
- Later (Card Table): drag columns in Triage/Not now/Done, touch dragging, archive and trash for cards and columns (step 22), watch a column, column description, live drag preview, wormhole.
- Decision (2026-12-02, Card Table full, step E, one PR not two): notes are rich text (Tiptap, same as Message board); a subtask has one optional assignee now, several later; Not now and Done become narrow right-edge rails with their own pages, like Basecamp; features first, design pass later with the imported skills.
- Later (Card Table full): several assignees per subtask, Copy and Move a card to another table, Close comments, Archive and Trash (step 22), Bubble up, change log, watch a column, notifications for comments and assignment, On hold divider in Triage, live drag preview.
- Later (Roadmap): comments on objectives, quarter view, owner and effort roll-ups, export, notifications, drag ordering. Timeline later: drag to reschedule, dependencies, zoom, jump to today. Step 3 Links (to-dos, cards, events; automatic progress) are next.
- Later (Automatic Check-ins, owner request 2026-12-03): the last tool the owner wants to add, as in Basecamp (the owner had its Automatic Check-ins page open in Chrome). Step 1 (questions and schedule) and step 2 (answers, open prompts) built 2026-12-03. Notes in memory `basecamp-check-ins`.
- Later (Roadmap links): link files and messages, a hint when all of a key result's linked items are done, links shown on the to-do, card and event pages.
- Later (Check-ins): edit or delete an answer, replies, rich-text answers, emails and notifications (step 21), answers feed on the front page, a Bookmark button.
- Later (Docs): notifications, docs on a draft-aware trash. Done 2026-12-04: tables and pictures in the body, blank drafts purged by the Clean-up sweep, the Grid/List switch on the home card.
- Queue (owner, 2026-12-04, in this order, each planned first): (1) another external link to https://rem-design.co/ with the stored REM Studio logo; (2) Unicode emojis, only a few popular ones; (3) attach file in Chat; (4) the rest of the Docs editor features, the owner has Basecamp's docs open to copy from; (5) plan the User settings (bottom-left corner) and the footer features. The owner opens the PR for `claude/work` (pushed at 55fe96c) and merges it.
- Later (2026-12-04, owner): Appearance light / dark / device under the colour slider (needs a real dark palette; the paper sheets are light by design today). Support link; (files and Google links are bookmarkable since 2026-12-04; external links are not) (My Notes, My Events, My Activity, My Drafts and My Bookmarks are built).
- Dropped (owner, 2026-12-04): the My Boosts page. Boosts themselves (the rocket on posts and chat) stay.
- Plan (My Bookmarks, ready to build, nothing built yet; Basecamp reference seen 2026-12-04): a fifth footer panel. Title, "Sort by date saved" menu, Filter box, then rows: icon, title, project, "Saved today 2:38pm". It needs (1) a `bookmarks` table: user id, item kind (doc, message, card, event, to-do, file), item id, project id, saved at, one row per person and item; (2) a Bookmark toggle on each of those pages (on the page or in its "..." menu: owner to choose); (3) the panel, reusing the footer panel host and plain-data loaders (`server/footer-data.ts`). Rules: a person sees and changes only their own bookmarks; no Activity row (private); an item that is deleted, trashed or in an archived project or switched-off tool is hidden from the list. Start with docs, messages, cards, events and to-dos. Open questions: which kinds first, and where the button sits.
- Later (2026-12-04, Review 24): a sweep that removes `bookmarks` rows whose item was deleted for good (messages, events, to-dos, cards); with the stray-storage-file sweep and boost cleanup.
- Idea (owner, 2026-12-04): the 404 "page not found" page looks good to the owner (there is no custom 404 file, so this is Next's default page); use how it looks as the idea for dark mode (section 1 of the Later plan, after sections 2 to 8). Ask the owner which look exactly (the dark one?) before planning.

- Section 6 plan (owner OK'd 2026-12-04): rest of Roadmap and Check-ins extras in the order 6e to 6m, listed in `vault/progress.md` under "Where we stopped". Notifications and emails stay in section 7. Dependencies between Roadmap items are deliberately left out.
