export const COMMENT_MAX = 5000;

export function parseComment(value: FormDataEntryValue | null) {
  const body = String(value ?? "").trim();
  if (!body) return { error: "Write a comment first." };
  if (body.length > COMMENT_MAX)
    return { error: `Keep it under ${COMMENT_MAX} characters.` };
  return { body };
}
