"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { fileVersions, files, folders } from "@/db/schema";
import { signDownload } from "@/lib/storage";
import {
  cleanFilename,
  keyBelongsToProject,
  MAX_FILE_SIZE,
} from "@/lib/upload-keys";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { inActiveTool } from "@/server/tool-lookup";
import { logActivity } from "@/server/activity";
import { keysInUse } from "./key-use";

// Called after the browser finished uploading to storage: records the file and its Activity row together.
export async function saveFile(
  projectId: string,
  toolId: string,
  folderId: string | null,
  upload: {
    key: string;
    name: string;
    size: number;
    type: string;
    thumbKey?: string;
  },
) {
  const gate = await toolGate(projectId, toolId, "files");
  if (!gate) throw new Error("Not found");
  const { user } = gate;
  if (!keyBelongsToProject(upload.key, projectId)) throw new Error("Not found");
  if (upload.thumbKey && !keyBelongsToProject(upload.thumbKey, projectId))
    throw new Error("Not found");
  if (
    !Number.isInteger(upload.size) ||
    upload.size < 1 ||
    upload.size > MAX_FILE_SIZE
  )
    throw new Error("That file is empty or over 50 MB.");
  if (
    await keysInUse(
      upload.thumbKey ? [upload.key, upload.thumbKey] : [upload.key],
    )
  )
    throw new Error("Not found"); // a key that already belongs to another file or chat file
  if (folderId) {
    const folder = isUuid(folderId)
      ? await db.query.folders.findFirst({
          where: and(
            eq(folders.id, folderId),
            eq(folders.toolId, toolId),
            isNull(folders.deletedAt),
          ),
        })
      : null;
    if (!folder) throw new Error("That folder no longer exists.");
  }
  const name = cleanFilename(upload.name);
  const mimeType = upload.type.slice(0, 100) || "application/octet-stream";

  await db.transaction(async (tx) => {
    const [file] = await tx
      .insert(files)
      .values({
        projectId,
        toolId,
        folderId,
        name,
        size: upload.size,
        mimeType,
        storageKey: upload.key,
        thumbKey: upload.thumbKey ?? null,
        uploadedById: user.id,
      })
      .returning({ id: files.id });
    await tx.insert(fileVersions).values({
      fileId: file.id,
      size: upload.size,
      mimeType,
      storageKey: upload.key,
      thumbKey: upload.thumbKey ?? null,
      uploadedById: user.id,
    });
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

// Uploading again to an existing file: the new upload becomes the current version, the old ones stay in the list.
export async function replaceFile(
  projectId: string,
  fileId: string,
  upload: { key: string; size: number; type: string; thumbKey?: string },
) {
  const { user } = await requireMember(projectId);
  if (!keyBelongsToProject(upload.key, projectId)) throw new Error("Not found");
  if (upload.thumbKey && !keyBelongsToProject(upload.thumbKey, projectId))
    throw new Error("Not found");
  if (
    !Number.isInteger(upload.size) ||
    upload.size < 1 ||
    upload.size > MAX_FILE_SIZE
  )
    throw new Error("That file is empty or over 50 MB.");
  if (
    await keysInUse(
      upload.thumbKey ? [upload.key, upload.thumbKey] : [upload.key],
    )
  )
    throw new Error("Not found"); // a key that already belongs to another file or chat file
  const mimeType = upload.type.slice(0, 100) || "application/octet-stream";

  await db.transaction(async (tx) => {
    const [file] = isUuid(fileId)
      ? await tx
          .update(files)
          .set({
            storageKey: upload.key,
            thumbKey: upload.thumbKey ?? null,
            size: upload.size,
            mimeType,
          })
          .where(
            and(
              eq(files.id, fileId),
              eq(files.projectId, projectId),
              inActiveTool(files.toolId),
              isNull(files.deletedAt),
            ),
          )
          .returning({ name: files.name })
      : [];
    if (!file) throw new Error("That file no longer exists.");
    await tx.insert(fileVersions).values({
      fileId,
      size: upload.size,
      mimeType,
      storageKey: upload.key,
      thumbKey: upload.thumbKey ?? null,
      uploadedById: user.id,
    });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "uploaded",
      subjectType: "file",
      subjectId: fileId,
      summary: `uploaded a new version of ${file.name}`,
    });
  });
  revalidatePath(`/projects/${projectId}/files`, "layout");
}

// Form action on the Download button: checks membership, then sends the browser to a 5-minute signed link.
// With a versionId it sends that older version instead of the current one.
export async function downloadFile(
  projectId: string,
  fileId: string,
  versionId?: string,
) {
  await requireMember(projectId);
  const file = isUuid(fileId)
    ? await db.query.files.findFirst({
        where: and(
          eq(files.id, fileId),
          eq(files.projectId, projectId),
          inActiveTool(files.toolId),
          isNull(files.deletedAt),
        ),
      })
    : null;
  if (!file) throw new Error("Not found");
  let key = file.storageKey;
  if (versionId) {
    const version = isUuid(versionId)
      ? await db.query.fileVersions.findFirst({
          where: and(
            eq(fileVersions.id, versionId),
            eq(fileVersions.fileId, file.id),
          ),
        })
      : null;
    if (!version) throw new Error("Not found");
    key = version.storageKey;
  }
  redirect(await signDownload(key, file.name));
}

type RenameFileState = { error?: string; ok?: boolean };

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
    .where(
      and(
        eq(files.id, fileId),
        eq(files.projectId, projectId),
        inActiveTool(files.toolId),
        isNull(files.deletedAt),
      ),
    )
    .returning({ id: files.id });
  if (updated.length === 0) return { error: "That file no longer exists." };
  revalidatePath(`/projects/${projectId}/files`, "layout");
  return { ok: true };
}
