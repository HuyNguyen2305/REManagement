"use server";

import { sql } from "drizzle-orm";
import { db } from "@/db";
import { deleteObjects } from "@/lib/storage";
import { requireAdmin } from "@/server/access";

const TRASH_DAYS = 30; // the same as the Trash page says

// What a boost or a bookmark of each kind points at. Fixed names here, never from the browser.
const BOOST_TABLE: Record<string, string> = {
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
};
const BOOKMARK_TABLE: Record<string, string> = {
  tool: "project_tools",
  doc: "documents",
  file: "files",
  link: "drive_links",
  message: "messages",
  event: "events",
  todo: "todos",
  card: "cards",
};

export type SweepResult = {
  files: number;
  folders: number;
  links: number;
  docs: number;
  boosts: number;
  bookmarks: number;
  applied: boolean;
};

class DryRun extends Error {}

const rows = (r: unknown) => r as unknown as Record<string, string>[];

// Admin only. Deletes for good what nobody can reach any more: things in the trash for over 30 days (with their files in
// Storage), and boosts and bookmarks whose item is gone. apply=false counts the same work and rolls it back, so the dry
// run and the real run can't disagree. Stray Storage files that no row points to are not looked for (that needs a
// bucket listing).
export async function runSweep(apply: boolean): Promise<SweepResult> {
  await requireAdmin();
  const cutoff = sql`now() - make_interval(days => ${TRASH_DAYS})`;
  const out: SweepResult = {
    files: 0,
    folders: 0,
    links: 0,
    docs: 0,
    boosts: 0,
    bookmarks: 0,
    applied: apply,
  };
  let keys: string[] = [];
  try {
    await db.transaction(async (tx) => {
      const old = await tx.execute(sql`
        select storage_key as k, thumb_key as t from files where deleted_at < ${cutoff}
        union all
        select v.storage_key, v.thumb_key from file_versions v
          join files f on f.id = v.file_id where f.deleted_at < ${cutoff}`);
      keys = rows(old).flatMap((r) => (r.t ? [r.k, r.t] : [r.k]));
      const del = async (table: string) =>
        rows(
          await tx.execute(
            sql`delete from ${sql.raw(table)} where deleted_at < ${cutoff} returning 1`,
          ),
        ).length;
      out.files = await del("files");
      out.links = await del("drive_links");
      out.docs = await del("documents");
      out.folders = await del("folders");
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
      if (!apply) throw new DryRun();
    });
  } catch (e) {
    if (!(e instanceof DryRun)) throw e;
  }
  // After the commit: a Storage failure leaves stray files, never a half-swept database.
  if (apply) await deleteObjects([...new Set(keys)]);
  return out;
}
