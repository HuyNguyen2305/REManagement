"use server";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import {
  cardColumns,
  chatAttachments,
  chatMessages,
  documentImages,
  documents,
  fileVersions,
  files,
  messageCategories,
  projectTools,
} from "@/db/schema";
import { DEFAULT_COLUMNS, placeAt } from "@/lib/cards";
import { DEFAULT_CATEGORIES } from "@/lib/messages";
import { isToolKind, toolById } from "@/lib/tools";
import { deleteObjects } from "@/lib/storage";
import { isUuid } from "@/lib/uuid";
import { logActivity } from "@/server/activity";
import { requireAdmin, requireMember } from "@/server/access";
import { nameMatches, parseToolName } from "./validate";

const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can customise. Bound in the page: <form action={addTool.bind(null, projectId, "files")}>.
// A project can have several tools of one kind; a second one is named "Files 2" until someone renames it.
export async function addTool(projectId: string, kind: string) {
  const { user } = await requireMember(projectId);
  if (!isToolKind(kind)) return; // arguments come from the browser
  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ position: projectTools.position, kind: projectTools.kind })
      .from(projectTools)
      .where(eq(projectTools.projectId, projectId));
    const same = existing.filter((t) => t.kind === kind).length;
    const base = toolById(kind)!.name;
    const name = same ? `${base} ${same + 1}` : base;
    const [tool] = await tx
      .insert(projectTools)
      .values({
        projectId,
        kind,
        name,
        position: Math.max(0, ...existing.map((t) => t.position)) + 1,
      })
      .returning({ id: projectTools.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "tool",
      subjectId: tool.id,
      summary: `added the tool ${name}`,
    });
    if (kind === "messages")
      await tx
        .insert(messageCategories)
        .values(
          DEFAULT_CATEGORIES.map((c) => ({ ...c, projectId, toolId: tool.id })),
        );
    if (kind === "cards")
      await tx
        .insert(cardColumns)
        .values(
          DEFAULT_COLUMNS.map((c) => ({ ...c, projectId, toolId: tool.id })),
        );
  });
  refresh(projectId);
}

// "Remove" keeps the tool and everything in it, hidden; turning it back on brings it all back.
export async function setToolOn(
  projectId: string,
  toolId: string,
  on: boolean,
) {
  const { user } = await requireMember(projectId);
  if (!isUuid(toolId)) return;
  await db.transaction(async (tx) => {
    const [tool] = await tx
      .update(projectTools)
      .set({ removedAt: on ? null : new Date() })
      .where(
        and(eq(projectTools.id, toolId), eq(projectTools.projectId, projectId)),
      )
      .returning({ name: projectTools.name });
    if (!tool) return; // not this project's tool: nothing changed, nothing to log
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: on ? "restored" : "removed",
      subjectType: "tool",
      subjectId: toolId,
      summary: on
        ? `turned the tool ${tool.name} back on`
        : `removed the tool ${tool.name}`,
    });
  });
  refresh(projectId);
}

// Admin only, for good: the tool and everything in it (every table cascades from project_tools), then its files in Storage.
// The caller must type the tool's name; checked here too, not only in the dialog. Ends by sending the Admin to the project home.
export async function deleteTool(
  projectId: string,
  toolId: string,
  typedName: string,
): Promise<{ error: string }> {
  const user = await requireAdmin();
  if (!isUuid(projectId) || !isUuid(toolId))
    return { error: "That tool doesn't exist." };
  const keys = await db.transaction(async (tx) => {
    const [tool] = await tx
      .select({ name: projectTools.name })
      .from(projectTools)
      .where(
        and(eq(projectTools.id, toolId), eq(projectTools.projectId, projectId)),
      );
    if (!tool) return null;
    if (!nameMatches(typedName, tool.name)) return "name" as const;
    const [current, older, chatFiles, docImages] = await Promise.all([
      tx
        .select({ key: files.storageKey, thumb: files.thumbKey })
        .from(files)
        .where(eq(files.toolId, toolId)),
      tx
        .select({
          key: fileVersions.storageKey,
          thumb: fileVersions.thumbKey,
        })
        .from(fileVersions)
        .innerJoin(files, eq(files.id, fileVersions.fileId))
        .where(eq(files.toolId, toolId)),
      tx
        .select({
          key: chatAttachments.storageKey,
          thumb: chatAttachments.thumbKey,
        })
        .from(chatAttachments)
        .innerJoin(chatMessages, eq(chatMessages.id, chatAttachments.messageId))
        .where(eq(chatMessages.toolId, toolId)),
      tx
        .select({ key: documentImages.storageKey, thumb: sql<null>`null` })
        .from(documentImages)
        .innerJoin(documents, eq(documents.id, documentImages.documentId))
        .where(eq(documents.toolId, toolId)),
    ]);
    await tx.delete(projectTools).where(eq(projectTools.id, toolId));
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "tool",
      subjectId: toolId,
      summary: `deleted the tool ${tool.name}`,
    });
    // The file, its older versions, chat files, doc pictures, and the thumbnail copies of all.
    return [
      ...new Set(
        [...current, ...older, ...chatFiles, ...docImages].flatMap((r) =>
          r.thumb ? [r.key, r.thumb] : [r.key],
        ),
      ),
    ];
  });
  if (!keys) return { error: "That tool doesn't exist." };
  if (keys === "name") return { error: "The name doesn't match." };
  // After the commit: a Storage failure leaves stray files, never a half-deleted tool.
  await deleteObjects(keys);
  refresh(projectId);
  redirect(`/projects/${projectId}`);
}

type RenameToolState = { error?: string; ok?: boolean };

// Any member (or Admin) can rename a tool for this project. Only the label changes; the tool's data stays.
export async function renameTool(
  projectId: string,
  toolId: string,
  _prev: RenameToolState,
  formData: FormData,
): Promise<RenameToolState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(toolId)) return { error: "That tool doesn't exist." };
  const parsed = parseToolName(formData.get("name"));
  if ("error" in parsed) return parsed;
  const found = await db.transaction(async (tx) => {
    const [before] = await tx
      .select({ name: projectTools.name })
      .from(projectTools)
      .where(
        and(eq(projectTools.id, toolId), eq(projectTools.projectId, projectId)),
      );
    if (!before) return false;
    await tx
      .update(projectTools)
      .set({ name: parsed.name })
      .where(eq(projectTools.id, toolId));
    if (before.name !== parsed.name)
      await logActivity(tx, {
        projectId,
        actorId: user.id,
        verb: "renamed",
        subjectType: "tool",
        subjectId: toolId,
        summary: `renamed the tool ${before.name} to ${parsed.name}`,
      });
    return true;
  });
  if (!found) return { error: "That tool doesn't exist." };
  refresh(projectId);
  return { ok: true };
}

// The Grid/List switch of a Docs and Files tool: one choice for the whole team, used by its page and its home card.
export async function setFilesView(
  projectId: string,
  toolId: string,
  view: string,
) {
  await requireMember(projectId);
  if (!isUuid(toolId) || (view !== "grid" && view !== "list")) return;
  await db
    .update(projectTools)
    .set({ view })
    .where(
      and(
        eq(projectTools.id, toolId),
        eq(projectTools.projectId, projectId),
        eq(projectTools.kind, "files"),
        isNull(projectTools.removedAt),
      ),
    );
  refresh(projectId);
}

// Drag a tool card to a new place on the project home: any member (or Admin). `index` counts the other tools shown; a tool
// that is turned off keeps its number. Positions are written 0, 1, 2… for the shown tools (older rows may all be 0).
export async function moveTool(
  projectId: string,
  toolId: string,
  index: number,
): Promise<{ error?: string }> {
  await requireMember(projectId);
  if (!isUuid(toolId)) return { error: "That tool doesn't exist." };
  const found = await db.transaction(async (tx) => {
    const rows = await tx
      .select({
        id: projectTools.id,
        position: projectTools.position,
        removedAt: projectTools.removedAt,
      })
      .from(projectTools)
      .where(eq(projectTools.projectId, projectId))
      .orderBy(asc(projectTools.position), asc(projectTools.createdAt))
      .for("update"); // two people dragging at once must not interleave their positions
    const shown = rows.filter((r) => !r.removedAt);
    const tool = shown.find((r) => r.id === toolId);
    if (!tool) return false;
    const ids = placeAt(
      shown.map((r) => r.id),
      toolId,
      index,
    );
    if (ids.every((id, i) => id === shown[i].id)) return true; // dropped where it was
    for (const [position, id] of ids.entries())
      if (shown.find((r) => r.id === id)?.position !== position)
        await tx
          .update(projectTools)
          .set({ position })
          .where(eq(projectTools.id, id));
    // No Activity row: arranging the home screen is not work the team needs to see.
    return true;
  });
  if (!found) return { error: "That tool doesn't exist." };
  refresh(projectId);
  return {};
}
