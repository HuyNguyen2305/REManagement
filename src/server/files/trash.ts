"use server";

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { files, folders } from "@/db/schema";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";

type Kind = "file" | "folder";

// The folder and every folder below it, as a CTE the statements below share.
const tree = (folderId: string) => sql`
  with recursive tree as (
    select id from folders where id = ${folderId}
    union all
    select f.id from folders f join tree t on f.parent_id = t.id
  )`;

// Moves a file or a folder (with everything inside) to the trash. Everything trashed together shares one timestamp,
// so restoring the folder brings back exactly what it took with it. Purging after 30 days is step 22.
export async function trashItem(projectId: string, kind: Kind, id: string) {
  const { user } = await requireMember(projectId);
  if (!isUuid(id)) throw new Error("Not found");
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    let name: string;
    if (kind === "file") {
      const [row] = await tx
        .update(files)
        .set({ deletedAt: sql`${now}::timestamptz`, deletedById: user.id })
        .where(
          and(
            eq(files.id, id),
            eq(files.projectId, projectId),
            isNull(files.deletedAt),
          ),
        )
        .returning({ name: files.name });
      if (!row) throw new Error("Not found");
      name = row.name;
    } else {
      const [row] = await tx
        .select({ name: folders.name })
        .from(folders)
        .where(
          and(
            eq(folders.id, id),
            eq(folders.projectId, projectId),
            isNull(folders.deletedAt),
          ),
        );
      if (!row) throw new Error("Not found");
      name = row.name;
      await tx.execute(sql`${tree(id)}
        update folders set deleted_at = ${now}::timestamptz, deleted_by_id = ${user.id}
        where id in (select id from tree) and deleted_at is null`);
      await tx.execute(sql`${tree(id)}
        update files set deleted_at = ${now}::timestamptz, deleted_by_id = ${user.id}
        where folder_id in (select id from tree) and deleted_at is null`);
    }
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "trashed",
      subjectType: kind,
      subjectId: id,
      summary: `moved ${kind === "file" ? "" : "the folder "}${name} to the trash`,
    });
  });
  revalidatePath(`/projects/${projectId}`, "layout");
}

// Brings an item back. A folder restores only what was trashed along with it.
export async function restoreItem(projectId: string, kind: Kind, id: string) {
  const { user } = await requireMember(projectId);
  if (!isUuid(id)) throw new Error("Not found");

  await db.transaction(async (tx) => {
    let name: string;
    if (kind === "file") {
      // A file whose folder is still in the trash would come back unreachable.
      const [inTrashedFolder] = await tx
        .select({ id: folders.id })
        .from(files)
        .innerJoin(folders, eq(folders.id, files.folderId))
        .where(
          and(
            eq(files.id, id),
            eq(files.projectId, projectId),
            isNotNull(folders.deletedAt),
          ),
        );
      if (inTrashedFolder) throw new Error("Restore the folder first.");
      const [row] = await tx
        .update(files)
        .set({ deletedAt: null, deletedById: null })
        .where(
          and(
            eq(files.id, id),
            eq(files.projectId, projectId),
            isNotNull(files.deletedAt),
          ),
        )
        .returning({ name: files.name });
      if (!row) throw new Error("Not found");
      name = row.name;
    } else {
      const [row] = await tx
        .select({ name: folders.name, at: folders.deletedAt })
        .from(folders)
        .where(
          and(
            eq(folders.id, id),
            eq(folders.projectId, projectId),
            isNotNull(folders.deletedAt),
          ),
        );
      if (!row?.at) throw new Error("Not found");
      name = row.name;
      const at = row.at.toISOString();
      await tx.execute(sql`${tree(id)}
        update folders set deleted_at = null, deleted_by_id = null
        where id in (select id from tree) and deleted_at = ${at}::timestamptz`);
      await tx.execute(sql`${tree(id)}
        update files set deleted_at = null, deleted_by_id = null
        where folder_id in (select id from tree) and deleted_at = ${at}::timestamptz`);
    }
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "restored",
      subjectType: kind,
      subjectId: id,
      summary: `restored ${kind === "file" ? "" : "the folder "}${name} from the trash`,
    });
  });
  revalidatePath(`/projects/${projectId}`, "layout");
}
