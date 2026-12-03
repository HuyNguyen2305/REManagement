import { expect, test } from "vitest";
import { isAskingDay, latestAsking, scheduleText } from "@/lib/checkins";
import { parseQuestion } from "@/server/checkins/validate";

const who = "7b0a4d5e-7c1f-4a2e-9d6a-0d3f6f1b2c3d";
const form = (
  o: Record<string, string>,
  days: string[] = [],
  asked: string[] = [who],
) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  for (const d of days) f.append("day", d);
  for (const a of asked) f.append("asked", a);
  return f;
};
const base = {
  text: "Hôm nay bạn làm gì?",
  frequency: "daily",
  when: "morning",
};

test("a schedule reads in plain words", () => {
  const at = "09:00";
  expect(
    scheduleText({ frequency: "daily", weekdays: [1, 2, 3, 4, 5], atTime: at }),
  ).toBe("Every weekday at 9:00am");
  expect(
    scheduleText({
      frequency: "daily",
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      atTime: at,
    }),
  ).toBe("Every day at 9:00am");
  expect(
    scheduleText({ frequency: "daily", weekdays: [0, 3, 1], atTime: "16:30" }),
  ).toBe("Every Mon, Wed, Sun at 4:30pm");
  expect(scheduleText({ frequency: "weekly", weekdays: [1], atTime: at })).toBe(
    "Every Monday at 9:00am",
  );
  expect(
    scheduleText({ frequency: "biweekly", weekdays: [5], atTime: at }),
  ).toBe("Every other Friday at 9:00am");
  expect(
    scheduleText({ frequency: "monthly", weekdays: [3], atTime: "13:05" }),
  ).toBe("On the first Wednesday of each month at 1:05pm");
});

test("a question needs text, a frequency, days, a time and people", () => {
  expect(parseQuestion(form({ ...base, text: " " }, ["1"]))).toHaveProperty(
    "error",
  );
  expect(
    parseQuestion(form({ ...base, text: "x".repeat(201) }, ["1"])),
  ).toHaveProperty("error");
  expect(
    parseQuestion(form({ ...base, frequency: "hourly" }, ["1"])),
  ).toHaveProperty("error");
  expect(parseQuestion(form(base, []))).toHaveProperty("error"); // daily with no day
  expect(parseQuestion(form(base, ["9"]))).toHaveProperty("error"); // not a weekday
  expect(parseQuestion(form({ ...base, frequency: "weekly" }))).toHaveProperty(
    "error",
  ); // no weekday
  expect(
    parseQuestion(
      form({ ...base, when: "custom", customTime: "25:00" }, ["1"]),
    ),
  ).toHaveProperty("error");
  expect(parseQuestion(form(base, ["1"], []))).toHaveProperty("error"); // nobody asked
  expect(parseQuestion(form(base, ["1"], ["nope"]))).toHaveProperty("error"); // not an id
});

test("a good question is cleaned and takes the quick times or a custom one", () => {
  expect(
    parseQuestion(
      form({ ...base, text: "  Hôm  nay " }, ["2", "1", "2"], [who, who]),
    ),
  ).toEqual({
    text: "Hôm nay",
    frequency: "daily",
    weekdays: [2, 1],
    atTime: "09:00",
    askedIds: [who],
  });
  expect(
    parseQuestion(form({ ...base, when: "evening" }, ["1"])),
  ).toMatchObject({ atTime: "16:30" });
  expect(
    parseQuestion(
      form({ ...base, when: "custom", customTime: "07:45" }, ["1"]),
    ),
  ).toMatchObject({ atTime: "07:45" });
  expect(
    parseQuestion(form({ ...base, frequency: "monthly", weekday: "3" })),
  ).toMatchObject({ frequency: "monthly", weekdays: [3] });
});

const sched = (o: object) => ({
  frequency: "daily",
  weekdays: [1, 2, 3, 4, 5],
  atTime: "09:00",
  startOn: "2026-11-30",
  ...o,
});
const at = (day: string, time: string) => ({ day, time });
const since = at("2026-11-30", "08:00"); // set up on a Monday morning

test("a question is asked on the days its schedule says", () => {
  const weekdays = sched({});
  expect(isAskingDay(weekdays, "2026-12-03")).toBe(true); // Thursday
  expect(isAskingDay(weekdays, "2026-12-05")).toBe(false); // Saturday
  // every other week: 14 days from the first matching weekday on or after the day it was set up
  const every2 = sched({
    frequency: "biweekly",
    weekdays: [5],
    startOn: "2026-12-03",
  });
  expect(
    ["2026-12-04", "2026-12-18", "2027-01-01"].map((d) =>
      isAskingDay(every2, d),
    ),
  ).toEqual([true, true, true]);
  expect(
    ["2026-11-27", "2026-12-11", "2026-12-25"].map((d) =>
      isAskingDay(every2, d),
    ),
  ).toEqual([false, false, false]);
  // monthly: the first such weekday of the month (day 1 to 7)
  const monthly = sched({ frequency: "monthly", weekdays: [3] });
  expect(
    ["2026-12-02", "2027-01-06"].map((d) => isAskingDay(monthly, d)),
  ).toEqual([true, true]);
  expect(
    ["2026-12-09", "2026-12-30"].map((d) => isAskingDay(monthly, d)),
  ).toEqual([false, false]);
});

test("the latest asking is the last scheduled time that has already passed and came after set-up", () => {
  const q = sched({});
  expect(latestAsking(q, at("2026-12-03", "10:00"), since)).toBe("2026-12-03");
  expect(latestAsking(q, at("2026-12-03", "08:59"), since)).toBe("2026-12-02"); // today's 9:00 has not come
  expect(latestAsking(q, at("2026-12-03", "09:00"), since)).toBe("2026-12-03"); // exactly on time
  expect(latestAsking(q, at("2026-12-05", "12:00"), since)).toBe("2026-12-04"); // Saturday: Friday's asking
  // set up after that day's time: nothing to answer yet
  expect(
    latestAsking(q, at("2026-12-03", "10:00"), at("2026-12-03", "09:30")),
  ).toBeNull();
  expect(
    latestAsking(q, at("2026-12-03", "10:00"), at("2026-12-03", "08:00")),
  ).toBe("2026-12-03");
  // weekly Friday, set up on Monday: nothing until Friday
  const weekly = sched({ frequency: "weekly", weekdays: [5] });
  expect(latestAsking(weekly, at("2026-12-03", "10:00"), since)).toBeNull();
  expect(latestAsking(weekly, at("2026-12-04", "10:00"), since)).toBe(
    "2026-12-04",
  );
  expect(latestAsking(weekly, at("2026-12-09", "10:00"), since)).toBe(
    "2026-12-04",
  ); // a missed asking stays the latest until the next
});

test("a resumed question asks again only from the resume time", () => {
  const q = sched({});
  // resumed on Friday 2026-12-04 at 10:00, after Friday's 9:00
  expect(
    latestAsking(q, at("2026-12-04", "12:00"), at("2026-12-04", "10:00")),
  ).toBeNull();
  expect(
    latestAsking(q, at("2026-12-07", "09:00"), at("2026-12-04", "10:00")),
  ).toBe("2026-12-07");
  expect(
    latestAsking(q, at("2026-12-05", "12:00"), at("2026-12-04", "10:00")),
  ).toBeNull(); // Saturday: not an asking day
});
