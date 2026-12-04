import {
  type AnyPgColumn,
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { REPEATS } from "@/lib/calendar";

const userRole = pgEnum("user_role", ["admin", "member"]);

// RLS on with no policies on every table: blocks Supabase's public API (anon key). The app connects as the owner role, which bypasses RLS.
// id matches the Supabase Auth user id (auth.users.id); the row is created on first sign-in.
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  avatarUrl: text("avatar_url"),
  jobTitle: text("job_title"), // optional, e.g. "Lighting designer"; the person edits it in My Profile
  role: userRole("role").notNull().default("member"),
  bgHue: integer("bg_hue").notNull().default(264), // hue (0-360) of the page background glow; each person picks their own
  deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}).enableRLS();

// My Notes: one private scratch note per person. Its own table, so the big text is not read on every request with the user.
export const userNotes = pgTable("user_notes", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull().default(""),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}).enableRLS();

// My Bookmarks: pages a person saved. kind is a BOOKMARK_KINDS value, itemId the row's id in its own table (no foreign
// key: it points at six tables; the list reads the item live and hides one that is gone). One row per person and item.
export const bookmarks = pgTable(
  "bookmarks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    itemId: uuid("item_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex().on(t.userId, t.kind, t.itemId)],
).enableRLS();

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  description: text("description"),
  createdById: uuid("created_by_id")
    .notNull()
    .references(() => users.id),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}).enableRLS();

export const memberships = pgTable(
  "memberships",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.projectId, t.userId] }),
    index().on(t.userId),
  ],
).enableRLS();

export const invites = pgTable("invites", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  tokenHash: text("token_hash").notNull().unique(), // SHA-256 of the invite link token; the raw token is never stored
  invitedById: uuid("invited_by_id")
    .notNull()
    .references(() => users.id),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
}).enableRLS();

// One row per create, complete, comment or upload; powers the Activity feed.
export const activity = pgTable(
  "activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id),
    verb: text("verb").notNull(), // created | completed | commented | uploaded | ...
    subjectType: text("subject_type").notNull(), // project | file | todo | message | event
    subjectId: uuid("subject_id").notNull(),
    summary: text("summary").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId, t.createdAt)],
).enableRLS();

// A tool on a project's home screen. A project can hold several of one kind (two Files tools named "Drawings" and
// "Contracts"); each has its own content. kind is a key of src/lib/tools.ts. removedAt: taken off the home screen,
// content kept, so adding it back brings everything back.
export const projectTools = pgTable(
  "project_tools",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    name: text("name").notNull(),
    position: integer("position").notNull().default(0),
    // How a Docs and Files tool shows its items, on its page and on the home card: grid | list. Other tools ignore it.
    view: text("view").notNull().default("grid"),
    removedAt: timestamp("removed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId, t.position)],
).enableRLS();

// Folders nest by parentId (null = the project's root). Step 9 adds trash (deleted_at).
export const folders = pgTable(
  "folders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id").references((): AnyPgColumn => folders.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Trash: set when trashed (a folder and everything in it share one timestamp); null = live.
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedById: uuid("deleted_by_id").references(() => users.id),
  },
  (t) => [index().on(t.projectId, t.parentId)],
).enableRLS();

// One row per uploaded file. name is the real (Vietnamese-safe) name; storageKey is ASCII (see lib/upload-keys.ts).
export const files = pgTable(
  "files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    folderId: uuid("folder_id").references(() => folders.id, {
      onDelete: "cascade",
    }),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    mimeType: text("mime_type").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    // A small copy of an image for the Files grid (null: none, show the original).
    thumbKey: text("thumb_key"),
    uploadedById: uuid("uploaded_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedById: uuid("deleted_by_id").references(() => users.id),
  },
  (t) => [index().on(t.projectId, t.folderId)],
).enableRLS();

// Every upload of a file, the first included. files.storageKey/size/mimeType mirror the newest one.
export const fileVersions = pgTable(
  "file_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    size: bigint("size", { mode: "number" }).notNull(),
    mimeType: text("mime_type").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    thumbKey: text("thumb_key"),
    uploadedById: uuid("uploaded_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.fileId)],
).enableRLS();

// Plain-text comments on a file (all versions share them).
export const fileComments = pgTable(
  "file_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fileId: uuid("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.fileId, t.createdAt)],
).enableRLS();

// A to-do list on a project's To-dos tool. Step 22 adds trash; until then lists are not deleted.
export const todoLists = pgTable(
  "todo_lists",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId)],
).enableRLS();

// projectId repeats the list's project so every query can be scoped to the project without a join.
export const todos = pgTable(
  "todos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listId: uuid("list_id")
      .notNull()
      .references(() => todoLists.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    dueOn: date("due_on", { mode: "string" }), // a calendar day, no time zone
    completedAt: timestamp("completed_at", { withTimezone: true }), // null = open
    completedById: uuid("completed_by_id").references(() => users.id),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.listId), index().on(t.projectId)],
).enableRLS();

export const todoComments = pgTable(
  "todo_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    todoId: uuid("todo_id")
      .notNull()
      .references(() => todos.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.todoId, t.createdAt)],
).enableRLS();

// Several people can share one to-do.
export const todoAssignees = pgTable(
  "todo_assignees",
  {
    todoId: uuid("todo_id")
      .notNull()
      .references(() => todos.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.todoId, t.userId] })],
).enableRLS();

// A label for posts, with an emoji. Each project has its own set (seeded with five on creation).
export const messageCategories = pgTable(
  "message_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    emoji: text("emoji").notNull(),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId)],
).enableRLS();

// A post on a project's Message board. body is sanitised HTML from the editor. Step 22 adds trash.
export const messages = pgTable(
  "messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    categoryId: uuid("category_id").references(() => messageCategories.id, {
      onDelete: "set null",
    }),
    pinnedAt: timestamp("pinned_at", { withTimezone: true }), // null = not pinned
    title: text("title").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId, t.createdAt)],
).enableRLS();

export const messageComments = pgTable(
  "message_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => messages.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.messageId, t.createdAt)],
).enableRLS();

// An event on a project's Calendar. Wall-clock in the team's zone: dates are days, times are "HH:MM", no time zone maths.
// startTime null = an all-day event. Step 22 adds trash; until then events are deleted for good.
export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    startOn: date("start_on", { mode: "string" }).notNull(),
    endOn: date("end_on", { mode: "string" }).notNull(),
    startTime: text("start_time"),
    endTime: text("end_time"),
    link: text("link"), // an optional web address (a meeting room, a document)
    circled: boolean("circled").notNull().default(false), // marked as important
    repeat: text("repeat", { enum: REPEATS }), // null = happens once
    repeatUntil: date("repeat_until", { mode: "string" }), // null = never ends
    notes: text("notes").notNull().default(""),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId, t.startOn)],
).enableRLS();

export const eventParticipants = pgTable(
  "event_participants",
  {
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.eventId, t.userId] })],
).enableRLS();

export const eventComments = pgTable(
  "event_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.eventId, t.createdAt)],
).enableRLS();

// A link on the project home's "External links" row (Google Drive, Docs, Sheets, Slides or any site). service is a key of
// src/lib/links.ts. Links are deleted for good until step 22 adds the trash.
export const externalLinks = pgTable(
  "external_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    service: text("service").notNull(),
    name: text("name").notNull(),
    url: text("url").notNull(),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.projectId, t.createdAt)],
).enableRLS();

// A Google Drive / Docs / Sheets / Slides link shown among a Files tool's files (Basecamp's "link to files from Google Drive").
// kind: doc | sheet | slide | other (picks the icon). Trashed and restored like a file; folderId null = the tool's root.
export const driveLinks = pgTable(
  "drive_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    folderId: uuid("folder_id").references(() => folders.id, {
      onDelete: "cascade",
    }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    notes: text("notes").notNull().default(""),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedById: uuid("deleted_by_id").references(() => users.id),
  },
  (t) => [index().on(t.toolId, t.folderId)],
).enableRLS();

// A doc inside a Files tool (Basecamp's "Start a new doc"). body is sanitised HTML from the editor (same rules as messages).
// postedAt null = a draft: only its author sees it. Trashed and restored like a file; folderId null = the tool's root.
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    folderId: uuid("folder_id").references(() => folders.id, {
      onDelete: "cascade",
    }),
    title: text("title").notNull().default(""),
    body: text("body").notNull().default(""),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
    deletedById: uuid("deleted_by_id").references(() => users.id),
  },
  (t) => [index().on(t.toolId, t.folderId)],
).enableRLS();

// A picture inside a doc's body. The body holds <img data-image="id"> and never an address; the page swaps the id for a
// short-lived signed link, and only for ids of this doc. The object lives in Storage under storageKey.
export const documentImages = pgTable(
  "document_images",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    size: bigint("size", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.documentId)],
).enableRLS();

// Plain-text comments on a posted doc.
export const documentComments = pgTable(
  "document_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.documentId, t.createdAt)],
).enableRLS();

// A boost (Basecamp's rocket): one person's emoji on one thing. subjectType is a key of src/lib/reactions.ts. There is no foreign key to
// the thing (it can be one of many tables), so a deleted thing leaves its boosts behind unread; the project's delete removes them.
export const reactions = pgTable(
  "reactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    subjectType: text("subject_type").notNull(),
    subjectId: uuid("subject_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    emoji: text("emoji").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique().on(t.subjectType, t.subjectId, t.userId, t.emoji),
    index().on(t.subjectType, t.subjectId),
  ],
).enableRLS();

// One message in a Chat tool's room. Plain text. Deleted for good (until step 22) by its author or an Admin.
export const chatMessages = pgTable(
  "chat_messages",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    editedAt: timestamp("edited_at", { withTimezone: true }), // null = never edited; only the author edits
    replyName: text("reply_name"), // a reply quotes a copy of the line it answers (like Basecamp), so the quote outlives it
    replyText: text("reply_text"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.toolId, t.createdAt)],
).enableRLS();

// A file sent in a chat message (up to 5 each). Lives only in Chat, never in Docs and Files; deleted with its message
// (the stored file is removed by the delete action). thumbKey: a small copy of a large picture.
export const chatAttachments = pgTable(
  "chat_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    messageId: uuid("message_id")
      .notNull()
      .references(() => chatMessages.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull().unique(),
    thumbKey: text("thumb_key"),
    name: text("name").notNull(),
    size: bigint("size", { mode: "number" }).notNull(),
    mimeType: text("mime_type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.messageId)],
).enableRLS();

// A column of a Card Table tool. kind: triage (the top row, where new work lands), column (the ones people add and
// reorder), not_now and done (the two at the right edge). color is a key of src/lib/cards.ts. Only "column" ones are
// deleted (when empty) or dragged; position orders the "column" ones.
export const cardColumns = pgTable(
  "card_columns",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    color: text("color").notNull().default("none"),
    kind: text("kind").notNull().default("column"),
    position: integer("position").notNull().default(0),
    onHoldEnabled: boolean("on_hold_enabled").notNull().default(false), // shows the ON HOLD divider; cards below it are on hold
  },
  (t) => [index().on(t.toolId, t.position)],
).enableRLS();

// A card on a Card Table. position orders the cards inside their column. Deleted for good (until step 22).
export const cards = pgTable(
  "cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    columnId: uuid("column_id")
      .notNull()
      .references(() => cardColumns.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""), // sanitised HTML from the rich editor
    dueOn: date("due_on", { mode: "string" }), // a calendar day, no time zone
    onHold: boolean("on_hold").notNull().default(false),
    commentsClosed: boolean("comments_closed").notNull().default(false), // no new comments; the old ones stay
    position: integer("position").notNull().default(0),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    movedAt: timestamp("moved_at", { withTimezone: true })
      .notNull()
      .defaultNow(), // when it entered its column (the Done and Not now pages group by it)
  },
  (t) => [index().on(t.columnId, t.position)],
).enableRLS();

// Several people can share one card.
export const cardAssignees = pgTable(
  "card_assignees",
  {
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.cardId, t.userId] })],
).enableRLS();

// Plain-text comments on a card.
export const cardComments = pgTable(
  "card_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.cardId, t.createdAt)],
).enableRLS();

// A subtask: a small to-do on a card, with one optional person and an optional day.
export const cardSteps = pgTable(
  "card_steps",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    cardId: uuid("card_id")
      .notNull()
      .references(() => cards.id, { onDelete: "cascade" }),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    assigneeId: uuid("assignee_id").references(() => users.id),
    dueOn: date("due_on", { mode: "string" }),
    completedAt: timestamp("completed_at", { withTimezone: true }), // null = open
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.cardId, t.position)],
).enableRLS();

// A goal on a Roadmap tool. status is a key of src/lib/roadmap.ts; start and end are plain days (no quarters). position orders
// the objectives inside the tool. Deleted for good (until step 22); its key results go with it.
export const objectives = pgTable(
  "objectives",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    status: text("status").notNull().default("not_started"),
    ownerId: uuid("owner_id").references(() => users.id),
    startOn: date("start_on", { mode: "string" }),
    endOn: date("end_on", { mode: "string" }),
    position: integer("position").notNull().default(0),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.toolId, t.position)],
).enableRLS();

// A comment on an objective, from any member of the project.
export const objectiveComments = pgTable(
  "objective_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => objectives.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.objectiveId, t.createdAt)],
).enableRLS();

// A measurable part of an objective. effort is S, M or L (or null). Step 3 links these to to-dos, cards and events.
export const keyResults = pgTable(
  "key_results",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    objectiveId: uuid("objective_id")
      .notNull()
      .references(() => objectives.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status").notNull().default("not_started"),
    ownerId: uuid("owner_id").references(() => users.id),
    startOn: date("start_on", { mode: "string" }),
    endOn: date("end_on", { mode: "string" }),
    effort: text("effort"),
    position: integer("position").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.objectiveId, t.position)],
).enableRLS();

// A key result linked to one to-do, card or event of the same project: exactly one of the three is set. The targets cascade,
// so deleting a to-do, card or event removes its link. A key result's progress is how many of its links are done.
export const roadmapLinks = pgTable(
  "roadmap_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    keyResultId: uuid("key_result_id")
      .notNull()
      .references(() => keyResults.id, { onDelete: "cascade" }),
    todoId: uuid("todo_id").references(() => todos.id, { onDelete: "cascade" }),
    cardId: uuid("card_id").references(() => cards.id, { onDelete: "cascade" }),
    eventId: uuid("event_id").references(() => events.id, {
      onDelete: "cascade",
    }),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index().on(t.keyResultId),
    unique().on(t.keyResultId, t.todoId),
    unique().on(t.keyResultId, t.cardId),
    unique().on(t.keyResultId, t.eventId),
    check(
      "roadmap_links_one_target",
      sql`num_nonnulls(${t.todoId}, ${t.cardId}, ${t.eventId}) = 1`,
    ),
  ],
).enableRLS();

// A recurring question of a Check-ins tool. frequency: daily | weekly | biweekly | monthly. weekdays: 0 = Sunday to 6 = Saturday
// (several for daily; one for the others; monthly means the first such weekday of the month). at_time is "HH:MM" in the team's
// time. start_on anchors "every other week". pausedAt: stops asking, keeps the question.
export const checkinQuestions = pgTable(
  "checkin_questions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    text: text("text").notNull(),
    frequency: text("frequency").notNull(),
    weekdays: integer("weekdays").array().notNull(),
    atTime: text("at_time").notNull(),
    startOn: date("start_on", { mode: "string" }).notNull(),
    pausedAt: timestamp("paused_at", { withTimezone: true }),
    resumedAt: timestamp("resumed_at", { withTimezone: true }), // asking restarts from here, not from before the pause
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.toolId, t.createdAt)],
).enableRLS();

// The people a question is asked of.
export const checkinAskees = pgTable(
  "checkin_askees",
  {
    questionId: uuid("question_id")
      .notNull()
      .references(() => checkinQuestions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.questionId, t.userId] })],
).enableRLS();

// One person's answer to one asking of a question. for_date is the scheduled day it answers (the question's latest asking
// when they answered), so each person answers each asking once.
export const checkinAnswers = pgTable(
  "checkin_answers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    toolId: uuid("tool_id")
      .notNull()
      .references(() => projectTools.id, { onDelete: "cascade" }),
    questionId: uuid("question_id")
      .notNull()
      .references(() => checkinQuestions.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    forDate: date("for_date", { mode: "string" }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
  },
  (t) => [
    unique().on(t.questionId, t.userId, t.forDate),
    index().on(t.questionId, t.forDate),
  ],
).enableRLS();

// A short reply under an answer, from any member of the project.
export const checkinAnswerReplies = pgTable(
  "checkin_answer_replies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    answerId: uuid("answer_id")
      .notNull()
      .references(() => checkinAnswers.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index().on(t.answerId, t.createdAt)],
).enableRLS();

// An answer one person hid from their own view. For good: there is no way back. Others still see it.
export const checkinAnswerHides = pgTable(
  "checkin_answer_hides",
  {
    answerId: uuid("answer_id")
      .notNull()
      .references(() => checkinAnswers.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
  },
  (t) => [primaryKey({ columns: [t.answerId, t.userId] })],
).enableRLS();
