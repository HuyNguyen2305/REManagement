"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { cardColumns, messageCategories, projectTools } from "@/db/schema";
import { DEFAULT_COLUMNS } from "@/lib/cards";
import { DEFAULT_CATEGORIES } from "@/lib/messages";
import { isToolKind, toolById } from "@/lib/tools";
import { isUuid } from "@/lib/uuid";
import { logActivity } from "@/server/activity";
import { requireMember } from "@/server/access";
import { parseToolName } from "./validate";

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

// From inside the tool's own page: hide it, then go back to the project home (the tool's page is gone once it is off).
export async function removeToolAndLeave(projectId: string, toolId: string) {
  await setToolOn(projectId, toolId, false);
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
