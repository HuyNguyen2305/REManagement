import "server-only";
import { inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  chatAttachments,
  documentImages,
  fileVersions,
  files,
} from "@/db/schema";

// True when any of these storage keys is already a file, a file version, a chat file or a doc picture (as the file itself or its thumbnail).
// A key must belong to one record only: deleting that record deletes the stored object, so a shared key would break the other.
export async function keysInUse(keys: string[]) {
  if (keys.length === 0) return false;
  const found = await Promise.all([
    db
      .select({ id: files.id })
      .from(files)
      .where(or(inArray(files.storageKey, keys), inArray(files.thumbKey, keys)))
      .limit(1),
    db
      .select({ id: fileVersions.id })
      .from(fileVersions)
      .where(
        or(
          inArray(fileVersions.storageKey, keys),
          inArray(fileVersions.thumbKey, keys),
        ),
      )
      .limit(1),
    db
      .select({ id: documentImages.id })
      .from(documentImages)
      .where(inArray(documentImages.storageKey, keys))
      .limit(1),
    db
      .select({ id: chatAttachments.id })
      .from(chatAttachments)
      .where(
        or(
          inArray(chatAttachments.storageKey, keys),
          inArray(chatAttachments.thumbKey, keys),
        ),
      )
      .limit(1),
  ]);
  return found.some((rows) => rows.length > 0);
}
