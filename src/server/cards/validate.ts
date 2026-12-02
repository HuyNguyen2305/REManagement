// Pure rules for the Card Table, kept apart so they can be tested without a database.
export const COLUMN_NAME_MAX = 40;
export const CARD_TITLE_MAX = 200;

const clean = (raw: unknown) =>
  String(raw ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();

export function parseColumnName(
  raw: unknown,
): { name: string } | { error: string } {
  const name = clean(raw);
  if (!name) return { error: "Give the column a name." };
  if (name.length > COLUMN_NAME_MAX)
    return { error: `Keep the name under ${COLUMN_NAME_MAX} characters.` };
  return { name };
}

export function parseCardTitle(
  raw: unknown,
): { title: string } | { error: string } {
  const title = clean(raw);
  if (!title) return { error: "Give the card a title." };
  if (title.length > CARD_TITLE_MAX)
    return { error: `Keep the title under ${CARD_TITLE_MAX} characters.` };
  return { title };
}
