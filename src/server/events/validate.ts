import { REPEATS, type Repeat } from "@/lib/calendar";
import { isUuid } from "@/lib/uuid";
import { parseWebUrl } from "@/server/links/validate";
import { isRealDay } from "@/server/todos/validate";

// Pure rules for events, kept apart so they can be tested without a database.
export const TITLE_MAX = 200;
export const NOTES_MAX = 5000;
const PEOPLE_MAX = 50;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export type EventInput = {
  title: string;
  startOn: string;
  endOn: string;
  startTime: string | null; // null = all day
  endTime: string | null;
  notes: string;
  link: string | null;
  circled: boolean;
  repeat: Repeat | null;
  repeatUntil: string | null;
  participantIds: string[];
};

export function parseEventInput(
  formData: FormData,
): EventInput | { error: string } {
  const text = (k: string) =>
    String(formData.get(k) ?? "")
      .normalize("NFC")
      .trim();
  const title = text("title").replace(/\s+/g, " ");
  const startOn = text("startOn");
  const endOn = text("endOn") || startOn;
  const allDay = formData.get("allDay") === "on";
  const notes = text("notes");

  if (!title) return { error: "Give the event a name." };
  if (title.length > TITLE_MAX)
    return { error: `Keep the name under ${TITLE_MAX} characters.` };
  if (!isRealDay(startOn) || !isRealDay(endOn))
    return { error: "Pick real dates." };
  if (endOn < startOn)
    return { error: "The event cannot end before it starts." };
  if (notes.length > NOTES_MAX)
    return { error: `Keep the notes under ${NOTES_MAX} characters.` };

  const repeat = REPEATS.find((r) => r === text("repeat")) ?? null;
  const until = repeat ? text("repeatUntil") : "";
  if (until && (!isRealDay(until) || until < startOn))
    return { error: "The repeat cannot end before the event starts." };

  const rawLink = text("link");
  const parsedLink = rawLink ? parseWebUrl(rawLink, null) : null;
  if (parsedLink && "error" in parsedLink) return { error: parsedLink.error };

  let startTime: string | null = null;
  let endTime: string | null = null;
  if (!allDay) {
    startTime = text("startTime");
    endTime = text("endTime");
    if (!CLOCK.test(startTime) || !CLOCK.test(endTime))
      return { error: "Pick a start and an end time, or turn on All day." };
    if (endOn === startOn && endTime < startTime)
      return { error: "The event cannot end before it starts." };
  }

  const participantIds = [
    ...new Set(formData.getAll("participant").map(String)),
  ];
  if (participantIds.length > PEOPLE_MAX || !participantIds.every(isUuid))
    return { error: "Those people are not on this project." };
  return {
    title,
    startOn,
    endOn,
    startTime,
    endTime,
    notes,
    link: parsedLink?.url ?? null,
    circled: formData.get("circled") === "on",
    repeat,
    repeatUntil: until || null,
    participantIds,
  };
}
