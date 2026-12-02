import { isUuid } from "@/lib/uuid";
import { BODY_MAX, cleanBody } from "@/server/messages/validate";
import { isRealDay } from "@/server/todos/validate";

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

export const STEP_TITLE_MAX = 200;
const ASSIGNEES_MAX = 50;

// The card form: title, rich notes (cleaned HTML), an optional due day and who it is for (checkboxes named "assignee").
export function parseCardInput(formData: FormData):
  | {
      title: string;
      notes: string;
      dueOn: string | null;
      assigneeIds: string[];
    }
  | { error: string } {
  const parsed = parseCardTitle(formData.get("title"));
  if ("error" in parsed) return parsed;
  const notes = cleanBody(String(formData.get("notes") ?? ""));
  if (notes.length > BODY_MAX)
    return { error: "The notes are too long. Cut some and try again." };
  const dueOn = String(formData.get("dueOn") ?? "").trim();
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
    return { error: "That is too many people for one card." };
  return {
    title: parsed.title,
    notes: notes === "<p></p>" ? "" : notes,
    dueOn: dueOn || null,
    assigneeIds,
  };
}

// A subtask: a title, one optional person ("assignee") and an optional day.
export function parseStepInput(
  formData: FormData,
):
  | { title: string; assigneeId: string | null; dueOn: string | null }
  | { error: string } {
  const title = clean(formData.get("title"));
  if (!title) return { error: "Describe the subtask." };
  if (title.length > STEP_TITLE_MAX)
    return { error: `Keep it under ${STEP_TITLE_MAX} characters.` };
  const dueOn = String(formData.get("dueOn") ?? "").trim();
  if (dueOn && !isRealDay(dueOn))
    return { error: "That due date isn't valid." };
  const who = String(formData.get("assignee") ?? "");
  if (who && !isUuid(who)) return { error: "Pick someone on this project." };
  return { title, assigneeId: who || null, dueOn: dueOn || null };
}
