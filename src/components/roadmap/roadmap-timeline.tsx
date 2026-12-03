"use client";

import { Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { useRoadmap } from "@/components/roadmap/roadmap-context";
import { StatusBadge } from "@/components/roadmap/status-badge";
import { StatusIcon } from "@/components/roadmap/status-icon";
import { addDays, daysBetween } from "@/lib/calendar";
import { placeAt } from "@/lib/cards";
import { measureSpots, slide, startDrag } from "@/lib/drag-sort";
import {
  datesText,
  dayLabel,
  keyResultShare,
  progress,
  statusOf,
} from "@/lib/roadmap";
import {
  barBox,
  chartPx,
  monthBands,
  mondays,
  objectiveSpan,
  placeLabel,
  spanOf,
  timelineRange,
  type Span,
} from "@/lib/roadmap-timeline";
import { cn } from "@/lib/utils";
import { moveKeyResult, moveObjective } from "@/server/roadmap/actions";
import type { KeyResultRow, ObjectiveRow } from "@/server/roadmap/queries";

const LABEL_PX = 300; // the pinned name column
const LABEL_PX_PHONE = 136; // narrower under 600px, so the chart keeps room
const CHAR_PX = 7.4; // a character of the 12px mono face, for deciding where a bar's name goes

type Row = {
  key: string;
  title: string;
  status: string;
  share: number;
  span: Span | null;
  child: boolean;
  parent: string; // the objective this row is or belongs to
  owner: string | null;
  objective?: ObjectiveRow;
  keyResult?: KeyResultRow;
};

// The Timeline view: a Gantt of the same dates, fit to the panel; click a bar or a name to edit.
// shortcut: bars cannot be dragged to new dates; dates change in the Edit dialog.
export function RoadmapTimeline({
  projectId,
  objectives: saved,
  today,
}: {
  projectId: string;
  objectives: ObjectiveRow[];
  today: string;
}) {
  const r = useRoadmap();
  // The order while a row is being dragged (and until the server's list comes back): objectives, and key results per objective.
  const savedKey = saved
    .map((o) => `${o.id}:${o.keyResults.map((k) => k.id).join(".")}`)
    .join("|");
  const [seen, setSeen] = useState(savedKey);
  const [order, setOrder] = useState<{
    objs?: string[];
    krs?: Record<string, string[]>;
  }>({});
  if (seen !== savedKey) {
    setSeen(savedKey);
    setOrder({});
  }
  const objectives = (order.objs ?? saved.map((o) => o.id)).flatMap((id) => {
    const o = saved.find((x) => x.id === id);
    const krs = order.krs?.[id];
    return o
      ? [
          krs
            ? {
                ...o,
                keyResults: krs.flatMap((k) => {
                  const kr = o.keyResults.find((x) => x.id === k);
                  return kr ? [kr] : [];
                }),
              }
            : o,
        ]
      : [];
  });
  const [drag, setDrag] = useState<{ id: string; group: boolean } | null>(null);
  const dragging = useRef(false);
  const touching = useRef(false);
  const chart = useRef<HTMLDivElement>(null);
  const spots = useRef(new Map<string, { left: number; top: number }>());
  const off = useRef<(() => void) | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [avail, setAvail] = useState(0); // the room the chart column has in the panel
  const [labelPx, setLabelPx] = useState(LABEL_PX);
  const [guide, setGuide] = useState<{ x: number; day: string } | null>(null);
  const [hover, setHover] = useState<{ row: Row; x: number; y: number } | null>(
    null,
  );

  const rows: Row[] = objectives.flatMap((o) => [
    {
      key: o.id,
      title: o.title,
      status: o.status,
      share: progress(o.keyResults).share,
      span: objectiveSpan(o),
      child: false,
      parent: o.id,
      owner: o.ownerName,
      objective: o,
    },
    ...o.keyResults.map((k) => ({
      key: k.id,
      title: k.title,
      status: k.status,
      share: keyResultShare(k),
      span: spanOf(k),
      child: true,
      parent: o.id,
      owner: k.ownerName,
      keyResult: k,
    })),
  ]);
  useEffect(() => () => off.current?.(), []);

  // Slide the rows that changed place (only after a reorder made by a drag).
  const rowsKey = rows.map((x) => x.key).join();
  useLayoutEffect(() => {
    spots.current = dragging.current
      ? slide(chart.current, "row", spots.current)
      : measureSpots(chart.current, "row");
  }, [rowsKey]);

  const scheduled = rows.filter((x) => x.span);
  const unscheduled = rows.filter((x) => !x.span);

  const range = timelineRange(
    scheduled.flatMap((x) => (x.span ? [x.span] : [])),
    today,
  );
  const width = chartPx(range.days, r.zoom, avail);
  const px = width / range.days; // pixels a day gets right now
  const pct = (days: number) => `${(days / range.days) * 100}%`;
  const todayLeft = (daysBetween(range.from, today) + 0.5) * px;

  // Measure the room the chart column has (the scroller minus the pinned names), and keep it up to date.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    // The room inside the borders: not clientWidth (a scrollbar appearing would change it) and not the border box (that is 2px too wide).
    const measure = () => {
      const room = el.offsetWidth - el.clientLeft * 2;
      const names = room < 600 ? LABEL_PX_PHONE : LABEL_PX;
      setLabelPx(names);
      setAvail(Math.max(0, room - names));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Open and zoom with today in view; the Today button does the same on demand.
  useEffect(() => {
    const el = scroller.current;
    if (!el || width === 0) return;
    el.scrollTo({
      left: Math.max(0, todayLeft - 160),
      behavior: r.todayTick > 0 ? "smooth" : "auto",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the zoom, the chart width or the Today button changes, not on every scroll
  }, [r.zoom, width > 0, r.todayTick]);

  if (rows.length === 0) return <EmptyState title="No dates yet" />;

  // Drag a row by its name: an objective moves (with its key results) among the objectives, a key result within its objective.
  function begin(e: React.PointerEvent<HTMLElement>, x: Row) {
    const root = chart.current;
    if (e.button !== 0 || !root) return;
    const sibs = rows.filter(
      (y) => y.child === x.child && (!x.child || y.parent === x.parent),
    );
    if (sibs.length < 2) return;
    const first = sibs.map((y) => y.key);
    const before = order;
    touching.current = e.pointerType === "touch";
    const row = (k: string) =>
      root.querySelector<HTMLElement>(`[data-row="${k}"]`);
    off.current = startDrag(e, {
      el: e.currentTarget,
      origin: first.indexOf(x.key),
      slots: first.map((k) => {
        const b = row(k)!.getBoundingClientRect();
        return {
          left: -1e6,
          width: 2e6,
          top: b.top + window.scrollY,
          height: b.height,
        };
      }),
      spot: () => row(x.key)?.firstElementChild?.getBoundingClientRect(),
      dress: (c) => {
        c.style.border = "1px solid var(--border)";
        c.style.borderRadius = "8px";
      },
      onLift: () => {
        spots.current = measureSpots(root, "row");
        dragging.current = true;
        setDrag({ id: x.key, group: !x.child });
      },
      onOver: (index) => {
        const ids = placeAt(first, x.key, index);
        setOrder((cur) =>
          x.child
            ? { ...cur, krs: { ...cur.krs, [x.parent]: ids } }
            : { ...cur, objs: ids },
        );
      },
      onDrop: (index) =>
        r.run(async () => {
          const res = x.child
            ? await moveKeyResult(projectId, x.key, index)
            : await moveObjective(projectId, x.key, index);
          if (res.error) setOrder(before);
          return res;
        }),
      onCancel: () => setOrder(before),
      onEnd: () => {
        dragging.current = false;
        touching.current = false;
        setDrag(null);
      },
    });
  }

  const label = (x: Row) =>
    x.span
      ? `${x.title}. ${statusOf(x.status).name}, ${datesText(x.span.from, x.span.marker ? null : x.span.to, today) ?? ""}, ${Math.round(x.share * 100)}% done`
      : x.title;
  const edit = (x: Row) =>
    x.objective ? r.editObjective(x.objective) : r.editKeyResult(x.keyResult!);

  const months = monthBands(range.from, range.to);
  const weekDays = mondays(range.from, range.to);
  const showWeekNumbers = px * 7 >= 46;

  return (
    <div className="relative">
      <div
        ref={scroller}
        className="overflow-x-auto rounded-xl border bg-card"
        onScroll={() => setHover(null)}
      >
        <div
          ref={chart}
          className="relative"
          style={{ width: labelPx + width, minWidth: "100%" }}
          onPointerMove={(e) => {
            const x =
              e.clientX -
              e.currentTarget.getBoundingClientRect().left -
              labelPx;
            setGuide(
              e.pointerType === "mouse" && x >= 0 && x < width
                ? { x, day: addDays(range.from, Math.floor(x / px)) }
                : null,
            );
          }}
          onPointerLeave={() => setGuide(null)}
        >
          {/* Faint weekly lines and the today line, one layer behind every row, over the chart column only. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 z-[1]"
            style={{ left: labelPx }}
          >
            {weekDays.map((d) => (
              <span
                key={d}
                className="absolute inset-y-0 w-px bg-border/60"
                style={{ left: pct(d) }}
              />
            ))}
            <span
              className="absolute inset-y-0 w-0.5 bg-[oklch(0.55_0.2_27)]"
              style={{ left: todayLeft, top: 52 }}
            />
            <span
              className="absolute top-[33px] -translate-x-1/2 rounded-full bg-[oklch(0.55_0.2_27)] px-2 py-0.5 text-[0.65rem] font-semibold whitespace-nowrap text-white"
              style={{ left: todayLeft }}
            >
              Today · {dayLabel(today, today)}
            </span>
            {guide && (
              <>
                <span
                  className="absolute inset-y-0 w-px bg-foreground/25"
                  style={{ left: guide.x, top: 52 }}
                />
                <span
                  className="absolute top-[4px] -translate-x-1/2 rounded bg-foreground px-1.5 py-0.5 text-[0.65rem] whitespace-nowrap text-background"
                  style={{ left: guide.x }}
                >
                  {dayLabel(guide.day, today)}
                </span>
              </>
            )}
          </div>

          <div className="flex h-[52px] border-b">
            <div
              className="sticky left-0 z-10 flex shrink-0 items-center border-r bg-card px-3.5 text-xs text-muted-foreground"
              style={{ width: labelPx }}
            >
              {objectives.length} objective{objectives.length === 1 ? "" : "s"}{" "}
              · {objectives.reduce((n, o) => n + o.keyResults.length, 0)} key
              results
            </div>
            <div className="relative shrink-0" style={{ width }}>
              {months.map((m, i) => (
                <span
                  key={m.left}
                  className="absolute inset-y-0 overflow-hidden border-l px-2 py-1.5 text-xs font-semibold whitespace-nowrap"
                  style={{ left: pct(m.left), width: pct(m.days) }}
                >
                  {(i === 0 && m.days * px > 80) || m.label.startsWith("Jan")
                    ? m.label
                    : m.label.slice(0, 3)}
                </span>
              ))}
              {showWeekNumbers &&
                weekDays.map((d) => (
                  <span
                    key={d}
                    className="absolute bottom-1 -translate-x-1/2 text-[0.65rem] text-muted-foreground"
                    style={{ left: pct(d) }}
                  >
                    {new Date(
                      Date.parse(`${range.from}T00:00:00Z`) + d * 864e5,
                    ).getUTCDate()}
                  </span>
                ))}
            </div>
          </div>

          <ul>
            {scheduled.map((x) => {
              const box = x.span ? barBox(x.span, range.from) : null;
              const look = statusOf(x.status);
              const barPx = box ? box.days * px : 0;
              const leftPx = box ? box.left * px : 0;
              const markerPx = 14;
              const place = x.span?.marker
                ? "right"
                : placeLabel(leftPx, barPx, x.title.length * CHAR_PX, width);
              return (
                <li
                  key={x.key}
                  data-row={x.key}
                  className={cn(
                    drag &&
                      (x.key === drag.id ||
                        (drag.group && x.parent === drag.id)) &&
                      "opacity-40",
                    "group/r flex h-[46px] border-b border-border/50 transition-colors last:border-b-0 hover:bg-foreground/[0.05]",
                    !x.child && "bg-foreground/[0.035]",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => edit(x)}
                    onPointerDown={(e) => begin(e, x)}
                    onContextMenu={(e) =>
                      touching.current && e.preventDefault()
                    }
                    title={x.title}
                    className={cn(
                      "[-webkit-touch-callout:none] sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r select-none px-3.5 text-left text-[0.8rem] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                      x.child
                        ? "bg-card pl-9 group-hover/r:bg-[color-mix(in_oklch,var(--card),var(--foreground)_6%)]"
                        : "bg-[color-mix(in_oklch,var(--card),var(--foreground)_3.5%)] font-semibold group-hover/r:bg-[color-mix(in_oklch,var(--card),var(--foreground)_8%)]",
                    )}
                    style={{ width: labelPx }}
                  >
                    <StatusIcon status={x.status} />
                    <span className="truncate">{x.title}</span>
                  </button>
                  <div className="relative z-[2] shrink-0" style={{ width }}>
                    {x.span && box && (
                      <>
                        <button
                          type="button"
                          aria-label={label(x)}
                          onClick={() => edit(x)}
                          onPointerEnter={(e) => {
                            const b = e.currentTarget.getBoundingClientRect();
                            setHover({ row: x, x: b.right, y: b.top });
                          }}
                          onPointerLeave={() => setHover(null)}
                          onFocus={(e) => {
                            const b = e.currentTarget.getBoundingClientRect();
                            setHover({ row: x, x: b.right, y: b.top });
                          }}
                          onBlur={() => setHover(null)}
                          className={cn(
                            "absolute flex cursor-pointer items-center overflow-hidden text-xs font-semibold outline-none transition-[filter,box-shadow] duration-150 hover:shadow-[0_0_0_1.5px_var(--foreground)] hover:brightness-95 focus-visible:ring-3 focus-visible:ring-ring/60",
                            x.span.marker
                              ? "top-[15px] size-4 -translate-x-1/2 rotate-45 rounded-[3px]"
                              : x.child
                                ? "top-[13px] h-5 rounded-md"
                                : "top-2 h-[30px] rounded-lg",
                            x.span.derived
                              ? "border-[1.5px] border-dashed border-foreground/45 bg-card/70"
                              : look.soft,
                            x.status === "done" && !x.span.derived
                              ? "text-white"
                              : "text-foreground",
                          )}
                          style={{
                            left: x.span.marker
                              ? (box.left + 0.5) * px
                              : leftPx,
                            ...(x.span.marker ? {} : { width: barPx }),
                          }}
                        >
                          {!x.span.derived && !x.span.marker && (
                            <span
                              aria-hidden
                              className={cn(
                                "absolute inset-y-0 left-0 opacity-55",
                                look.deep,
                              )}
                              style={{ width: `${x.share * 100}%` }}
                            />
                          )}
                          {!x.span.marker && place === "inside" && (
                            <span className="relative truncate px-2.5">
                              {x.title}
                            </span>
                          )}
                        </button>
                        {(place === "right" || place === "left") && (
                          <span
                            aria-hidden
                            className="absolute top-1/2 -translate-y-1/2 text-xs whitespace-nowrap text-muted-foreground"
                            style={
                              place === "right"
                                ? {
                                    left:
                                      leftPx +
                                      (x.span.marker ? markerPx : barPx) +
                                      8,
                                  }
                                : {
                                    right: width - leftPx + 8,
                                  }
                            }
                          >
                            {x.title}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {unscheduled.length > 0 && (
            <>
              <div
                className="sticky left-0 z-10 flex h-8 items-center border-y bg-muted px-3.5 text-xs font-semibold text-muted-foreground"
                style={{ width: "min(100%, " + (labelPx + width) + "px)" }}
              >
                Not scheduled · {unscheduled.length}
              </div>
              <ul>
                {unscheduled.map((x) => (
                  <li
                    key={x.key}
                    data-row={x.key}
                    className={cn(
                      "flex h-[46px] border-b border-border/50 last:border-b-0",
                      drag &&
                        (x.key === drag.id ||
                          (drag.group && x.parent === drag.id)) &&
                        "opacity-40",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => edit(x)}
                      onPointerDown={(e) => begin(e, x)}
                      onContextMenu={(e) =>
                        touching.current && e.preventDefault()
                      }
                      title={x.title}
                      className={cn(
                        "[-webkit-touch-callout:none] sticky left-0 z-10 flex shrink-0 items-center gap-2 border-r select-none bg-card px-3.5 text-left text-[0.8rem] outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                        x.child ? "pl-9" : "font-semibold",
                      )}
                      style={{ width: labelPx }}
                    >
                      <StatusIcon status={x.status} />
                      <span className="truncate">{x.title}</span>
                    </button>
                    <div className="relative shrink-0" style={{ width }}>
                      <button
                        type="button"
                        onClick={() => edit(x)}
                        className="absolute top-[13px] left-4 inline-flex h-5 items-center gap-1 rounded-md border-[1.5px] border-dashed border-foreground/40 bg-card/70 px-2.5 text-xs font-semibold text-primary outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                      >
                        <Plus aria-hidden className="size-3" />
                        Add dates
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      {hover?.row.span && (
        <div
          role="presentation"
          className="pointer-events-none fixed z-30 w-64 rounded-xl border bg-card p-3 text-xs shadow-lg"
          style={{
            top: Math.max(8, hover.y - 8),
            left:
              hover.x + 14 + 256 > window.innerWidth
                ? Math.max(8, hover.x - 280 - 14)
                : hover.x + 14,
          }}
        >
          <p className="mb-1.5 text-[0.8rem] leading-snug font-semibold break-words">
            {hover.row.title}
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
            <dt className="text-muted-foreground">Status</dt>
            <dd className="flex justify-end">
              <StatusBadge status={hover.row.status} />
            </dd>
            <dt className="text-muted-foreground">Dates</dt>
            <dd className="text-right">
              {datesText(
                hover.row.span.from,
                hover.row.span.marker ? null : hover.row.span.to,
                today,
              )}
            </dd>
            <dt className="text-muted-foreground">Progress</dt>
            <dd className="text-right">
              {Math.round(hover.row.share * 100)}%
              {hover.row.keyResult?.links.length
                ? ` · ${hover.row.keyResult.links.length} linked`
                : ""}
            </dd>
            {hover.row.owner && (
              <>
                <dt className="text-muted-foreground">Owner</dt>
                <dd className="text-right">{hover.row.owner}</dd>
              </>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
