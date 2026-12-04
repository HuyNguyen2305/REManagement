import "server-only";
import { sql } from "drizzle-orm";
import type { db } from "@/db";
import type { BookmarkKind } from "@/lib/bookmarks";
import type { ReactionType } from "@/lib/reactions";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const TRASH_DAYS = 30; // the same as the Trash page says

// What a boost or a bookmark of each kind points at. Fixed names here, never from the browser.
const BOOST_TABLE: Record<ReactionType, string> = {
  message: "messages",
  message_comment: "message_comments",
  chat: "chat_messages",
  file: "files",
  file_comment: "file_comments",
  doc: "documents",
  doc_comment: "document_comments",
  link: "drive_links",
  todo: "todos",
  todo_comment: "todo_comments",
  card: "cards",
  card_comment: "card_comments",
  event: "events",
  event_comment: "event_comments",
  checkin_answer: "checkin_answers",
  checkin_answer_reply: "checkin_answer_replies",
  objective_comment: "objective_comments",
};
const BOOKMARK_TABLE: Record<BookmarkKind, string> = {
  tool: "project_tools",
  doc: "documents",
  file: "files",
  link: "drive_links",
  message: "messages",
  event: "events",
  todo: "todos",
  card: "cards",
};

export type SweepCounts = {
  files: number;
  folders: number;
  links: number;
  docs: number;
  drafts: number;
  pictures: number;
  boosts: number;
  bookmarks: number;
};

const rows = (r: unknown) => r as unknown as Record<string, string>[];

// The deletes, inside the caller's transaction. Returns what was deleted and the Storage keys of the deleted files (to
// remove after the commit).
export async function purge(tx: Tx) {
  const cutoff = sql`now() - make_interval(days => ${TRASH_DAYS})`;
  const out: SweepCounts = {
    files: 0,
    folders: 0,
    links: 0,
    docs: 0,
    drafts: 0,
    pictures: 0,
    boosts: 0,
    bookmarks: 0,
  };
  const old = await tx.execute(sql`
    select storage_key as k, thumb_key as t from files where deleted_at < ${cutoff}
    union all
    select v.storage_key, v.thumb_key from file_versions v
      join files f on f.id = v.file_id where f.deleted_at < ${cutoff}
    union all
    select i.storage_key, null from document_images i
      join documents d on d.id = i.document_id where d.deleted_at < ${cutoff}`);
  const keys = rows(old).flatMap((r) => (r.t ? [r.k, r.t] : [r.k]));
  const del = async (table: string) =>
    rows(
      await tx.execute(
        sql`delete from ${sql.raw(table)} where deleted_at < ${cutoff} returning 1`,
      ),
    ).length;
  out.files = await del("files");
  out.links = await del("drive_links");
  out.docs = await del("documents");
  // A draft is private and was not trashed with its folder: take it out of the folder, or the delete below removes it.
  await tx.execute(sql`
    update documents set folder_id = null
    where posted_at is null
      and folder_id in (select id from folders where deleted_at < ${cutoff})`);
  out.folders = await del("folders");
  // A draft with no title and no text that was started over a day ago (a "Start a new doc" that was left). Its pictures
  // go with it.
  const blank = sql`posted_at is null and title = '' and body = '' and created_at < now() - interval '1 day'`;
  const blankKeys = rows(
    await tx.execute(sql`
      select storage_key as k from document_images
      where document_id in (select id from documents where ${blank})`),
  );
  keys.push(...blankKeys.map((r) => r.k));
  out.drafts = rows(
    await tx.execute(sql`delete from documents where ${blank} returning 1`),
  ).length;
  // A picture that a doc's body no longer uses (taken out while editing). One day's grace, so a picture added in an
  // editor that has not saved yet is not taken away.
  const unused = rows(
    await tx.execute(sql`
      delete from document_images i using documents d
      where d.id = i.document_id and i.created_at < now() - interval '1 day'
        and position(i.id::text in d.body) = 0
      returning i.storage_key as k`),
  );
  out.pictures = unused.length;
  keys.push(...unused.map((r) => r.k));
  for (const [type, table] of Object.entries(BOOST_TABLE))
    out.boosts += rows(
      await tx.execute(sql`
        delete from reactions r where r.subject_type = ${type}
          and not exists (select 1 from ${sql.raw(table)} x where x.id = r.subject_id)
        returning 1`),
    ).length;
  for (const [kind, table] of Object.entries(BOOKMARK_TABLE))
    out.bookmarks += rows(
      await tx.execute(sql`
        delete from bookmarks b where b.kind = ${kind}
          and not exists (select 1 from ${sql.raw(table)} x where x.id = b.item_id)
        returning 1`),
    ).length;
  return { counts: out, keys };
}
