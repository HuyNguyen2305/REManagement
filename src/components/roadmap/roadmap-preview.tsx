import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { StatusIcon } from "@/components/roadmap/status-icon";
import { StatusPie } from "@/components/roadmap/status-pie";
import { daysBetween } from "@/lib/calendar";
import { keyResultShare, progress, statusOf } from "@/lib/roadmap";
import {
  barBox,
  mondays,
  monthBands,
  objectiveSpan,
  spanOf,
  timelineRange,
} from "@/lib/roadmap-timeline";
import { cn } from "@/lib/utils";
import type { ObjectiveRow } from "@/server/roadmap/queries";

const ROWS = 6;
// Two cards wide on a screen with room (the project page gives this card two columns); square-ish stacked on a phone.
const ROADMAP_CARD =
  "sm:aspect-[2.075/1] max-sm:aspect-auto max-sm:min-h-[22rem]";

// The Roadmap card on the project home: a small read-only timeline of the first rows (objectives, then their key
// results) on the left, the status donut on the right. Positions are percentages of the shown range, so it needs no scroll.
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

  const all = objectives
    .flatMap((o) => [
      {
        key: o.id,
        title: o.title,
        status: o.status,
        share: progress(o.keyResults).share,
        span: objectiveSpan(o),
        child: false,
      },
      ...o.keyResults.map((k) => ({
        key: k.id,
        title: k.title,
        status: k.status,
        share: keyResultShare(k),
        span: spanOf(k),
        child: true,
      })),
    ])
    .filter((r) => r.span);
  const rows = all.slice(0, ROWS);
  const range = timelineRange(
    rows.flatMap((r) => (r.span ? [r.span] : [])),
    today,
  );
  const pct = (days: number) => `${(days / range.days) * 100}%`;
  const keyResults = objectives.reduce((n, o) => n + o.keyResults.length, 0);

  return (
    <div
      className={cn(
        PREVIEW_CARD,
        ROADMAP_CARD,
        "grid gap-4 p-4 sm:grid-cols-[2fr_1fr] sm:items-center",
      )}
    >
      {rows.length === 0 ? (
        <p className="flex items-center justify-center text-center text-sm text-muted-foreground">
          Add dates to see the timeline
        </p>
      ) : (
        <div className="relative flex min-w-0 flex-col overflow-hidden">
          <div className="relative ml-32 h-5 shrink-0 text-[10px] text-muted-foreground">
            {monthBands(range.from, range.to).map((m) => (
              <span
                key={m.left}
                className="absolute flex h-full items-center overflow-hidden pl-1 whitespace-nowrap"
                style={{ left: pct(m.left), width: pct(m.days) }}
              >
                {m.days >= 8 && m.label.slice(0, 3)}
              </span>
            ))}
          </div>
          {rows.map((r) => {
            const box = r.span ? barBox(r.span, range.from) : null;
            const look = statusOf(r.status);
            return (
              <div
                key={r.key}
                className="flex h-9 shrink-0 items-center border-b border-border/40"
              >
                <span
                  className={cn(
                    "flex w-32 shrink-0 items-center gap-1.5 pr-2 text-xs",
                    r.child && "pl-3 text-muted-foreground",
                    !r.child && "font-medium",
                  )}
                >
                  <StatusIcon status={r.status} className="size-3.5" />
                  <span className="truncate">{r.title}</span>
                </span>
                <div className="relative h-full flex-1">
                  {r.span && box && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute overflow-hidden",
                        r.span.marker
                          ? "top-3 size-3 rotate-45 rounded-[2px]"
                          : r.child
                            ? "top-[13px] h-2.5 rounded"
                            : "top-2 h-5 rounded-md",
                        r.span.derived
                          ? "border border-dashed border-foreground/50"
                          : look.soft,
                      )}
                      style={{
                        left: pct(box.left),
                        ...(r.span.marker ? {} : { width: pct(box.days) }),
                      }}
                    >
                      {!r.span.derived && !r.span.marker && (
                        <span
                          className={cn(
                            "absolute inset-y-0 left-0 opacity-55",
                            look.deep,
                          )}
                          style={{ width: `${r.share * 100}%` }}
                        />
                      )}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
          {all.length > rows.length && (
            <p className="mt-auto pt-1 text-xs text-muted-foreground">
              +{all.length - rows.length} more
            </p>
          )}
          {/* The today line, over the chart column only (the label column is 8rem). */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 left-32"
          >
            {mondays(range.from, range.to).map((d) => (
              <div
                key={d}
                className="absolute top-5 bottom-0 w-px bg-border/50"
                style={{ left: pct(d) }}
              />
            ))}
            {monthBands(range.from, range.to).map((m) => (
              <div
                key={m.left}
                className="absolute top-0 bottom-0 w-px bg-border"
                style={{ left: pct(m.left) }}
              />
            ))}
            <div
              className="absolute top-4 bottom-0 w-px bg-[oklch(0.55_0.2_27)]"
              style={{ left: pct(daysBetween(range.from, today) + 0.5) }}
            />
            <div
              className="absolute top-[13px] size-[7px] -translate-x-1/2 rounded-full bg-[oklch(0.55_0.2_27)]"
              style={{ left: pct(daysBetween(range.from, today) + 0.5) }}
            />
          </div>
        </div>
      )}
      <div className="flex min-w-0 flex-col items-center justify-center gap-3 max-sm:flex-row max-sm:items-start">
        <StatusPie objectives={objectives} className="w-full" />
        <p className="text-center text-xs text-muted-foreground">
          {objectives.length} objective{objectives.length === 1 ? "" : "s"} ·{" "}
          {keyResults} key result{keyResults === 1 ? "" : "s"}
        </p>
      </div>
    </div>
  );
}
