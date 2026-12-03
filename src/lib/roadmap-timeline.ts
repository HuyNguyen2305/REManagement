import { addDays, daysBetween } from "@/lib/calendar";

// Timeline maths on plain days ("2026-12-02"); no time zones, so nothing shifts.
const PAD_DAYS = 7;
const MIN_DAYS = 28;

type Dated = { startOn: string | null; endOn: string | null };
// A span runs from `from` to `to`, both included. marker: only one date was given, so it is a point, not a bar.
// derived: an objective with no dates of its own, drawn from its key results.
export type Span = {
  from: string;
  to: string;
  marker: boolean;
  derived: boolean;
};

export function spanOf(item: Dated): Span | null {
  const { startOn: a, endOn: b } = item;
  if (a && b) return { from: a, to: b, marker: false, derived: false };
  const one = a ?? b;
  return one ? { from: one, to: one, marker: true, derived: false } : null;
}

// An objective uses its own dates; without any, the earliest start and latest end of its key results.
export function objectiveSpan(o: Dated & { keyResults: Dated[] }): Span | null {
  const own = spanOf(o);
  if (own) return own;
  const kids = o.keyResults.flatMap((k) => spanOf(k) ?? []);
  if (kids.length === 0) return null;
  return {
    from: kids.reduce((m, s) => (s.from < m ? s.from : m), kids[0].from),
    to: kids.reduce((m, s) => (s.to > m ? s.to : m), kids[0].to),
    marker: false,
    derived: true,
  };
}

// The days the chart covers: every span and today, a week of air on each side, at least four weeks.
export function timelineRange(spans: Span[], today: string) {
  let from = today;
  let to = today;
  for (const s of spans) {
    if (s.from < from) from = s.from;
    if (s.to > to) to = s.to;
  }
  from = addDays(from, -PAD_DAYS);
  to = addDays(to, PAD_DAYS);
  const days = daysBetween(from, to) + 1;
  if (days < MIN_DAYS) to = addDays(to, MIN_DAYS - days);
  return { from, to, days: daysBetween(from, to) + 1 };
}

// Where a bar starts (days from the range start) and how many days it covers (at least one).
export const barBox = (span: Span, rangeFrom: string) => ({
  left: daysBetween(rangeFrom, span.from),
  days: Math.max(1, daysBetween(span.from, span.to) + 1),
});

const monthLabel = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "short",
  year: "numeric",
});

// The months in the range as bands: where each starts (days from the range start) and how many of its days are shown.
export function monthBands(from: string, to: string) {
  const bands: { label: string; left: number; days: number }[] = [];
  for (let d = from; d <= to;) {
    const monthEnd = new Date(
      Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)), 0),
    )
      .toISOString()
      .slice(0, 10);
    const end = monthEnd < to ? monthEnd : to;
    bands.push({
      label: monthLabel.format(new Date(`${d}T00:00:00Z`)),
      left: daysBetween(from, d),
      days: daysBetween(d, end) + 1,
    });
    d = addDays(end, 1);
  }
  return bands;
}

// How far the chart is zoomed: the least width a day gets. The chart still stretches to fill the panel when the range is short.
export const ZOOMS = [
  { id: "week", name: "Week", minPx: 22 },
  { id: "month", name: "Month", minPx: 8 },
  { id: "quarter", name: "Quarter", minPx: 3 },
] as const;
export type Zoom = (typeof ZOOMS)[number]["id"];
export const isZoom = (v: unknown): v is Zoom => ZOOMS.some((z) => z.id === v);

// The chart's width in pixels: every day at least `minPx` wide, or the whole panel when that is more.
export function chartPx(days: number, zoom: Zoom, available: number) {
  const min = ZOOMS.find((z) => z.id === zoom)!.minPx;
  return Math.max(available, days * min);
}

// Where a bar's name goes: inside it when it fits, else beside it on the side with room (right first), else inside anyway (clipped).
export function placeLabel(
  barLeft: number,
  barWidth: number,
  textWidth: number,
  chartWidth: number,
): "inside" | "right" | "left" {
  if (barWidth >= textWidth + 16) return "inside";
  if (barLeft + barWidth + 8 + textWidth <= chartWidth) return "right";
  if (barLeft - 8 - textWidth >= 0) return "left";
  return "inside";
}

// The Mondays in the range, as days from its start (for the faint weekly lines).
export function mondays(from: string, to: string) {
  const first = (8 - new Date(`${from}T00:00:00Z`).getUTCDay()) % 7; // 0 when `from` is a Monday
  const out: number[] = [];
  for (let d = first; d <= daysBetween(from, to); d += 7) out.push(d);
  return out;
}
