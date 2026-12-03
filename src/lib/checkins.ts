import { formatClock } from "@/lib/calendar";

// Check-ins rules shared by the server and the pages.
export const FREQUENCIES = [
  { id: "daily", name: "Daily" },
  { id: "weekly", name: "Once a week" },
  { id: "biweekly", name: "Every other week" },
  { id: "monthly", name: "Once a month on the first" },
] as const;
export type Frequency = (typeof FREQUENCIES)[number]["id"];
export const isFrequency = (v: unknown): v is Frequency =>
  FREQUENCIES.some((f) => f.id === v);

// 0 = Sunday, like the database and Basecamp's form; the chips show Monday first.
export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const shortDay = (d: number) => WEEKDAY_NAMES[d].slice(0, 3);

// The two quick times of Basecamp's form, and what a stored "HH:MM" is called.
export const MORNING = "09:00";
export const EVENING = "16:30";
export const isTime = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

// "Every weekday at 9:00am", "Every Mon, Wed at 4:30pm", "Every other Friday at 9:00am", "On the first Wednesday of each month at 9:00am".
export function scheduleText(q: {
  frequency: string;
  weekdays: number[];
  atTime: string;
}) {
  const at = formatClock(q.atTime);
  const days = [...q.weekdays].sort(
    (a, b) => WEEK_ORDER.indexOf(a as 0) - WEEK_ORDER.indexOf(b as 0),
  );
  const one = WEEKDAY_NAMES[days[0]];
  switch (q.frequency) {
    case "daily":
      if (days.length === 7) return `Every day at ${at}`;
      if (days.join() === "1,2,3,4,5") return `Every weekday at ${at}`;
      return `Every ${days.map(shortDay).join(", ")} at ${at}`;
    case "weekly":
      return `Every ${one} at ${at}`;
    case "biweekly":
      return `Every other ${one} at ${at}`;
    default:
      return `On the first ${one} of each month at ${at}`;
  }
}
