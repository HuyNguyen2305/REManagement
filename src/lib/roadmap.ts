// Roadmap rules shared by the server and the pages.

// The five statuses every objective and key result uses. Whole class names, so Tailwind sees them.
export const STATUSES = [
  {
    id: "not_started",
    tint: "bg-[color-mix(in_oklch,var(--d-not)_14%,transparent)]",
    soft: "bg-[var(--s-not)]",
    deep: "bg-[var(--d-not)]",
    ink: "text-[var(--d-not)]",
    name: "Not started",
    chip: "bg-muted text-muted-foreground",
  },
  {
    id: "on_track",
    tint: "bg-[color-mix(in_oklch,var(--d-on)_14%,transparent)]",
    soft: "bg-[var(--s-on)]",
    deep: "bg-[var(--d-on)]",
    ink: "text-[var(--d-on)]",
    name: "On track",
    chip: "bg-green-100 text-green-800",
  },
  {
    id: "at_risk",
    tint: "bg-[color-mix(in_oklch,var(--d-risk)_14%,transparent)]",
    soft: "bg-[var(--s-risk)]",
    deep: "bg-[var(--d-risk)]",
    ink: "text-[var(--d-risk)]",
    name: "At risk",
    chip: "bg-amber-100 text-amber-900",
  },
  {
    id: "blocked",
    tint: "bg-[color-mix(in_oklch,var(--d-block)_14%,transparent)]",
    soft: "bg-[var(--s-block)]",
    deep: "bg-[var(--d-block)]",
    ink: "text-[var(--d-block)]",
    name: "Blocked",
    chip: "bg-red-100 text-red-800",
  },
  {
    id: "done",
    tint: "bg-[color-mix(in_oklch,var(--d-done)_14%,transparent)]",
    soft: "bg-[var(--s-done)]",
    deep: "bg-[var(--d-done)]",
    ink: "text-[var(--d-done)]",
    name: "Done",
    chip: "bg-blue-100 text-blue-800",
  },
] as const;

export type Status = (typeof STATUSES)[number]["id"];

export const isStatus = (v: unknown): v is Status =>
  STATUSES.some((s) => s.id === v);

export const statusOf = (id: string) =>
  STATUSES.find((s) => s.id === id) ?? STATUSES[0];

export const EFFORTS = ["S", "M", "L"] as const;
export const isEffort = (v: unknown): v is (typeof EFFORTS)[number] =>
  EFFORTS.some((e) => e === v);

// What a key result's links say: kind, and whether the item is done (to-do completed, card in Done, event over).
export const LINK_KINDS = ["todo", "card", "event"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const isLinkKind = (v: unknown): v is LinkKind =>
  LINK_KINDS.some((k) => k === v);
export const LINK_LABEL: Record<LinkKind, string> = {
  todo: "To-do",
  card: "Card",
  event: "Event",
};

// An event is done once its last day is before today (both plain days, so a string compare is a date compare).
export const isEventDone = (endOn: string, today: string) => endOn < today;

type Linked = { status: string; links?: { done: boolean }[] };

// A key result's progress from 0 to 1: how many of its links are done; with no links, 1 when its status is Done, else 0.
export function keyResultShare(k: Linked) {
  const links = k.links ?? [];
  if (links.length) return links.filter((l) => l.done).length / links.length;
  return k.status === "done" ? 1 : 0;
}

// An objective's progress is the average of its key results'. "done of total" still counts key results by status.
export function progress(keyResults: Linked[]) {
  const total = keyResults.length;
  const done = keyResults.filter((k) => k.status === "done").length;
  const share = total
    ? keyResults.reduce((n, k) => n + keyResultShare(k), 0) / total
    : 0;
  return { done, total, share, percent: Math.round(share * 100) };
}

// How far along the whole roadmap is: the average of the objectives' progress, 0 to 1 (objectives without key results count as 0).
export function overallShare(objectives: { keyResults: Linked[] }[]) {
  if (objectives.length === 0) return 0;
  return (
    objectives.reduce((n, o) => n + progress(o.keyResults).share, 0) /
    objectives.length
  );
}

// Roadmap dates stay in these years: a typo like "0202" would stretch the Timeline over 1,800 years.
export const YEAR_MIN = 2000;
export const YEAR_MAX = 2100;
export const yearOk = (day: string) =>
  Number(day.slice(0, 4)) >= YEAR_MIN && Number(day.slice(0, 4)) <= YEAR_MAX;

// `ids` with `id` moved one place up or down (it stays put at the first or last place).
export function shift(ids: string[], id: string, direction: "up" | "down") {
  const at = ids.indexOf(id);
  const to = Math.max(
    0,
    Math.min(ids.length - 1, at + (direction === "up" ? -1 : 1)),
  );
  const rest = ids.filter((x) => x !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
}

// How many objectives sit in each status and their share. Percentages are whole numbers that add up to 100
// (largest remainder), so a legend never reads 99% or 101%. All five statuses are listed, in order.
export function statusShares(objectives: { status: string }[]) {
  const total = objectives.length;
  const rows: {
    id: Status;
    name: string;
    ink: string;
    count: number;
    percent: number;
  }[] = STATUSES.map((s) => ({
    id: s.id,
    name: s.name,
    ink: s.ink,
    count: objectives.filter((o) => o.status === s.id).length,
    percent: 0,
  }));
  if (total === 0) return rows;
  const exact = rows.map((r) => (r.count / total) * 100);
  rows.forEach((r, i) => (r.percent = Math.floor(exact[i])));
  let left = 100 - rows.reduce((n, r) => n + r.percent, 0);
  [...rows.keys()]
    .sort(
      (a, b) =>
        exact[b] - Math.floor(exact[b]) - (exact[a] - Math.floor(exact[a])),
    )
    .forEach((i) => {
      if (left > 0 && rows[i].count > 0) {
        rows[i].percent += 1;
        left -= 1;
      }
    });
  return rows;
}

const shortDay = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
const shortDayYear = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

// A plain day ("2026-12-18") as "18 Dec"; the year is added when it is not this year's.
export function dayLabel(day: string, today: string) {
  const d = new Date(`${day}T00:00:00Z`);
  return day.slice(0, 4) === today.slice(0, 4)
    ? shortDay.format(d)
    : shortDayYear.format(d);
}

// Start and end of an objective or key result as short text: "18 Dec – 20 Jan", "Due 8 Jan", "From 5 Jan", or null.
export function datesText(a: string | null, b: string | null, today: string) {
  if (a && b) return `${dayLabel(a, today)} – ${dayLabel(b, today)}`;
  if (b) return `Due ${dayLabel(b, today)}`;
  if (a) return `From ${dayLabel(a, today)}`;
  return null;
}
