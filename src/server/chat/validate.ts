// Pure rules for chat messages, kept apart so they can be tested without a database.
export const CHAT_MAX = 4000;

// Plain text: Vietnamese letters stay in one form (NFC), line breaks stay, spaces at the ends go.
export function parseChatMessage(
  raw: unknown,
): { body: string } | { error: string } {
  const body = String(raw ?? "")
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .trim();
  if (!body) return { error: "Write something first." };
  if (body.length > CHAT_MAX)
    return { error: `Keep it under ${CHAT_MAX} characters.` };
  return { body };
}
