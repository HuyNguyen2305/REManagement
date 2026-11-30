// Pure rules for folder names, kept apart so they can be tested without a database.
export const MAX_FOLDER_NAME = 100;

// Same cleaning as file names (keeps Vietnamese letters, drops slashes and control characters).
export function parseFolderName(
  raw: unknown,
): { name: string } | { error: string } {
  const name = String(raw ?? "")
    .normalize("NFC")
    .replace(/[\\/\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!name) return { error: "Give the folder a name." };
  if (name.length > MAX_FOLDER_NAME)
    return { error: `Keep the name under ${MAX_FOLDER_NAME} characters.` };
  return { name };
}
