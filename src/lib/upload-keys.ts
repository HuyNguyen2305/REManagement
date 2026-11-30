// Pure rules for uploads (no network): file limits, file names and storage keys. Shared by the server actions and the browser uploader.

// Supabase's free plan caps one file at 50 MB. Raise it here and in the bucket settings on Pro, or swap src/lib/storage.ts.
export const MAX_FILE_SIZE = 50 * 1024 * 1024;

// Keep Vietnamese and any other letters; drop path separators and control characters, so a name can't climb out of its folder.
// For the file record's display and download name (step 8), never for the storage key.
export function cleanFilename(name: string) {
  const cleaned = name
    .normalize("NFC")
    .replace(/[\\/\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "") // no hidden or dot-only names
    .trim();
  if (!cleaned) return "file";
  if (cleaned.length <= 200) return cleaned;
  const dot = cleaned.lastIndexOf(".");
  const ext = dot > 0 && cleaned.length - dot <= 12 ? cleaned.slice(dot) : "";
  return cleaned.slice(0, 200 - ext.length) + ext;
}

// Storage keys must be plain ASCII (Supabase rejects "Bản vẽ.pdf"), so the key is just the id.
export const uploadKey = (projectId: string, id: string) =>
  `projects/${projectId}/${id}`;

// A project's files live under its own prefix; refuse any key outside it (or one that tries `..`).
export function keyBelongsToProject(key: string, projectId: string) {
  return (
    key.startsWith(`projects/${projectId}/`) &&
    !key.split("/").some((part) => part === "..")
  );
}
