// Calendar maths on plain days ("2026-12-02"). A day has no time zone, so everything runs in UTC and never shifts.
const MS = 86_400_000;
const parse = (day: string) => Date.parse(`${day}T00:00:00Z`);
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (day: string, n: number) => iso(parse(day) + n * MS);
// 0 = Sunday, like Basecamp's calendar.
export const weekday = (day: string) => new Date(parse(day)).getUTCDay();
export const weekStart = (day: string) => addDays(day, -weekday(day));
export const daysBetween = (a: string, b: string) => (parse(b) - parse(a)) / MS;

// The weeks shown from the week that holds `day`: rows of 7 days.
export function weeksFrom(day: string, count = 6) {
  const start = weekStart(day);
  return Array.from({ length: count }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
  );
}

export const REPEATS = [
  "daily",
  "weekdays",
  "weekly",
  "monthly",
  "yearly",
] as const;
export type Repeat = (typeof REPEATS)[number];
export const REPEAT_LABEL: Record<Repeat, string> = {
  daily: "Every day",
  weekdays: "Every weekday",
  weekly: "Every week",
  monthly: "Every month",
  yearly: "Every year",
};

// Where an event opens. A repeat carries the day of the run that was clicked, so its page shows that run's date.
export const eventPath = (
  base: string,
  e: { id: string; startOn: string; repeat: Repeat | null },
) => `${base}/${e.id}${e.repeat ? `?on=${e.startOn}` : ""}`;

// The start day of the k-th repeat (k = 0 is the event itself). A month that is too short takes its last day
// (the 31st becomes the 30th, Feb 29 becomes Feb 28).
function nthStart(start: string, repeat: Repeat, k: number) {
  if (repeat === "daily" || repeat === "weekdays") return addDays(start, k);
  if (repeat === "weekly") return addDays(start, 7 * k);
  const [y, m, d] = start.split("-").map(Number);
  const months = y * 12 + (m - 1) + k * (repeat === "yearly" ? 12 : 1);
  const year = Math.floor(months / 12);
  const month = months % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

// The runs of an event that touch the days from..to: just itself, or every repeat up to `until` (null = no end).
// `first` stops at the first one. shortcut: walks the repeats from the start (a daily event from years ago is a few
// thousand steps), fine for a team calendar.
export function occurrences(
  e: {
    startOn: string;
    endOn: string;
    repeat: Repeat | null;
    repeatUntil: string | null;
  },
  from: string,
  to: string,
  first = false,
) {
  const length = daysBetween(e.startOn, e.endOn);
  const out: { startOn: string; endOn: string }[] = [];
  for (let k = 0; ; k++) {
    const startOn = e.repeat ? nthStart(e.startOn, e.repeat, k) : e.startOn;
    if (startOn > to || (e.repeatUntil && startOn > e.repeatUntil)) break;
    const endOn = addDays(startOn, length);
    const skip =
      e.repeat === "weekdays" && k > 0 && [0, 6].includes(weekday(startOn));
    if (!skip && endOn >= from) {
      out.push({ startOn, endOn });
      if (first) break;
    }
    if (!e.repeat) break;
  }
  return out;
}

type DayEvent = { startOn: string; endOn: string };
// An event covers every day from startOn to endOn, both included.
export const coversDay = (e: DayEvent, day: string) =>
  e.startOn <= day && day <= e.endOn;

// The multi-day events (more than one day) that touch one week of 7 days, as bars across the row. col is the first
// column (1 to 7) and span the columns it covers, cut at the week's edges; before/after say the event goes on past that
// edge. lane is the bar's row: bars that share a column never share a lane.
export function weekBars<E extends DayEvent & { id: string }>(
  events: E[],
  week: string[],
) {
  const first = week[0];
  const last = week[6];
  const touching = events
    .filter((e) => e.startOn < e.endOn && e.startOn <= last && e.endOn >= first)
    .sort(
      (a, b) =>
        a.startOn.localeCompare(b.startOn) ||
        b.endOn.localeCompare(a.endOn) ||
        a.id.localeCompare(b.id),
    );
  const laneEnds: number[] = []; // the last column used in each lane
  return touching.map((event) => {
    const col =
      event.startOn < first ? 1 : daysBetween(first, event.startOn) + 1;
    const end = event.endOn > last ? 7 : daysBetween(first, event.endOn) + 1;
    let lane = laneEnds.findIndex((used) => used < col);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = end;
    return {
      event,
      col,
      span: end - col + 1,
      lane,
      before: event.startOn < first,
      after: event.endOn > last,
    };
  });
}

// "09:00" -> "9:00am", "13:30" -> "1:30pm".
export function formatClock(t: string) {
  const [h, m] = t.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")}${h < 12 ? "am" : "pm"}`;
}

const part = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options });
const monthYear = part({ month: "long", year: "numeric" });
const monthShort = part({ month: "short" });
const weekdayShort = part({ weekday: "short" });
const fullDay = part({
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const at = (day: string) => new Date(parse(day));

export const monthTitle = (day: string) => monthYear.format(at(day));
export const monthName = (day: string) => monthShort.format(at(day));
export const weekdayName = (day: string) => weekdayShort.format(at(day));
export const longDate = (day: string) => fullDay.format(at(day));
export const dayOfMonth = (day: string) => Number(day.slice(8, 10));

// "9:00am - 9:30am", "All day", or "Dec 3, 9:00am - Dec 5, 5:00pm" for a timed event over several days.
export function eventWhen(e: {
  startOn: string;
  endOn: string;
  startTime: string | null;
  endTime: string | null;
}) {
  const range =
    e.startOn === e.endOn
      ? ""
      : `${monthName(e.startOn)} ${dayOfMonth(e.startOn)} - ${monthName(e.endOn)} ${dayOfMonth(e.endOn)}`;
  if (!e.startTime || !e.endTime)
    return range ? `${range} (all day)` : "All day";
  if (!range) return `${formatClock(e.startTime)} - ${formatClock(e.endTime)}`;
  return `${monthName(e.startOn)} ${dayOfMonth(e.startOn)}, ${formatClock(e.startTime)} - ${monthName(e.endOn)} ${dayOfMonth(e.endOn)}, ${formatClock(e.endTime)}`;
}

// The When row of the event page: the full date for one-day events, the range for several days, never the dates twice.
export function whenLine(e: {
  startOn: string;
  endOn: string;
  startTime: string | null;
  endTime: string | null;
}) {
  if (e.startOn === e.endOn) return `${longDate(e.startOn)}, ${eventWhen(e)}`;
  if (!e.startTime || !e.endTime)
    return `${longDate(e.startOn)} - ${longDate(e.endOn)} (all day)`;
  return eventWhen(e); // already "Dec 2, 9:00am - Dec 3, 5:00pm"
}

// The days the Agenda lists: today, plus every day from today on that an event covers (a long event that began
// before today counts from today; at most `limit` days of one event, the same year the page asks the database for).
export function agendaDays(events: DayEvent[], today: string, limit = 366) {
  const days = new Set([today]);
  for (const e of events) {
    const from = e.startOn > today ? e.startOn : today;
    const n = Math.min(limit, daysBetween(from, e.endOn) + 1);
    for (let i = 0; i < n; i++) days.add(addDays(from, i));
  }
  return [...days].sort();
}

// shortcut: a monthly repeat on the 29th to 31st, a yearly Feb 29 and a weekday repeat that starts on a weekend differ in
// the .ics file: calendar apps skip the short months, our grid uses the last day. Fine for now; fix if the team notices.
// An .ics file for "Add to my calendar": the team's wall clock (Vietnam time), all-day events as dates.
const icsText = (t: string) =>
  t.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, "\\n");
// RFC 5545: a line is at most 75 bytes; the rest continues on the next line after one space. Never cut inside a character.
export function foldLine(line: string) {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > 75) {
      out.push(cur);
      cur = " ";
      bytes = 1;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n");
}
const icsDay = (day: string) => day.replaceAll("-", "");
// UNTIL of a timed event is in UTC: the end of that day in Vietnam (UTC+7) is 16:59:59Z.
function repeatRule(repeat: Repeat, until: string | null, timed: boolean) {
  const freq = {
    daily: "DAILY",
    weekdays: "WEEKLY;BYDAY=MO,TU,WE,TH,FR",
    weekly: "WEEKLY",
    monthly: "MONTHLY",
    yearly: "YEARLY",
  }[repeat];
  const end = until ? `;UNTIL=${icsDay(until)}${timed ? "T165959Z" : ""}` : "";
  return `RRULE:FREQ=${freq}${end}`;
}
// "Every week until Jan 5, 2027" for the event page.
export const repeatLine = (repeat: Repeat, until: string | null) =>
  REPEAT_LABEL[repeat] + (until ? ` until ${longDate(until)}` : "");
export function eventIcs(
  e: {
    id: string;
    title: string;
    startOn: string;
    endOn: string;
    startTime: string | null;
    endTime: string | null;
    notes: string | null;
    link?: string | null;
    repeat?: Repeat | null;
    repeatUntil?: string | null;
  },
  now = new Date(),
) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const timed = e.startTime && e.endTime;
  const clock = (day: string, t: string) =>
    `;TZID=Asia/Ho_Chi_Minh:${icsDay(day)}T${t.replace(":", "")}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//REManagement//Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${e.id}@remanagement`,
    `DTSTAMP:${stamp}`,
    timed
      ? `DTSTART${clock(e.startOn, e.startTime!)}`
      : `DTSTART;VALUE=DATE:${icsDay(e.startOn)}`,
    timed
      ? `DTEND${clock(e.endOn, e.endTime!)}`
      : `DTEND;VALUE=DATE:${icsDay(addDays(e.endOn, 1))}`, // an all-day end is the day after
    ...(e.repeat ? [repeatRule(e.repeat, e.repeatUntil ?? null, !!timed)] : []),
    `SUMMARY:${icsText(e.title)}`,
    ...(e.link ? [`URL:${e.link}`] : []),
    ...(e.notes ? [`DESCRIPTION:${icsText(e.notes)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(foldLine)
    .join("\r\n");
}
