import { expect, test } from "vitest";
import {
  barBox,
  monthBands,
  objectiveSpan,
  PX_PER_DAY,
  spanOf,
  timelineRange,
} from "@/lib/roadmap-timeline";

const d = (startOn: string | null, endOn: string | null) => ({
  startOn,
  endOn,
});

test("a span needs a date; one date is a marker, two are a bar", () => {
  expect(spanOf(d(null, null))).toBeNull();
  expect(spanOf(d("2026-12-10", null))).toMatchObject({
    from: "2026-12-10",
    to: "2026-12-10",
    marker: true,
  });
  expect(spanOf(d(null, "2026-12-10"))).toMatchObject({ marker: true });
  expect(spanOf(d("2026-12-10", "2026-12-20"))).toMatchObject({
    marker: false,
    derived: false,
  });
});

test("an objective without dates borrows the span of its key results", () => {
  const kids = [
    d("2026-12-20", "2027-01-05"),
    d(null, null),
    d("2026-12-01", null),
  ];
  expect(objectiveSpan({ ...d(null, null), keyResults: kids })).toEqual({
    from: "2026-12-01",
    to: "2027-01-05",
    marker: false,
    derived: true,
  });
  expect(
    objectiveSpan({ ...d(null, null), keyResults: [d(null, null)] }),
  ).toBeNull();
  // its own dates win
  expect(
    objectiveSpan({ ...d("2026-12-02", "2026-12-03"), keyResults: kids }),
  ).toMatchObject({ from: "2026-12-02", derived: false });
});

test("the range holds every span and today, with a week of air and at least four weeks", () => {
  const r = timelineRange(
    [{ from: "2026-12-10", to: "2027-01-20", marker: false, derived: false }],
    "2026-12-03",
  );
  expect(r.from).toBe("2026-11-26"); // today minus a week
  expect(r.to).toBe("2027-01-27");
  expect(r.days).toBe(63);
  expect(timelineRange([], "2026-12-03").days).toBe(28);
});

test("a bar's place is counted in days from the range start, and is never narrower than a day", () => {
  const span = {
    from: "2026-12-10",
    to: "2026-12-12",
    marker: false,
    derived: false,
  };
  expect(barBox(span, "2026-12-03")).toEqual({ left: 7, days: 3 });
  expect(barBox({ ...span, to: "2026-12-10" }, "2026-12-03").days).toBe(1);
  expect(PX_PER_DAY).toBe(10);
});

test("months are banded across a year boundary and clipped to the range", () => {
  const bands = monthBands("2026-12-20", "2027-02-03");
  expect(bands.map((b) => [b.label, b.left, b.days])).toEqual([
    ["Dec 2026", 0, 12],
    ["Jan 2027", 12, 31],
    ["Feb 2027", 43, 3],
  ]);
});
