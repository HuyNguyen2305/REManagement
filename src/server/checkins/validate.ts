import { EVENING, isFrequency, isTime, MORNING } from "@/lib/checkins";
import { isUuid } from "@/lib/uuid";

// Pure rules for a check-in question, kept apart so they can be tested without a database.
export const QUESTION_MAX = 200;
const ASKED_MAX = 50;

export type QuestionInput = {
  text: string;
  frequency: string;
  weekdays: number[];
  atTime: string;
  askedIds: string[];
};

// The form: "text"; "frequency"; "day" checkboxes (daily) or one "weekday" (the others); "when" = morning | evening |
// custom (with "customTime"); "asked" checkboxes of member ids.
export function parseQuestion(
  formData: FormData,
): QuestionInput | { error: string } {
  const text = String(formData.get("text") ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return { error: "Type the question you want to ask." };
  if (text.length > QUESTION_MAX)
    return { error: `Keep the question under ${QUESTION_MAX} characters.` };

  const frequency = String(formData.get("frequency") ?? "");
  if (!isFrequency(frequency)) return { error: "Pick how often to ask." };
  const day = (v: FormDataEntryValue) => {
    if (String(v).trim() === "") return null; // Number("") is 0, which would pass as Sunday
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 && n <= 6 ? n : null;
  };
  const weekdays =
    frequency === "daily"
      ? [...new Set(formData.getAll("day").map(day))].filter(
          (n): n is number => n !== null,
        )
      : [day(formData.get("weekday") ?? "")].filter(
          (n): n is number => n !== null,
        );
  if (weekdays.length === 0)
    return {
      error:
        frequency === "daily" ? "Pick at least one day." : "Pick a weekday.",
    };

  const when = String(formData.get("when") ?? "morning");
  const custom = String(formData.get("customTime") ?? "");
  const atTime =
    when === "morning" ? MORNING : when === "evening" ? EVENING : custom;
  if (!isTime(atTime)) return { error: "Pick a time of day." };

  const askedIds = [
    ...new Set(
      formData
        .getAll("asked")
        .map(String)
        .filter((id) => isUuid(id)),
    ),
  ];
  if (askedIds.length === 0) return { error: "Pick at least one person." };
  if (askedIds.length > ASKED_MAX)
    return { error: "That's too many people for one question." };
  return { text, frequency, weekdays, atTime, askedIds };
}
