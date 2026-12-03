import { expect, test } from "vitest";
import { scheduleText } from "@/lib/checkins";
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
