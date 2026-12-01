import "server-only";
import { and, asc, desc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { fileComments, fileVersions, files, folders, users } from "@/db/schema";
import { foldAccents } from "@/lib/fold-accents";
import { containsFolded } from "@/lib/search";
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
    .where(and(eq(folders.projectId, projectId), isNull(folders.deletedAt)));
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
          isNull(folders.deletedAt),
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
        createdAt: files.createdAt,
        uploaderName: users.name,
      })
      .from(files)
      .innerJoin(users, eq(users.id, files.uploadedById))
      .where(
        and(
          eq(files.projectId, projectId),
          isNull(files.deletedAt),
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
    .where(and(eq(files.projectId, projectId), isNull(files.deletedAt)))
    .orderBy(desc(files.createdAt))
    .limit(limit);
}

// One file with every version (newest first). Null when missing, trashed or in another project.
const SEARCH_LIMIT = 50;
const foldedIncludes = (name: string, term: string) =>
  foldAccents(name).includes(foldAccents(term));

// Files and folders whose name contains `term` (accents and case ignored), anywhere in the project, with where each one lives.
// Trashed items, and anything inside a trashed folder, are left out.
export async function searchFiles(projectId: string, term: string) {
  const live = await db
    .select({ id: folders.id, parentId: folders.parentId, name: folders.name })
    .from(folders)
    .where(and(eq(folders.projectId, projectId), isNull(folders.deletedAt)));
  const byId = new Map(live.map((f) => [f.id, f]));
  const where = (id: string | null) => {
    const names: string[] = [];
    let f = id ? byId.get(id) : undefined;
    while (f) {
      names.unshift(f.name);
      f = f.parentId ? byId.get(f.parentId) : undefined;
    }
    return names.join(" / ");
  };

  const found = await db
    .select({
      id: files.id,
      name: files.name,
      size: files.size,
      folderId: files.folderId,
      createdAt: files.createdAt,
      uploaderName: users.name,
    })
    .from(files)
    .innerJoin(users, eq(users.id, files.uploadedById))
    .where(
      and(
        eq(files.projectId, projectId),
        isNull(files.deletedAt),
        containsFolded(files.name, term),
      ),
    )
    .orderBy(desc(files.createdAt))
    .limit(SEARCH_LIMIT);

  return {
    files: found
      .filter((f) => !f.folderId || byId.has(f.folderId))
      .map((f) => ({ ...f, where: where(f.folderId) })),
    folders: live
      .filter((f) => foldedIncludes(f.name, term))
      .slice(0, SEARCH_LIMIT)
      .map((f) => ({ id: f.id, name: f.name, where: where(f.parentId) })),
  };
}

export async function getFile(projectId: string, fileId: string) {
  if (!isUuid(fileId)) return null;
  const [file] = await db
    .select({
      id: files.id,
      name: files.name,
      size: files.size,
      mimeType: files.mimeType,
      storageKey: files.storageKey,
      folderId: files.folderId,
      createdAt: files.createdAt,
      uploaderName: users.name,
    })
    .from(files)
    .innerJoin(users, eq(users.id, files.uploadedById))
    .where(
      and(
        eq(files.id, fileId),
        eq(files.projectId, projectId),
        isNull(files.deletedAt),
      ),
    );
  if (!file) return null;
  const versions = await db
    .select({
      id: fileVersions.id,
      size: fileVersions.size,
      createdAt: fileVersions.createdAt,
      uploaderName: users.name,
    })
    .from(fileVersions)
    .innerJoin(users, eq(users.id, fileVersions.uploadedById))
    .where(eq(fileVersions.fileId, file.id))
    .orderBy(desc(fileVersions.createdAt));
  const comments = await db
    .select({
      id: fileComments.id,
      body: fileComments.body,
      createdAt: fileComments.createdAt,
      authorName: users.name,
    })
    .from(fileComments)
    .innerJoin(users, eq(users.id, fileComments.authorId))
    .where(eq(fileComments.fileId, file.id))
    .orderBy(asc(fileComments.createdAt));
  return { ...file, versions, comments };
}

const TRASH_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

// Trashed items that can be restored on their own: not inside another trashed folder (those come back with it).
export async function listTrash(projectId: string) {
  const [trashedFolders, trashedFiles] = await Promise.all([
    db
      .select({
        id: folders.id,
        name: folders.name,
        parentId: folders.parentId,
        deletedAt: folders.deletedAt,
        byName: users.name,
      })
      .from(folders)
      .innerJoin(users, eq(users.id, folders.deletedById))
      .where(
        and(eq(folders.projectId, projectId), isNotNull(folders.deletedAt)),
      ),
    db
      .select({
        id: files.id,
        name: files.name,
        size: files.size,
        folderId: files.folderId,
        deletedAt: files.deletedAt,
        byName: users.name,
      })
      .from(files)
      .innerJoin(users, eq(users.id, files.deletedById))
      .where(and(eq(files.projectId, projectId), isNotNull(files.deletedAt))),
  ]);
  const gone = new Set(trashedFolders.map((f) => f.id));
  return [
    ...trashedFolders
      .filter((f) => !f.parentId || !gone.has(f.parentId))
      .map((f) => ({ ...f, kind: "folder" as const, size: null })),
    ...trashedFiles
      .filter((f) => !f.folderId || !gone.has(f.folderId))
      .map((f) => ({ ...f, kind: "file" as const })),
  ]
    .map((i) => ({
      ...i,
      deletedAt: i.deletedAt as Date,
      daysLeft: Math.max(
        0,
        Math.ceil(
          ((i.deletedAt as Date).getTime() + TRASH_DAYS * DAY - Date.now()) /
            DAY,
        ),
      ),
    }))
    .sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());
}
