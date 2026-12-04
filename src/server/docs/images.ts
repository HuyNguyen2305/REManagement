"use server";

import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { documentImages, documents } from "@/db/schema";
import { DOC_IMAGE_MAX, DOC_IMAGE_TYPES } from "@/lib/doc-images";
import { signUpload } from "@/lib/storage";
import { keyBelongsToProject, uploadKey } from "@/lib/upload-keys";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";
import { keysInUse } from "@/server/files/key-use";
import { inActiveTool } from "@/server/tool-lookup";

// Who may add pictures to this doc: the same people who may edit it (a draft: its author; a posted doc: its author or an
// Admin). Returns the doc, or null.
async function editable(projectId: string, docId: string) {
  const { user } = await requireMember(projectId);
  if (!isUuid(docId)) return null;
  const [doc] = await db
    .select({
      title: documents.title,
      postedAt: documents.postedAt,
      authorId: documents.authorId,
    })
    .from(documents)
    .where(
      and(
        eq(documents.id, docId),
        eq(documents.projectId, projectId),
        isNull(documents.deletedAt),
        inActiveTool(documents.toolId),
      ),
    );
  if (!doc) return null;
  const mine = doc.authorId === user.id;
  if (!mine && (!doc.postedAt || user.role !== "admin")) return null;
  return { user, doc };
}

// Step 1 of adding a picture: check the person and the file, then hand the browser one signed link to PUT it to.
export async function startDocImage(
  projectId: string,
  docId: string,
  file: { size: number; type: string },
): Promise<{ key: string; url: string } | { error: string }> {
  if (!(await editable(projectId, docId)))
    return { error: "That doc no longer exists." };
  if (!DOC_IMAGE_TYPES.includes(file.type))
    return { error: "Use a PNG, JPEG, WebP or GIF picture." };
  if (
    !Number.isInteger(file.size) ||
    file.size < 1 ||
    file.size > DOC_IMAGE_MAX
  )
    return { error: "A picture can be up to 10 MB." };
  const key = uploadKey(projectId, crypto.randomUUID());
  return { key, url: await signUpload(key) };
}

// Step 2, after the browser has sent the file: record it, and return the id the body will hold.
export async function addDocImage(
  projectId: string,
  docId: string,
  key: string,
  size: number,
): Promise<{ id: string } | { error: string }> {
  const found = await editable(projectId, docId);
  if (!found) return { error: "That doc no longer exists." };
  // The key must be fresh: deleting a picture deletes its stored object, so a key that a file or chat file already uses
  // would take that file with it.
  if (
    !keyBelongsToProject(key, projectId) ||
    !Number.isInteger(size) ||
    (await keysInUse([key]))
  )
    return { error: "That picture can't be added." };
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(documentImages)
      .values({ documentId: docId, projectId, storageKey: key, size })
      .onConflictDoNothing() // a key can belong to one picture only
      .returning({ id: documentImages.id });
    if (!row) return null;
    // A draft is private, so nothing is logged until it is posted.
    if (found.doc.postedAt)
      await logActivity(tx, {
        projectId,
        actorId: found.user.id,
        verb: "uploaded",
        subjectType: "document",
        subjectId: docId,
        summary: `added a picture to the doc ${found.doc.title}`,
      });
    return row.id;
  });
  return id ? { id } : { error: "That picture can't be added." };
}
