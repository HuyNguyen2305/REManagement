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
- No open sign-up: magic links go only to existing accounts (`shouldCreateUser: false`). New people join by invite (step 5). The first Admin is created by hand: add the user in Supabase Auth, sign in once, then set `role = 'admin'` on their `users` row.

- Invites (step 5): per project, any member or Admin can create one. No email is sent: the inviter copies the link (shown once, works once, expires in 7 days; only its hash is stored). Accepting while signed out creates the Supabase account (service-role key, server only), joins, and emails a magic link. Admins deactivate or reactivate users at `/admin/users`; deactivating doesn't end a live session until the next page load.

## Phase 1 tools

- **Files** (most used): per-project folders, uploads to R2, versions, comments, image and PDF previews.
- **To-dos**: multiple assignees, due date, notes, comments, open or done. No columns, no subtasks.
- **Message board**: title + rich text + comments. Authors edit their own posts; Admins edit any.
- **Schedule**: events and to-do due dates on one calendar.
- **Activity feed**: every create, complete, comment or upload writes an Activity row.

Across tools: 30-day trash; in-app notifications (email later). Group chat comes next after phase 1.

## Stack

Next.js (App Router) + React + TypeScript, Tailwind + shadcn/ui, Supabase Postgres + Auth (magic links), Drizzle ORM, Tiptap, Cloudflare R2, Vercel, Vitest + Playwright, ESLint + Prettier.

- Files go to Cloudflare R2 with presigned multipart uploads straight from the browser, never through a route.
- Supabase Storage was rejected: 1 GB free storage and a 50 MB per-file cap are too small for lighting-design files.

## Look (set in step 4 with the installed design skills)

- Style: minimal, functional (ui-ux-pro-max: Minimalism & Swiss Style for productivity tools).
- Primary colour: teal-700 (`oklch(0.511 0.096 186.391)`) in light mode, teal-400 in dark mode; neutrals from shadcn.
- Font: the owner will supply it; it must cover Vietnamese. Geist is a placeholder.
- Linked cards lift 2px on mouse hover and press on touch; 44px touch targets on phones; inputs 16px on phones (no iOS zoom).

## Later

- Group chat (next after phase 1)
- Email notifications
