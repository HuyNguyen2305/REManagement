import { Check } from "lucide-react";
import Link from "next/link";
import { formatDueYear } from "@/lib/format";
import { statusOf } from "@/lib/roadmap";
import {
  barBox,
  monthBands,
  objectiveSpan,
  PX_PER_DAY,
  spanOf,
  timelineRange,
  type Span,
} from "@/lib/roadmap-timeline";
import { daysBetween } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import type { ObjectiveRow } from "@/server/roadmap/queries";

const LABEL = "w-40 sm:w-56";

type Row = {
  key: string;
  title: string;
  status: string;
  span: Span | null;
  href: string;
  child: boolean;
};

// The Timeline tab: a Gantt chart of the same dates as the Objectives tab. Objectives and their key results run down the
// left (pinned while the chart scrolls sideways); bars sit on a day scale; a red line marks today. Read only.
// shortcut: one fixed scale (10 px a day); a roadmap longer than a couple of years just scrolls; add zoom if it is ever needed.
export function RoadmapTimeline({
  base,
  objectives,
  today,
}: {
  base: string;
  objectives: ObjectiveRow[];
  today: string;
}) {
  const objectivesView = base;
  const rows: Row[] = objectives.flatMap((o) => [
    {
      key: o.id,
      title: o.title,
      status: o.status,
      span: objectiveSpan(o),
      href: `${objectivesView}#o-${o.id}`,
      child: false,
    },
    ...o.keyResults.map((k) => ({
      key: k.id,
      title: k.title,
      status: k.status,
      span: spanOf(k),
      href: `${objectivesView}#k-${k.id}`,
      child: true,
    })),
  ]);
  const dated = rows.flatMap((r) => (r.span ? [r.span] : []));
  const undated = rows.filter((r) => !r.span);

  if (rows.length === 0)
    return (
      <p className="mt-6 rounded-xl border border-dashed p-6 text-center text-muted-foreground">
        Add objectives with dates and they appear here.
      </p>
    );

  const range = timelineRange(dated, today);
  const width = range.days * PX_PER_DAY;
  const months = monthBands(range.from, range.to);
  const todayAt = daysBetween(range.from, today) * PX_PER_DAY;
  const label = (r: Row) =>
    r.span
      ? `${r.title}, ${statusOf(r.status).name}, ${formatDueYear(r.span.from)}${r.span.from === r.span.to ? "" : ` to ${formatDueYear(r.span.to)}`}`
      : r.title;

  return (
    <div className="mt-6">
      <div className="overflow-x-auto rounded-xl border bg-card">
        <div
          className="relative"
          style={{ minWidth: `calc(${width}px + 14rem)` }}
        >
          {/* Week lines and the today line sit behind the rows, over the chart column only. */}
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-y-0 right-0 left-40 sm:left-56",
            )}
          >
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(to right, var(--color-border) 0 1px, transparent 1px)",
                backgroundSize: `${PX_PER_DAY * 7}px 100%`,
              }}
            />
            <div
              className="absolute inset-y-0 w-0.5 bg-red-500"
              style={{ left: todayAt + PX_PER_DAY / 2 }}
            />
          </div>
          <div className="flex border-b text-xs text-muted-foreground">
            <div
              className={cn(
                LABEL,
                "sticky left-0 z-10 shrink-0 bg-card px-3 py-2",
              )}
            >
              Today is {formatDueYear(today)}
            </div>
            <div className="relative h-8 shrink-0" style={{ width }}>
              {months.map((m) => (
                <span
                  key={m.left}
                  className="absolute top-0 flex h-full items-center overflow-hidden border-l px-1.5 whitespace-nowrap"
                  style={{
                    left: m.left * PX_PER_DAY,
                    width: m.days * PX_PER_DAY,
                  }}
                >
                  {m.label}
                </span>
              ))}
            </div>
          </div>
          <ul>
            {rows.map((r) => {
              const box = r.span ? barBox(r.span, range.from) : null;
              const look = statusOf(r.status);
              return (
                <li key={r.key} className="flex border-b last:border-b-0">
                  <div
                    className={cn(
                      LABEL,
                      "sticky left-0 z-10 shrink-0 truncate bg-card px-3 py-2 text-sm",
                      r.child ? "pl-7 text-muted-foreground" : "font-semibold",
                    )}
                    title={r.title}
                  >
                    {r.title}
                  </div>
                  <div className="relative h-10 shrink-0" style={{ width }}>
                    {r.span && box && (
                      <Link
                        href={r.href}
                        aria-label={label(r)}
                        title={label(r)}
                        className={cn(
                          "absolute flex items-center overflow-hidden text-xs text-white outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                          r.span.marker
                            ? "top-3 size-4 -translate-x-0.5 rotate-45 rounded-sm"
                            : cn(
                                "rounded px-1.5",
                                r.child ? "top-3 h-4" : "top-2 h-6 font-medium",
                              ),
                          look.dot,
                          r.span.derived &&
                            "border-2 border-dashed border-foreground/50 bg-transparent text-foreground",
                          r.status === "done" && "opacity-60",
                        )}
                        style={{
                          left:
                            box.left * PX_PER_DAY +
                            (r.span.marker ? PX_PER_DAY / 2 - 6 : 0),
                          ...(r.span.marker
                            ? {}
                            : { width: box.days * PX_PER_DAY }),
                        }}
                      >
                        {!r.span.marker && r.status === "done" && (
                          <Check aria-hidden className="mr-1 size-3 shrink-0" />
                        )}
                        {!r.span.marker && (
                          <span className="truncate">
                            {box.days * PX_PER_DAY > 90 ? r.title : ""}
                          </span>
                        )}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {undated.length > 0 && (
        <section aria-label="No dates yet" className="mt-4">
          <h2 className="text-sm font-semibold">No dates yet</h2>
          <ul className="mt-1 flex flex-col text-sm">
            {undated.map((r) => (
              <li key={r.key} className="flex items-center gap-2 py-1">
                <span
                  className={cn(
                    "min-w-0 break-words",
                    r.child && "pl-4 text-muted-foreground",
                  )}
                >
                  {r.title}
                </span>
                <Link
                  href={r.href}
                  className="shrink-0 text-primary hover:underline"
                >
                  Add dates
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
