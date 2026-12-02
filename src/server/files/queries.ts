import "server-only";
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  driveLinks,
  fileComments,
  fileVersions,
  files,
  folders,
  users,
} from "@/db/schema";
import { isUuid } from "@/lib/uuid";

// One folder's view: its path from the root (for the breadcrumb), subfolders and files. folderId null = the tool's root.
// Returns null when the folder is not in this tool.
export async function getFolderView(
  toolId: string,
  folderId: string | null,
  options: { fileLimit?: number } = {},
) {
  const all = await db
    .select({ id: folders.id, parentId: folders.parentId, name: folders.name })
    .from(folders)
    .where(and(eq(folders.toolId, toolId), isNull(folders.deletedAt)));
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

  const [subfolders, items, links] = await Promise.all([
    db
      .select({ id: folders.id, name: folders.name })
      .from(folders)
      .where(
        and(
          eq(folders.toolId, toolId),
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
        storageKey: files.storageKey,
        thumbKey: files.thumbKey,
        commentCount: sql<number>`(select count(*) from file_comments c where c.file_id = ${files.id})::int`,
        createdAt: files.createdAt,
        uploaderName: users.name,
      })
      .from(files)
      .innerJoin(users, eq(users.id, files.uploadedById))
      .where(
        and(
          eq(files.toolId, toolId),
          isNull(files.deletedAt),
          folderId ? eq(files.folderId, folderId) : isNull(files.folderId),
        ),
      )
      .orderBy(desc(files.createdAt))
      .limit(options.fileLimit ?? Number.MAX_SAFE_INTEGER),
    db
      .select({
        id: driveLinks.id,
        kind: driveLinks.kind,
        title: driveLinks.title,
        createdAt: driveLinks.createdAt,
        authorName: users.name,
      })
      .from(driveLinks)
      .innerJoin(users, eq(users.id, driveLinks.createdById))
      .where(
        and(
          eq(driveLinks.toolId, toolId),
          isNull(driveLinks.deletedAt),
          folderId
            ? eq(driveLinks.folderId, folderId)
            : isNull(driveLinks.folderId),
        ),
      )
      .orderBy(desc(driveLinks.createdAt))
      .limit(options.fileLimit ?? Number.MAX_SAFE_INTEGER),
  ]);
  return { path, subfolders, files: items, links };
}

// One file with every version (newest first). Null when missing, trashed or in another project.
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
      toolId: files.toolId,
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

// One Google link with its notes. Null when missing, trashed or in another project.
export async function getDriveLink(projectId: string, linkId: string) {
  if (!isUuid(linkId)) return null;
  const [link] = await db
    .select({
      id: driveLinks.id,
      toolId: driveLinks.toolId,
      folderId: driveLinks.folderId,
      kind: driveLinks.kind,
      title: driveLinks.title,
      url: driveLinks.url,
      notes: driveLinks.notes,
      createdAt: driveLinks.createdAt,
      authorName: users.name,
    })
    .from(driveLinks)
    .innerJoin(users, eq(users.id, driveLinks.createdById))
    .where(
      and(
        eq(driveLinks.id, linkId),
        eq(driveLinks.projectId, projectId),
        isNull(driveLinks.deletedAt),
      ),
    );
  return link ?? null;
}

const TRASH_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

// Trashed items that can be restored on their own: not inside another trashed folder (those come back with it).
export async function listTrash(projectId: string) {
  const [trashedFolders, trashedFiles, trashedLinks] = await Promise.all([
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
    db
      .select({
        id: driveLinks.id,
        name: driveLinks.title,
        folderId: driveLinks.folderId,
        deletedAt: driveLinks.deletedAt,
        byName: users.name,
      })
      .from(driveLinks)
      .innerJoin(users, eq(users.id, driveLinks.deletedById))
      .where(
        and(
          eq(driveLinks.projectId, projectId),
          isNotNull(driveLinks.deletedAt),
        ),
      ),
  ]);
  const gone = new Set(trashedFolders.map((f) => f.id));
  return [
    ...trashedFolders
      .filter((f) => !f.parentId || !gone.has(f.parentId))
      .map((f) => ({ ...f, kind: "folder" as const, size: null })),
    ...trashedFiles
      .filter((f) => !f.folderId || !gone.has(f.folderId))
      .map((f) => ({ ...f, kind: "file" as const })),
    ...trashedLinks
      .filter((l) => !l.folderId || !gone.has(l.folderId))
      .map((l) => ({ ...l, kind: "link" as const, size: null })),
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
