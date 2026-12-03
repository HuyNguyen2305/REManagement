import { expect, test } from "vitest";
import {
  barBox,
  monthBands,
  objectiveSpan,
  chartPx,
  isZoom,
  mondays,
  placeLabel,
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

test("months are banded across a year boundary and clipped to the range", () => {
  const bands = monthBands("2026-12-20", "2027-02-03");
  expect(bands.map((b) => [b.label, b.left, b.days])).toEqual([
    ["Dec 2026", 0, 12],
    ["Jan 2027", 12, 31],
    ["Feb 2027", 43, 3],
  ]);
});

test("the chart fills the panel when the range is short, and grows past it when zoomed in", () => {
  expect(chartPx(100, "month", 900)).toBe(900);
  expect(chartPx(100, "week", 900)).toBe(2200);
  expect(chartPx(100, "quarter", 900)).toBe(900);
  expect(isZoom("month")).toBe(true);
  expect(isZoom("year")).toBe(false);
});

test("a bar's name goes inside when it fits, else on the side with room", () => {
  expect(placeLabel(100, 200, 120, 900)).toBe("inside");
  expect(placeLabel(100, 40, 120, 900)).toBe("right");
  expect(placeLabel(700, 40, 200, 900)).toBe("left");
  expect(placeLabel(10, 40, 900, 900)).toBe("inside");
});

test("the Mondays of a range, counted in days from its start", () => {
  // 2026-11-30 is a Monday
  expect(mondays("2026-11-30", "2026-12-21")).toEqual([0, 7, 14, 21]);
  expect(mondays("2026-12-03", "2026-12-15")).toEqual([4, 11]);
});
