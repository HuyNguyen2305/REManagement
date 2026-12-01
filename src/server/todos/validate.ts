import { isUuid } from "@/lib/uuid";

// Pure rules for lists and to-dos, kept apart so they can be tested without a database.
export const TITLE_MAX = 200;
export const NOTES_MAX = 5000;
export const LIST_NAME_MAX = 100;
export const LIST_DESCRIPTION_MAX = 500;
const ASSIGNEES_MAX = 50;

const clean = (value: FormDataEntryValue | null) =>
  String(value ?? "")
    .normalize("NFC")
    .trim();

export function parseListInput(
  formData: FormData,
): { name: string; description: string | null } | { error: string } {
  const name = clean(formData.get("name")).replace(/\s+/g, " ");
  const description = clean(formData.get("description"));
  if (!name) return { error: "Give the list a name." };
  if (name.length > LIST_NAME_MAX)
    return { error: `Keep the name under ${LIST_NAME_MAX} characters.` };
  if (description.length > LIST_DESCRIPTION_MAX)
    return {
      error: `Keep the description under ${LIST_DESCRIPTION_MAX} characters.`,
    };
  return { name, description: description || null };
}

// "2026-02-31" has the right shape but is not a day: round-trip it to be sure.
export function isRealDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function parseTodoInput(formData: FormData):
  | {
      title: string;
      notes: string;
      dueOn: string | null;
      assigneeIds: string[];
    }
  | { error: string } {
  const title = clean(formData.get("title")).replace(/\s+/g, " ");
  const notes = clean(formData.get("notes"));
  const dueOn = clean(formData.get("dueOn"));
  if (!title) return { error: "Give the to-do a title." };
  if (title.length > TITLE_MAX)
    return { error: `Keep the title under ${TITLE_MAX} characters.` };
  if (notes.length > NOTES_MAX)
    return { error: `Keep the notes under ${NOTES_MAX} characters.` };
  if (dueOn && !isRealDay(dueOn))
    return { error: "That due date isn't valid." };
  const assigneeIds = [
    ...new Set(
      formData
        .getAll("assignee")
        .map(String)
        .filter((id) => isUuid(id)),
    ),
  ];
  if (assigneeIds.length > ASSIGNEES_MAX)
    return { error: "That's too many people on one to-do." };
  return { title, notes, dueOn: dueOn || null, assigneeIds };
}
