import { expect, test } from "vitest";
import {
  addDays,
  agendaDays,
  coversDay,
  eventWhen,
  formatClock,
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
