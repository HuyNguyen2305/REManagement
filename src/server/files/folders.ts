"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { folders } from "@/db/schema";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { inActiveTool } from "@/server/tool-lookup";
import { logActivity } from "@/server/activity";
import { parseFolderName } from "./validate";

export type FolderState = { error?: string; ok?: boolean };

// A folder id from the browser must belong to this same tool.
async function ownFolder(toolId: string, folderId: string) {
  if (!isUuid(folderId)) return null;
  return db.query.folders.findFirst({
    where: and(
      eq(folders.id, folderId),
      eq(folders.toolId, toolId),
      isNull(folders.deletedAt),
    ),
  });
}

export async function createFolder(
  projectId: string,
  toolId: string,
  parentId: string | null,
  _prev: FolderState,
  formData: FormData,
): Promise<FolderState> {
  const gate = await toolGate(projectId, toolId, "files");
  if (!gate) return { error: "That folder no longer exists." };
  const { user } = gate;
  const parsed = parseFolderName(formData.get("name"));
  if ("error" in parsed) return parsed;
  if (parentId && !(await ownFolder(toolId, parentId)))
    return { error: "That folder no longer exists." };

  await db.transaction(async (tx) => {
    const [folder] = await tx
      .insert(folders)
      .values({
        projectId,
        toolId,
        parentId,
        name: parsed.name,
        createdById: user.id,
      })
      .returning({ id: folders.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "created",
      subjectType: "folder",
      subjectId: folder.id,
      summary: `created the folder ${parsed.name}`,
    });
  });
  revalidatePath(`/projects/${projectId}/files`, "layout");
  return { ok: true };
}

export async function renameFolder(
  projectId: string,
  folderId: string,
  _prev: FolderState,
  formData: FormData,
): Promise<FolderState> {
  await requireMember(projectId);
  const parsed = parseFolderName(formData.get("name"));
  if ("error" in parsed) return parsed;
  if (!isUuid(folderId)) return { error: "That folder no longer exists." };
  const [folder] = await db
    .update(folders)
    .set({ name: parsed.name })
    .where(
      and(
        eq(folders.id, folderId),
        eq(folders.projectId, projectId),
        isNull(folders.deletedAt),
        inActiveTool(folders.toolId),
      ),
    )
    .returning({ id: folders.id });
  if (!folder) return { error: "That folder no longer exists." };
  revalidatePath(`/projects/${projectId}/files`, "layout");
  return { ok: true };
}
