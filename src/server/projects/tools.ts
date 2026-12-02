"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { messageCategories, projectTools } from "@/db/schema";
import { DEFAULT_CATEGORIES } from "@/lib/messages";
import { isToolKind, toolById } from "@/lib/tools";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { parseToolName } from "./validate";

const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can customise. Bound in the page: <form action={addTool.bind(null, projectId, "files")}>.
// A project can have several tools of one kind; a second one is named "Files 2" until someone renames it.
export async function addTool(projectId: string, kind: string) {
  await requireMember(projectId);
  if (!isToolKind(kind)) return; // arguments come from the browser
  await db.transaction(async (tx) => {
    const existing = await tx
      .select({ position: projectTools.position, kind: projectTools.kind })
      .from(projectTools)
      .where(eq(projectTools.projectId, projectId));
    const same = existing.filter((t) => t.kind === kind).length;
    const base = toolById(kind)!.name;
    const [tool] = await tx
      .insert(projectTools)
      .values({
        projectId,
        kind,
        name: same ? `${base} ${same + 1}` : base,
        position: Math.max(0, ...existing.map((t) => t.position)) + 1,
      })
      .returning({ id: projectTools.id });
    if (kind === "messages")
      await tx
        .insert(messageCategories)
        .values(
          DEFAULT_CATEGORIES.map((c) => ({ ...c, projectId, toolId: tool.id })),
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
  await requireMember(projectId);
  if (!isUuid(toolId)) return;
  await db
    .update(projectTools)
    .set({ removedAt: on ? null : new Date() })
    .where(
      and(eq(projectTools.id, toolId), eq(projectTools.projectId, projectId)),
    );
  refresh(projectId);
}

export type RenameToolState = { error?: string; ok?: boolean };

// Any member (or Admin) can rename a tool for this project. Only the label changes; the tool's data stays.
export async function renameTool(
  projectId: string,
  toolId: string,
  _prev: RenameToolState,
  formData: FormData,
): Promise<RenameToolState> {
  await requireMember(projectId);
  if (!isUuid(toolId)) return { error: "That tool doesn't exist." };
  const parsed = parseToolName(formData.get("name"));
  if ("error" in parsed) return parsed;
  const [row] = await db
    .update(projectTools)
    .set({ name: parsed.name })
    .where(
      and(eq(projectTools.id, toolId), eq(projectTools.projectId, projectId)),
    )
    .returning({ id: projectTools.id });
  if (!row) return { error: "That tool doesn't exist." };
  refresh(projectId);
  return { ok: true };
}
