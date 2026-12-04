"use server";

import { and, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  documentComments,
  documentImages,
  documents,
  folders,
} from "@/db/schema";
import { parseComment } from "@/lib/comment";
import { deleteObjects } from "@/lib/storage";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import type { CommentState } from "@/server/files/comments";
import { inActiveTool } from "@/server/tool-lookup";
import { parseDocInput } from "./validate";

export type DocState = { error?: string; ok?: boolean; id?: string };

const GONE = "That doc no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// "Start a new doc": makes an empty private draft and opens its editor. Nothing is logged until it is posted.
export async function startDoc(
  projectId: string,
  toolId: string,
  folderId: string | null,
) {
  const gate = await toolGate(projectId, toolId, "files");
  if (!gate) throw new Error("Not found");
  if (folderId) {
    const [folder] = isUuid(folderId)
      ? await db
          .select({ id: folders.id })
          .from(folders)
          .where(
            and(
              eq(folders.id, folderId),
              eq(folders.toolId, toolId),
              isNull(folders.deletedAt),
            ),
          )
      : [];
    if (!folder) throw new Error("Not found");
  }
  const [row] = await db
    .insert(documents)
    .values({ projectId, toolId, folderId, authorId: gate.user.id })
    .returning({ id: documents.id });
  redirect(`/projects/${projectId}/files/${toolId}/d/${row.id}/edit`);
}

// The editor's "Save draft" (intent "draft", drafts only), "Post this document" and "Save changes" (intent "post").
// A draft is its author's alone; a posted doc is edited by its author or an Admin.
export async function saveDoc(
  projectId: string,
  docId: string,
  _prev: DocState,
  formData: FormData,
): Promise<DocState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(docId)) return { error: GONE };
  const post = formData.get("intent") === "post";
  const parsed = parseDocInput(formData, post);
  if ("error" in parsed) return parsed;

  const result = await db.transaction(async (tx) => {
    const [doc] = await tx
      .select({ postedAt: documents.postedAt, authorId: documents.authorId })
      .from(documents)
      .where(
        and(
          eq(documents.id, docId),
          eq(documents.projectId, projectId),
          isNull(documents.deletedAt),
          inActiveTool(documents.toolId),
        ),
      );
    if (!doc) return GONE;
    const mine = doc.authorId === user.id;
    if (!doc.postedAt && !mine) return GONE; // someone else's draft does not exist for you
    if (doc.postedAt && !mine && user.role !== "admin")
      return "You can only edit your own docs.";
    if (!post && doc.postedAt) return "A posted doc can't go back to a draft.";
    await tx
      .update(documents)
      .set({
        ...parsed,
        updatedAt: new Date(),
        postedAt: post ? (doc.postedAt ?? new Date()) : null,
      })
      .where(eq(documents.id, docId));
    if (post && !doc.postedAt)
      await logActivity(tx, {
        projectId,
        actorId: user.id,
        verb: "added",
        subjectType: "document",
        subjectId: docId,
        summary: `posted the doc ${parsed.title}`,
      });
    return null;
  });
  if (result) return { error: result };
  refresh(projectId);
  return { ok: true, id: docId };
}

// A draft of the person's own that was never posted (private, so it is deleted for good, not trashed).
const ownDraft = (projectId: string, docId: string, userId: string) =>
  and(
    eq(documents.id, docId),
    eq(documents.projectId, projectId),
    eq(documents.authorId, userId),
    isNull(documents.postedAt),
  );

// Deletes the matching docs for good, then their pictures in Storage (after the commit: a Storage failure leaves stray
// files, never a half-deleted doc).
async function deleteDocs(where: SQL | undefined) {
  const keys = await db.transaction(async (tx) => {
    const rows = await tx
      .select({ key: documentImages.storageKey })
      .from(documentImages)
      .innerJoin(documents, eq(documents.id, documentImages.documentId))
      .where(where);
    await tx.delete(documents).where(where);
    return rows.map((r) => r.key);
  });
  await deleteObjects(keys);
}

// "Never mind" on a draft: a blank one (nothing typed and saved) is thrown away; one with saved work is kept.
export async function discardDraft(projectId: string, docId: string) {
  const { user } = await requireMember(projectId);
  if (!isUuid(docId)) return;
  await deleteDocs(
    and(
      ownDraft(projectId, docId, user.id),
      eq(documents.title, ""),
      eq(documents.body, ""),
    ),
  );
  refresh(projectId);
}

// "Delete draft" (after a confirm in the editor): throws away a draft with saved work.
export async function deleteDraft(projectId: string, docId: string) {
  const { user } = await requireMember(projectId);
  if (!isUuid(docId)) return;
  await deleteDocs(ownDraft(projectId, docId, user.id));
  refresh(projectId);
}

export async function addDocComment(
  projectId: string,
  docId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(docId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [doc] = await tx
      .select({ title: documents.title })
      .from(documents)
      .where(
        and(
          eq(documents.id, docId),
          eq(documents.projectId, projectId),
          isNotNull(documents.postedAt),
          isNull(documents.deletedAt),
          inActiveTool(documents.toolId),
        ),
      );
    if (!doc) return false;
    await tx
      .insert(documentComments)
      .values({ documentId: docId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "document",
      subjectId: docId,
      summary: `commented on ${doc.title}`,
    });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 };
}
