import { expect, test } from "vitest";
import { eventIcs } from "@/lib/calendar";

const base = { id: "e1", notes: null, endOn: "2026-12-02" };
const now = new Date("2026-12-01T00:00:00Z");

test("a timed event uses the team's time zone", () => {
  const ics = eventIcs(
    {
      ...base,
      title: "Họp",
      startOn: "2026-12-02",
      startTime: "09:00",
      endTime: "09:30",
    },
    now,
  );
  expect(ics).toContain("DTSTART;TZID=Asia/Ho_Chi_Minh:20261202T090000");
  expect(ics).toContain("DTEND;TZID=Asia/Ho_Chi_Minh:20261202T093000");
  expect(ics).toContain("SUMMARY:Họp");
});

test("an all-day event ends the day after, and text is escaped", () => {
  const ics = eventIcs(
    {
      ...base,
      title: "A, B; C",
      notes: "line1\nline2",
      startOn: "2026-12-02",
      endOn: "2026-12-03",
      startTime: null,
      endTime: null,
    },
    now,
  );
  expect(ics).toContain("DTSTART;VALUE=DATE:20261202");
  expect(ics).toContain("DTEND;VALUE=DATE:20261204");
  expect(ics).toContain("SUMMARY:A\\, B\\; C");
  expect(ics).toContain("DESCRIPTION:line1\\nline2");
});
