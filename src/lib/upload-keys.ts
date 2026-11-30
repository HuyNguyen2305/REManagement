// Pure rules for uploads (no network): file limits, part splitting, storage keys. Shared by the server actions and the browser uploader.

export const PART_SIZE = 16 * 1024 * 1024; // R2 needs at least 5 MB per part except the last
export const MAX_FILE_SIZE = 5 * 1024 ** 3; // R2's single-upload limit: 5 GB (320 parts of 16 MB)

// Keep Vietnamese and any other letters; drop path separators and control characters, so a name can't climb out of its folder.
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

// Byte ranges of each part: [start, end) pairs, the last one shorter.
export function splitParts(size: number, partSize = PART_SIZE) {
  const parts: { start: number; end: number }[] = [];
  for (let start = 0; start < size; start += partSize)
    parts.push({ start, end: Math.min(start + partSize, size) });
  return parts;
}

export const uploadKey = (projectId: string, id: string, filename: string) =>
  `projects/${projectId}/${id}/${cleanFilename(filename)}`;

// A project's files live under its own prefix; refuse any key outside it (or one that tries `..`).
export function keyBelongsToProject(key: string, projectId: string) {
  return (
    key.startsWith(`projects/${projectId}/`) &&
    !key.split("/").some((part) => part === "..")
  );
}
