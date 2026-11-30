"use server";

import {
  abortMultipartUpload,
  completeMultipartUpload,
  signPartUrls,
  startMultipartUpload,
} from "@/lib/r2";
import {
  keyBelongsToProject,
  MAX_FILE_SIZE,
  PART_SIZE,
  splitParts,
  uploadKey,
} from "@/lib/upload-keys";
import { requireMember } from "@/server/access";

export type StartedUpload = {
  key: string;
  uploadId: string;
  partSize: number;
  partUrls: string[];
};

// Step 1 of an upload: check the person may add to this project, then hand the browser one signed link per part.
export async function startUpload(
  projectId: string,
  file: { name: string; size: number; type: string },
): Promise<StartedUpload> {
  await requireMember(projectId);
  if (
    !Number.isInteger(file.size) ||
    file.size < 1 ||
    file.size > MAX_FILE_SIZE
  )
    throw new Error("That file is empty or over 5 GB.");
  const key = uploadKey(projectId, crypto.randomUUID(), file.name);
  const uploadId = await startMultipartUpload(
    key,
    file.type || "application/octet-stream",
  );
  const partUrls = await signPartUrls(
    key,
    uploadId,
    splitParts(file.size).length,
  );
  return { key, uploadId, partSize: PART_SIZE, partUrls };
}

// Step 3: the browser sends back each part's ETag; R2 stitches the parts into one file.
export async function completeUpload(
  projectId: string,
  key: string,
  uploadId: string,
  parts: { partNumber: number; etag: string }[],
) {
  await requireMember(projectId);
  if (!keyBelongsToProject(key, projectId)) throw new Error("Not found");
  const valid =
    Array.isArray(parts) &&
    parts.length > 0 &&
    parts.length <= 10_000 &&
    parts.every(
      (p) =>
        Number.isInteger(p.partNumber) &&
        p.partNumber >= 1 &&
        typeof p.etag === "string" &&
        p.etag.length > 0,
    );
  if (!valid) throw new Error("Bad part list");
  await completeMultipartUpload(
    key,
    uploadId,
    [...parts].sort((a, b) => a.partNumber - b.partNumber),
  );
}

// Called when an upload fails or is cancelled, so R2 doesn't keep the half-sent parts.
export async function abortUpload(
  projectId: string,
  key: string,
  uploadId: string,
) {
  await requireMember(projectId);
  if (!keyBelongsToProject(key, projectId)) throw new Error("Not found");
  await abortMultipartUpload(key, uploadId);
}
