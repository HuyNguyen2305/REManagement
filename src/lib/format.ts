// The team is in Vietnam. Format every date in one zone, so the server (UTC on Vercel) and the browser show the same day and time.
const TZ = "Asia/Ho_Chi_Minh";

const fmt = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, ...options });

const shortDate = fmt({ day: "numeric", month: "short" });
const longDay = fmt({
  weekday: "long",
  day: "numeric",
  month: "long",
});
const time = fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export const formatShortDate = (d: Date) => shortDate.format(d);
export const formatDay = (d: Date) => longDay.format(d);
export const formatTime = (d: Date) => time.format(d);

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

// A due date ("2026-11-13", a calendar day with no time zone) as "Fri 13 Nov".
const dueDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});
// Today as "2026-12-01" in the team's zone, to compare with a due date.
export const todayDay = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());

// The day of a moment as "2026-12-01" in the team's zone, to tell whether two messages are on the same day.
export const dayOf = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);

// A moment as the team's wall clock: the day ("2026-12-03") and the time ("16:30").
export function zoneParts(d: Date) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  return { day, time };
}

export const formatDue = (day: string) =>
  dueDay.format(new Date(`${day}T00:00:00Z`));

// Same with the year, for ranges that can cross one ("Wed 20 Jan 2027").
const dueDayYear = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
export const formatDueYear = (day: string) =>
  dueDayYear.format(new Date(`${day}T00:00:00Z`));

// "Nguyễn Văn An" -> "Nguyễn A.", "An" -> "An": first word and the initial of the last.
export function shortName(name: string) {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return words[0] ?? "";
  return `${words[0]} ${words[words.length - 1][0].toUpperCase()}.`;
}
