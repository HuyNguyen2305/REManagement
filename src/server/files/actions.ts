"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { files, folders } from "@/db/schema";
import { signDownload } from "@/lib/storage";
import {
  cleanFilename,
  keyBelongsToProject,
  MAX_FILE_SIZE,
} from "@/lib/upload-keys";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";

// Called after the browser finished uploading to storage: records the file and its Activity row together.
export async function saveFile(
  projectId: string,
  folderId: string | null,
  upload: { key: string; name: string; size: number; type: string },
) {
  const { user } = await requireMember(projectId);
  if (!keyBelongsToProject(upload.key, projectId)) throw new Error("Not found");
  if (
    !Number.isInteger(upload.size) ||
    upload.size < 1 ||
    upload.size > MAX_FILE_SIZE
  )
    throw new Error("That file is empty or over 50 MB.");
  if (folderId) {
    const folder = isUuid(folderId)
      ? await db.query.folders.findFirst({
          where: and(
            eq(folders.id, folderId),
            eq(folders.projectId, projectId),
          ),
        })
      : null;
    if (!folder) throw new Error("That folder no longer exists.");
  }
  const name = cleanFilename(upload.name);

  await db.transaction(async (tx) => {
    const [file] = await tx
      .insert(files)
      .values({
        projectId,
        folderId,
        name,
        size: upload.size,
        mimeType: upload.type.slice(0, 100) || "application/octet-stream",
        storageKey: upload.key,
        uploadedById: user.id,
      })
      .returning({ id: files.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "uploaded",
      subjectType: "file",
      subjectId: file.id,
      summary: `uploaded ${name}`,
    });
  });
  revalidatePath(`/projects/${projectId}/files`, "layout");
}

// Form action on the Download button: checks membership, then sends the browser to a 5-minute signed link.
export async function downloadFile(projectId: string, fileId: string) {
  await requireMember(projectId);
  const file = isUuid(fileId)
    ? await db.query.files.findFirst({
        where: and(eq(files.id, fileId), eq(files.projectId, projectId)),
      })
    : null;
  if (!file) throw new Error("Not found");
  redirect(await signDownload(file.storageKey, file.name));
}

export type RenameFileState = { error?: string; ok?: boolean };

export async function renameFile(
  projectId: string,
  fileId: string,
  _prev: RenameFileState,
  formData: FormData,
): Promise<RenameFileState> {
  await requireMember(projectId);
  if (!String(formData.get("name") ?? "").trim())
    return { error: "Give the file a name." };
  const name = cleanFilename(String(formData.get("name")));
  if (!isUuid(fileId)) return { error: "That file no longer exists." };
  const updated = await db
    .update(files)
    .set({ name })
    .where(and(eq(files.id, fileId), eq(files.projectId, projectId)))
    .returning({ id: files.id });
  if (updated.length === 0) return { error: "That file no longer exists." };
  revalidatePath(`/projects/${projectId}/files`, "layout");
  return { ok: true };
}
