"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { driveLinks, folders } from "@/db/schema";
import { driveKind } from "@/lib/links";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import { parseDriveLinkInput } from "@/server/links/validate";
import { inActiveTool } from "@/server/tool-lookup";

export type DriveLinkState = { error?: string; ok?: boolean; id?: string };

const GONE = "That link no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can link a Google file into a Files tool, at its top level or inside one of its folders.
export async function addDriveLink(
  projectId: string,
  toolId: string,
  folderId: string | null,
  _prev: DriveLinkState,
  formData: FormData,
): Promise<DriveLinkState> {
  const gate = await toolGate(projectId, toolId, "files");
  if (!gate) return { error: GONE };
  const parsed = parseDriveLinkInput(formData);
  if ("error" in parsed) return parsed;
  if (folderId) {
    // A folder id from the browser must belong to this same tool and not be in the trash.
    const folder = isUuid(folderId)
      ? await db.query.folders.findFirst({
          where: and(
            eq(folders.id, folderId),
            eq(folders.toolId, toolId),
            isNull(folders.deletedAt),
          ),
        })
      : null;
    if (!folder) return { error: "That folder no longer exists." };
  }

  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(driveLinks)
      .values({
        projectId,
        toolId,
        folderId,
        createdById: gate.user.id,
        ...parsed,
      })
      .returning({ id: driveLinks.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "drive_link",
      subjectId: row.id,
      summary: `linked the ${driveKind(parsed.kind)?.name ?? "Google file"} ${parsed.title}`,
    });
    return row.id;
  });
  refresh(projectId);
  return { ok: true, id };
}

// Title, address, kind and notes can change; where the link lives (its folder) does not.
export async function updateDriveLink(
  projectId: string,
  linkId: string,
  _prev: DriveLinkState,
  formData: FormData,
): Promise<DriveLinkState> {
  await requireMember(projectId);
  if (!isUuid(linkId)) return { error: GONE };
  const parsed = parseDriveLinkInput(formData);
  if ("error" in parsed) return parsed;
  const [row] = await db
    .update(driveLinks)
    .set(parsed)
    .where(
      and(
        eq(driveLinks.id, linkId),
        eq(driveLinks.projectId, projectId),
        isNull(driveLinks.deletedAt),
        inActiveTool(driveLinks.toolId),
      ),
    )
    .returning({ id: driveLinks.id });
  if (!row) return { error: GONE };
  refresh(projectId);
  return { ok: true, id: row.id };
}
