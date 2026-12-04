import { expect, test } from "vitest";
import {
  addDays,
  agendaDays,
  coversDay,
  eventWhen,
  eventIcs,
  eventPath,
  formatClock,
  occurrences,
  weekBars,
  weekStart,
  weeksFrom,
} from "@/lib/calendar";
import { parseEventInput } from "@/server/events/validate";

test("day maths crosses months and years, weeks start on Sunday", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  expect(weekStart("2026-12-02")).toBe("2026-11-29"); // a Wednesday
  const w = weeksFrom("2026-12-02", 6);
  expect(w).toHaveLength(6);
  expect(w[0][0]).toBe("2026-11-29");
  expect(w[5][6]).toBe("2027-01-09");
  const span = { startOn: "2026-12-01", endOn: "2026-12-03" };
  expect(coversDay(span, "2026-12-03")).toBe(true);
  expect(coversDay(span, "2026-12-04")).toBe(false);
});

test("times and event ranges read like Basecamp", () => {
  expect(formatClock("00:05")).toBe("12:05am");
  expect(formatClock("13:30")).toBe("1:30pm");
  const e = {
    startOn: "2026-12-02",
    endOn: "2026-12-02",
    startTime: "09:00",
    endTime: "09:30",
  };
  expect(eventWhen(e)).toBe("9:00am - 9:30am");
  expect(eventWhen({ ...e, startTime: null, endTime: null })).toBe("All day");
  expect(eventWhen({ ...e, endOn: "2026-12-04" })).toBe(
    "Dec 2, 9:00am - Dec 4, 9:30am",
  );
});

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const ok = {
  title: " Họp  dự án ",
  startOn: "2026-12-02",
  endOn: "2026-12-02",
  startTime: "09:00",
  endTime: "10:00",
};

test("event rules", () => {
  expect(parseEventInput(form(ok))).toMatchObject({
    title: "Họp dự án",
    startTime: "09:00",
  });
  expect(parseEventInput(form({ ...ok, allDay: "on" }))).toMatchObject({
    startTime: null,
    endTime: null,
  });
  expect(parseEventInput(form({ ...ok, title: " " }))).toHaveProperty("error");
  expect(
    parseEventInput(form({ ...ok, startOn: "2026-02-31" })),
  ).toHaveProperty("error");
  expect(parseEventInput(form({ ...ok, endOn: "2026-12-01" }))).toHaveProperty(
    "error",
  );
  expect(parseEventInput(form({ ...ok, endTime: "08:00" }))).toHaveProperty(
    "error",
  );
  expect(parseEventInput(form({ ...ok, startTime: "" }))).toHaveProperty(
    "error",
  );
  const bad = form(ok);
  bad.append("participant", "not-a-uuid");
  expect(parseEventInput(bad)).toHaveProperty("error");
});

test("the Agenda lists today and every later day an event covers", () => {
  const today = "2026-12-02";
  expect(agendaDays([], today)).toEqual([today]);
  // began in September, still running: it must show from today on
  const long = { startOn: "2026-09-01", endOn: "2026-12-04" };
  expect(agendaDays([long], today)).toEqual([
    today,
    "2026-12-03",
    "2026-12-04",
  ]);
  // already over: not listed
  expect(
    agendaDays([{ startOn: "2026-11-01", endOn: "2026-11-02" }], today),
  ).toEqual([today]);
  // a year-long event is cut at the limit
  expect(
    agendaDays([{ startOn: today, endOn: "2027-12-31" }], today, 5),
  ).toHaveLength(5);
});

// The week of Sun 2026-12-06 to Sat 2026-12-12.
const WEEK = weeksFrom("2026-12-06", 1)[0];
const ev = (id: string, startOn: string, endOn: string) => ({
  id,
  startOn,
  endOn,
});

test("a multi-day event is one bar over the columns it covers; one-day events get none", () => {
  const bars = weekBars(
    [ev("a", "2026-12-07", "2026-12-09"), ev("b", "2026-12-08", "2026-12-08")],
    WEEK,
  );
  expect(bars).toHaveLength(1);
  expect(bars[0]).toMatchObject({
    col: 2,
    span: 3,
    lane: 0,
    before: false,
    after: false,
  });
});

test("a bar is cut at the week's edges and says it goes on", () => {
  const [bar] = weekBars([ev("a", "2026-12-04", "2026-12-15")], WEEK);
  expect(bar).toMatchObject({ col: 1, span: 7, before: true, after: true });
  const [touch] = weekBars([ev("b", "2026-12-12", "2026-12-14")], WEEK);
  expect(touch).toMatchObject({ col: 7, span: 1, before: false, after: true });
  expect(weekBars([ev("c", "2026-12-13", "2026-12-14")], WEEK)).toEqual([]);
  expect(weekBars([ev("d", "2026-12-01", "2026-12-05")], WEEK)).toEqual([]);
});

test("bars that share a day sit on different lanes, and a later one reuses a free lane", () => {
  const bars = weekBars(
    [
      ev("a", "2026-12-06", "2026-12-08"),
      ev("b", "2026-12-07", "2026-12-09"),
      ev("c", "2026-12-10", "2026-12-11"),
    ],
    WEEK,
  );
  expect(bars.map((b) => [b.event.id, b.lane])).toEqual([
    ["a", 0],
    ["b", 1],
    ["c", 0],
  ]);
});

const once = { repeat: null, repeatUntil: null };
test("occurrences: a plain event is itself, only when it touches the range", () => {
  const e = { startOn: "2026-12-10", endOn: "2026-12-12", ...once };
  expect(occurrences(e, "2026-12-01", "2026-12-31")).toEqual([
    { startOn: "2026-12-10", endOn: "2026-12-12" },
  ]);
  expect(occurrences(e, "2026-12-13", "2026-12-31")).toEqual([]);
});

test("occurrences: weekly keeps the length and stops at 'until'", () => {
  const e = {
    startOn: "2026-12-01",
    endOn: "2026-12-02",
    repeat: "weekly" as const,
    repeatUntil: "2026-12-15",
  };
  expect(occurrences(e, "2026-12-03", "2027-01-31")).toEqual([
    { startOn: "2026-12-08", endOn: "2026-12-09" },
    { startOn: "2026-12-15", endOn: "2026-12-16" },
  ]);
  // A run that began before the range but still covers its first day counts.
  expect(occurrences(e, "2026-12-09", "2026-12-09")).toEqual([
    { startOn: "2026-12-08", endOn: "2026-12-09" },
  ]);
});

test("occurrences: monthly on the 31st takes the last day; yearly Feb 29 takes Feb 28", () => {
  const m = {
    startOn: "2026-01-31",
    endOn: "2026-01-31",
    repeat: "monthly" as const,
    repeatUntil: null,
  };
  expect(
    occurrences(m, "2026-02-01", "2026-04-30").map((o) => o.startOn),
  ).toEqual(["2026-02-28", "2026-03-31", "2026-04-30"]);
  const y = {
    startOn: "2024-02-29",
    endOn: "2024-02-29",
    repeat: "yearly" as const,
    repeatUntil: null,
  };
  expect(
    occurrences(y, "2025-01-01", "2028-12-31").map((o) => o.startOn),
  ).toEqual(["2025-02-28", "2026-02-28", "2027-02-28", "2028-02-29"]);
});

test("occurrences: weekdays skip the weekend, and first stops at one", () => {
  const e = {
    startOn: "2026-12-04",
    endOn: "2026-12-04",
    repeat: "weekdays" as const,
    repeatUntil: null,
  }; // a Friday
  expect(
    occurrences(e, "2026-12-05", "2026-12-09").map((o) => o.startOn),
  ).toEqual(["2026-12-07", "2026-12-08", "2026-12-09"]);
  expect(occurrences(e, "2026-12-05", "2026-12-09", true)).toHaveLength(1);
});

test("event input: repeat and until", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({
      title: "x",
      startOn: "2026-12-04",
      allDay: "on",
      ...o,
    }))
      f.set(k, v);
    return f;
  };
  expect(
    parseEventInput(form({ repeat: "weekly", repeatUntil: "2027-01-01" })),
  ).toMatchObject({ repeat: "weekly", repeatUntil: "2027-01-01" });
  expect(
    parseEventInput(form({ repeat: "bogus", repeatUntil: "2027-01-01" })),
  ).toMatchObject({ repeat: null, repeatUntil: null });
  expect(
    parseEventInput(form({ repeat: "daily", repeatUntil: "2026-12-01" })),
  ).toHaveProperty("error");
});

test("event input: link must be a web address, circle is a switch", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({
      title: "x",
      startOn: "2026-12-04",
      allDay: "on",
      ...o,
    }))
      f.set(k, v);
    return f;
  };
  expect(
    parseEventInput(form({ link: "meet.google.com/abc", circled: "on" })),
  ).toMatchObject({ link: "https://meet.google.com/abc", circled: true });
  expect(parseEventInput(form({}))).toMatchObject({
    link: null,
    circled: false,
  });
  expect(parseEventInput(form({ link: "javascript:alert(1)" }))).toHaveProperty(
    "error",
  );
});

test("eventIcs carries the repeat", () => {
  const base = {
    id: "a",
    title: "t",
    startOn: "2026-12-04",
    endOn: "2026-12-04",
    startTime: null,
    endTime: null,
    notes: null,
  };
  expect(
    eventIcs({ ...base, repeat: "weekdays", repeatUntil: "2027-01-01" }),
  ).toContain("RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR;UNTIL=20270101\r\n");
});

test("eventPath carries the run's day only for a repeat", () => {
  const e = { id: "a", startOn: "2026-12-18" };
  expect(eventPath("/b", { ...e, repeat: null })).toBe("/b/a");
  expect(eventPath("/b", { ...e, repeat: "weekly" })).toBe(
    "/b/a?on=2026-12-18",
  );
});
