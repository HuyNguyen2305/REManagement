// Pure rules for chat messages, kept apart so they can be tested without a database.
import {
  cleanFilename,
  keyBelongsToProject,
  MAX_FILE_SIZE,
} from "@/lib/upload-keys";

export const CHAT_MAX = 4000;
export const CHAT_FILES_MAX = 5;
const QUOTE_MAX = 200;

// What a reply quotes of the line it answers: its text on one line, cut at 200 characters; a line of only files is "Attachment".
export const quoteText = (body: string) =>
  body.replace(/\s+/g, " ").trim().slice(0, QUOTE_MAX) || "Attachment";

export type NewAttachment = {
  key: string;
  thumbKey: string | null;
  name: string;
  size: number;
  mimeType: string;
};

// Plain text: Vietnamese letters stay in one form (NFC), line breaks stay, spaces at the ends go.
// A message with files may have no text.
export function parseChatMessage(
  raw: unknown,
  hasFiles = false,
): { body: string } | { error: string } {
  const body = String(raw ?? "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!body && !hasFiles) return { error: "Write something first." };
  if (body.length > CHAT_MAX)
    return { error: `Keep it under ${CHAT_MAX} characters.` };
  return { body };
}

// The files the browser says it uploaded (JSON): at most 5, each key inside this project, a real size, the same key never twice.
// The browser could send anything, so every field is checked; names are cleaned like any file name.
export function parseAttachments(
  raw: unknown,
  projectId: string,
): { files: NewAttachment[] } | { error: string } {
  if (raw === null || raw === undefined || raw === "") return { files: [] };
  let list: unknown;
  try {
    list = JSON.parse(String(raw));
  } catch {
    return { error: "Those files could not be read." };
  }
  if (!Array.isArray(list)) return { error: "Those files could not be read." };
  if (list.length > CHAT_FILES_MAX)
    return { error: `Send up to ${CHAT_FILES_MAX} files at a time.` };
  const files: NewAttachment[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const f = (item ?? {}) as Record<string, unknown>;
    const { key, thumbKey, name, size, mimeType } = f;
    if (
      typeof key !== "string" ||
      !keyBelongsToProject(key, projectId) ||
      seen.has(key) ||
      (thumbKey != null &&
        (typeof thumbKey !== "string" ||
          !keyBelongsToProject(thumbKey, projectId) ||
          seen.has(thumbKey) ||
          thumbKey === key)) ||
      typeof name !== "string" ||
      typeof size !== "number" ||
      !Number.isInteger(size) ||
      size < 1 ||
      size > MAX_FILE_SIZE
    )
      return { error: "One of those files is not valid." };
    seen.add(key);
    if (typeof thumbKey === "string") seen.add(thumbKey);
    files.push({
      key,
      thumbKey: typeof thumbKey === "string" ? thumbKey : null,
      name: cleanFilename(name),
      size,
      mimeType:
        typeof mimeType === "string" && mimeType && mimeType.length <= 100
          ? mimeType
          : "application/octet-stream",
    });
  }
  return { files };
}
