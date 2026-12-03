// Roadmap rules shared by the server and the pages.

// The five statuses every objective and key result uses. Whole class names, so Tailwind sees them.
export const STATUSES = [
  {
    id: "not_started",
    name: "Not started",
    dot: "bg-slate-400",
    stroke: "stroke-slate-400",
    chip: "bg-muted text-muted-foreground",
  },
  {
    id: "on_track",
    name: "On track",
    dot: "bg-green-500",
    stroke: "stroke-green-500",
    chip: "bg-green-100 text-green-800",
  },
  {
    id: "at_risk",
    name: "At risk",
    dot: "bg-amber-500",
    stroke: "stroke-amber-500",
    chip: "bg-amber-100 text-amber-900",
  },
  {
    id: "blocked",
    name: "Blocked",
    dot: "bg-red-500",
    stroke: "stroke-red-500",
    chip: "bg-red-100 text-red-800",
  },
  {
    id: "done",
    name: "Done",
    dot: "bg-blue-500",
    stroke: "stroke-blue-500",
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
    dot: string;
    stroke: string;
    count: number;
    percent: number;
  }[] = STATUSES.map((s) => ({
    id: s.id,
    name: s.name,
    dot: s.dot,
    stroke: s.stroke,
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
