import "server-only";
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { files, folders, users } from "@/db/schema";
import { isUuid } from "@/lib/uuid";

// One folder's view: its path from the root (for the breadcrumb), subfolders and files. folderId null = the project root.
// Returns null when the folder is not in this project.
export async function getFolderView(
  projectId: string,
  folderId: string | null,
) {
  const all = await db
    .select({ id: folders.id, parentId: folders.parentId, name: folders.name })
    .from(folders)
    .where(eq(folders.projectId, projectId));
  const byId = new Map(all.map((f) => [f.id, f]));

  const path: { id: string; name: string }[] = [];
  if (folderId) {
    if (!isUuid(folderId) || !byId.has(folderId)) return null;
    for (
      let f = byId.get(folderId);
      f;
      f = f.parentId ? byId.get(f.parentId) : undefined
    )
      path.unshift({ id: f.id, name: f.name });
  }

  const [subfolders, items] = await Promise.all([
    db
      .select({ id: folders.id, name: folders.name })
      .from(folders)
      .where(
        and(
          eq(folders.projectId, projectId),
          folderId ? eq(folders.parentId, folderId) : isNull(folders.parentId),
        ),
      )
      .orderBy(asc(folders.name)),
    db
      .select({
        id: files.id,
        name: files.name,
        size: files.size,
        mimeType: files.mimeType,
        source: files.source,
        createdAt: files.createdAt,
        uploaderName: users.name,
      })
      .from(files)
      .innerJoin(users, eq(users.id, files.uploadedById))
      .where(
        and(
          eq(files.projectId, projectId),
          folderId ? eq(files.folderId, folderId) : isNull(files.folderId),
        ),
      )
      .orderBy(desc(files.createdAt)),
  ]);
  return { path, subfolders, files: items };
}

// The newest files in the project from every source, for the Files card on the project page.
export async function listRecentFiles(projectId: string, limit = 5) {
  return db
    .select({
      id: files.id,
      name: files.name,
      createdAt: files.createdAt,
      uploaderName: users.name,
    })
    .from(files)
    .innerJoin(users, eq(users.id, files.uploadedById))
    .where(eq(files.projectId, projectId))
    .orderBy(desc(files.createdAt))
    .limit(limit);
}
