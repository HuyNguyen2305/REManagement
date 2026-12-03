// Roadmap rules shared by the server and the pages.

// The five statuses every objective and key result uses. Whole class names, so Tailwind sees them.
export const STATUSES = [
  {
    id: "not_started",
    name: "Not started",
    dot: "bg-slate-400",
    chip: "bg-muted text-muted-foreground",
  },
  {
    id: "on_track",
    name: "On track",
    dot: "bg-green-500",
    chip: "bg-green-100 text-green-800",
  },
  {
    id: "at_risk",
    name: "At risk",
    dot: "bg-amber-500",
    chip: "bg-amber-100 text-amber-900",
  },
  {
    id: "blocked",
    name: "Blocked",
    dot: "bg-red-500",
    chip: "bg-red-100 text-red-800",
  },
  {
    id: "done",
    name: "Done",
    dot: "bg-blue-500",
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

// "2 of 5 done" and the share for the bar. Until links come in step 3, an objective's progress is its done key results.
export function progress(keyResults: { status: string }[]) {
  const total = keyResults.length;
  const done = keyResults.filter((k) => k.status === "done").length;
  return { done, total, share: total ? done / total : 0 };
}
