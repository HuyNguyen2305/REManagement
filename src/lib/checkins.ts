import { addDays, daysBetween, formatClock, weekday } from "@/lib/calendar";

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

// --- When is a question asked? Pure maths on the team's wall clock (day "2026-12-03", time "16:30"). ---

export type Moment = { day: string; time: string };
type Schedule = {
  frequency: string;
  weekdays: number[];
  atTime: string;
  startOn: string;
};

// Is this day one of the days the question is asked? Every other week counts 14 days from the first matching
// weekday on or after the day it was set up; monthly is the first such weekday of the month (day 1 to 7).
export function isAskingDay(q: Schedule, day: string) {
  const dow = weekday(day);
  switch (q.frequency) {
    case "daily":
      return q.weekdays.includes(dow);
    case "weekly":
      return dow === q.weekdays[0];
    case "biweekly": {
      let first = q.startOn;
      for (let i = 0; i < 7 && weekday(first) !== q.weekdays[0]; i++)
        first = addDays(first, 1);
      const apart = daysBetween(first, day);
      return apart >= 0 && apart % 14 === 0;
    }
    default:
      return dow === q.weekdays[0] && Number(day.slice(8, 10)) <= 7;
  }
}

// The day of the question's latest asking that has already happened (its time has passed) and came after the question was
// set up; null when it has not been asked yet. This is the one asking people can still answer.
export function latestAsking(q: Schedule, now: Moment, since: Moment) {
  for (let i = 0; i <= 45; i++) {
    const day = addDays(now.day, -i);
    if (day < since.day) return null;
    if (!isAskingDay(q, day)) continue;
    if (day === now.day && q.atTime > now.time) continue; // today's time has not come yet
    if (day === since.day && q.atTime <= since.time) return null; // it was set up after that time
    return day;
  }
  return null;
}
