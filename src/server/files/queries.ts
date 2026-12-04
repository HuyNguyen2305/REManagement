import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  documentComments,
  documents,
  driveLinks,
  fileComments,
  fileVersions,
  files,
  folders,
  projectTools,
  projects,
  users,
} from "@/db/schema";
import { isUuid } from "@/lib/uuid";
import { plainText } from "@/server/messages/text";
import { memberOf } from "@/server/projects/queries";

// One folder's view: its path from the root (for the breadcrumb), subfolders, files, links and docs. folderId null = the tool's root.
// Docs come only when viewerId is given (it also lets that person see their own drafts). Returns null when the folder is not in this tool.
export async function getFolderView(
  toolId: string,
  folderId: string | null,
  options: { fileLimit?: number; viewerId?: string } = {},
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

  const { viewerId } = options;
  const [subfolders, items, links, docRows] = await Promise.all([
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
    viewerId
      ? db
          .select({
            id: documents.id,
            title: documents.title,
            // Tags are stripped before cutting, so a markup-heavy start still leaves some text.
            preview: sql<string>`left(regexp_replace(${documents.body}, '<[^>]+>', ' ', 'g'), 600)`,
            postedAt: documents.postedAt,
            createdAt: documents.createdAt,
            authorName: users.name,
            commentCount: sql<number>`(select count(*) from document_comments c where c.document_id = ${documents.id})::int`,
          })
          .from(documents)
          .innerJoin(users, eq(users.id, documents.authorId))
          .where(
            and(
              eq(documents.toolId, toolId),
              isNull(documents.deletedAt),
              folderId
                ? eq(documents.folderId, folderId)
                : isNull(documents.folderId),
              // Posted docs, and the viewer's own drafts that have something in them (a blank one is not listed).
              or(
                isNotNull(documents.postedAt),
                and(
                  eq(documents.authorId, viewerId),
                  or(ne(documents.title, ""), ne(documents.body, "")),
                ),
              ),
            ),
          )
          // Newest by the day posted (a draft: the day started), like orderEntries, so a limit keeps the right ones.
          .orderBy(
            desc(sql`coalesce(${documents.postedAt}, ${documents.createdAt})`),
          )
          .limit(options.fileLimit ?? Number.MAX_SAFE_INTEGER)
      : Promise.resolve([]),
  ]);
  const docs = docRows.map(({ preview, ...d }) => ({
    ...d,
    preview: plainText(preview).slice(0, 200),
  }));
  return { path, subfolders, files: items, links, docs };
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

// One doc with its comments. Null when missing, trashed, in another project, or someone else's draft.
export async function getDoc(
  projectId: string,
  docId: string,
  viewerId: string,
) {
  if (!isUuid(docId)) return null;
  const [doc] = await db
    .select({
      id: documents.id,
      toolId: documents.toolId,
      folderId: documents.folderId,
      title: documents.title,
      body: documents.body,
      authorId: documents.authorId,
      postedAt: documents.postedAt,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
      authorName: users.name,
    })
    .from(documents)
    .innerJoin(users, eq(users.id, documents.authorId))
    .where(
      and(
        eq(documents.id, docId),
        eq(documents.projectId, projectId),
        isNull(documents.deletedAt),
        or(isNotNull(documents.postedAt), eq(documents.authorId, viewerId)),
      ),
    );
  if (!doc) return null;
  const comments = await db
    .select({
      id: documentComments.id,
      body: documentComments.body,
      createdAt: documentComments.createdAt,
      authorName: users.name,
    })
    .from(documentComments)
    .innerJoin(users, eq(users.id, documentComments.authorId))
    .where(eq(documentComments.documentId, doc.id))
    .orderBy(asc(documentComments.createdAt));
  return { ...doc, comments };
}

const TRASH_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

// Trashed items that can be restored on their own: not inside another trashed folder (those come back with it).
export async function listTrash(projectId: string) {
  const [trashedFolders, trashedFiles, trashedLinks, trashedDocs] =
    await Promise.all([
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
      db
        .select({
          id: documents.id,
          name: documents.title,
          folderId: documents.folderId,
          deletedAt: documents.deletedAt,
          byName: users.name,
        })
        .from(documents)
        .innerJoin(users, eq(users.id, documents.deletedById))
        .where(
          and(
            eq(documents.projectId, projectId),
            isNotNull(documents.deletedAt),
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
    ...trashedDocs
      .filter((d) => !d.folderId || !gone.has(d.folderId))
      .map((d) => ({ ...d, kind: "doc" as const, size: null })),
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

// My Drafts: my own unposted docs with something saved, across the open projects I belong to (an Admin: any open
// project), newest edit first. A blank draft, a trashed one and one in a switched-off Docs tool are not listed.
export async function listMyDrafts(viewer: Parameters<typeof memberOf>[0]) {
  return db
    .select({
      id: documents.id,
      title: documents.title,
      updatedAt: documents.updatedAt,
      toolId: documents.toolId,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(documents)
    .innerJoin(projects, eq(projects.id, documents.projectId))
    .innerJoin(projectTools, eq(projectTools.id, documents.toolId))
    .where(
      and(
        eq(documents.authorId, viewer.id),
        isNull(documents.postedAt),
        isNull(documents.deletedAt),
        or(ne(documents.title, ""), ne(documents.body, "")),
        isNull(projects.archivedAt),
        isNull(projectTools.removedAt),
        viewer.role === "admin" ? undefined : memberOf(viewer),
      ),
    )
    .orderBy(desc(documents.updatedAt))
    .limit(100);
}
