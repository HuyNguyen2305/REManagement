import { CardEmpty } from "@/components/card-empty";
import { StatusPie } from "@/components/roadmap/status-pie";
import { PREVIEW_CARD } from "@/components/preview-card";
import { statusOf } from "@/lib/roadmap";
import {
  barBox,
  monthBands,
  objectiveSpan,
  spanOf,
  timelineRange,
} from "@/lib/roadmap-timeline";
import { daysBetween } from "@/lib/calendar";
import { cn } from "@/lib/utils";
import type { ObjectiveRow } from "@/server/roadmap/queries";

const ROWS = 5;
// Two cards wide on a screen with room (the project page gives this card two columns); square-ish stacked on a phone.
export const ROADMAP_CARD =
  "sm:aspect-[2.075/1] max-sm:aspect-auto max-sm:min-h-[22rem]";

// The Roadmap card on the project home: a small read-only timeline of the first rows (objectives, then their key
// results) on the left, the status pie on the right. Positions are percentages of the shown range, so it needs no scroll.
export function RoadmapPreview({
  objectives,
  today,
}: {
  objectives: ObjectiveRow[];
  today: string;
}) {
  if (objectives.length === 0)
    return (
      <CardEmpty
        kind="roadmap"
        title="No objectives yet"
        hint="Set goals and track them here"
        className={ROADMAP_CARD}
      />
    );

  const rows = objectives
    .flatMap((o) => [
      {
        key: o.id,
        title: o.title,
        status: o.status,
        span: objectiveSpan(o),
        child: false,
      },
      ...o.keyResults.map((k) => ({
        key: k.id,
        title: k.title,
        status: k.status,
        span: spanOf(k),
        child: true,
      })),
    ])
    .filter((r) => r.span)
    .slice(0, ROWS);
  const range = timelineRange(
    rows.flatMap((r) => (r.span ? [r.span] : [])),
    today,
  );
  const pct = (days: number) => `${(days / range.days) * 100}%`;

  return (
    <div
      className={cn(
        PREVIEW_CARD,
        ROADMAP_CARD,
        "grid gap-3 p-3 sm:grid-cols-[2fr_1fr]",
      )}
    >
      {rows.length === 0 ? (
        <p className="flex items-center justify-center text-center text-sm text-muted-foreground">
          Add dates to see the timeline
        </p>
      ) : (
        <div className="relative flex min-w-0 flex-col overflow-hidden">
          <div className="relative ml-24 h-5 shrink-0 text-[10px] text-muted-foreground">
            {monthBands(range.from, range.to).map((m) => (
              <span
                key={m.left}
                className="absolute flex h-full items-center overflow-hidden border-l pl-1 whitespace-nowrap"
                style={{ left: pct(m.left), width: pct(m.days) }}
              >
                {m.label}
              </span>
            ))}
          </div>
          {rows.map((r) => {
            const box = r.span ? barBox(r.span, range.from) : null;
            return (
              <div key={r.key} className="flex h-7 shrink-0 items-center">
                <span
                  className={cn(
                    "w-24 shrink-0 truncate pr-2 text-xs",
                    r.child ? "pl-3 text-muted-foreground" : "font-medium",
                  )}
                >
                  {r.title}
                </span>
                <div className="relative h-full flex-1">
                  {r.span && box && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute rounded-sm",
                        statusOf(r.status).dot,
                        r.span.marker
                          ? "top-2 size-3 rotate-45"
                          : r.child
                            ? "top-2.5 h-2"
                            : "top-1.5 h-4",
                        r.span.derived &&
                          "border border-dashed border-foreground/50 bg-transparent",
                        r.status === "done" && "opacity-60",
                      )}
                      style={{
                        left: pct(box.left),
                        ...(r.span.marker ? {} : { width: pct(box.days) }),
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
          {/* The today line, over the chart column only (the label column is 6rem). */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 left-24"
          >
            <div
              className="absolute inset-y-0 w-px bg-red-500"
              style={{ left: pct(daysBetween(range.from, today) + 0.5) }}
            />
          </div>
        </div>
      )}
      <StatusPie
        objectives={objectives}
        className="max-sm:flex-row max-sm:items-start"
      />
    </div>
  );
}
