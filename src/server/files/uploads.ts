"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { chatAttachments, fileVersions } from "@/db/schema";
import { deleteObject, signUpload } from "@/lib/storage";
import {
  keyBelongsToProject,
  MAX_FILE_SIZE,
  uploadKey,
} from "@/lib/upload-keys";
import { requireMember } from "@/server/access";

// Check the person may add to this project, then hand the browser one signed link to PUT the file to.
export async function startUpload(projectId: string, file: { size: number }) {
  await requireMember(projectId);
  if (
    !Number.isInteger(file.size) ||
    file.size < 1 ||
    file.size > MAX_FILE_SIZE
  )
    throw new Error("That file is empty or over 50 MB.");
  const key = uploadKey(projectId, crypto.randomUUID());
  return { key, url: await signUpload(key) };
}

// Called when an upload fails or is cancelled, so no half-sent file stays behind.
// A key that a file version or a chat file already uses is never deleted (every file row has a version row).
export async function abortUpload(
  projectId: string,
  key: string,
  thumbKey?: string,
) {
  await requireMember(projectId);
  if (!keyBelongsToProject(key, projectId)) throw new Error("Not found");
  if (thumbKey && !keyBelongsToProject(thumbKey, projectId))
    throw new Error("Not found");
  const used =
    (await db.query.fileVersions.findFirst({
      where: eq(fileVersions.storageKey, key),
    })) ??
    (await db.query.chatAttachments.findFirst({
      where: eq(chatAttachments.storageKey, key),
    }));
  if (used) return;
  await deleteObject(key);
  if (thumbKey) await deleteObject(thumbKey);
}
