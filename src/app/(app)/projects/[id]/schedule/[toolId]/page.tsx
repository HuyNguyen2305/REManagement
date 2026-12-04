import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { DateTile, EventLine } from "@/components/events/event-bits";
import { ClearAddParam } from "@/components/clear-add-param";
import { EventDialog } from "@/components/events/event-dialog";
import { FilterBox } from "@/components/files/filter-box";
import { TOOLBAR_NEW } from "@/components/toolbar";
import { ToolPage } from "@/components/tool-page";
import {
  addDays,
  agendaDays,
  coversDay,
  dayOfMonth,
  eventPath,
  formatClock,
  monthName,
  monthTitle,
  weekBars,
  weekday,
  weeksFrom,
} from "@/lib/calendar";
import { todayDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { requireTool } from "@/server/access";
import { listEvents } from "@/server/events/queries";
import { listMembers } from "@/server/projects/queries";
import { isRealDay } from "@/server/todos/validate";

const ITEMS = "event-items"; // id the Filter box looks inside
const SEGMENT =
  "flex h-9 items-center px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11";

// Basecamp's Calendar: opens on the six-week grid (on a wider page); Agenda lists upcoming events by month.
export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ view?: string; from?: string; add?: string }>;
}) {
  const { id, toolId } = await params;
  const q = await searchParams;
  const { project, tool } = await requireTool(id, toolId, "schedule");
  const today = todayDay();
  const grid = q.view !== "agenda";
  const from = q.from && isRealDay(q.from) ? q.from : today;
  const base = `/projects/${project.id}/schedule/${tool.id}`;

  const weeks = grid ? weeksFrom(from, 6) : [];
  const rangeStart = grid ? weeks[0][0] : today;
  const rangeEnd = grid ? weeks[5][6] : addDays(today, 365);
  const [members, list] = await Promise.all([
    listMembers(project.id),
    listEvents(tool.id, rangeStart, rangeEnd),
  ]);

  const dialog = (
    <EventDialog
      projectId={project.id}
      toolId={tool.id}
      members={members.map((m) => ({ id: m.id, name: m.name }))}
      values={{
        title: "",
        startOn: today,
        endOn: today,
        startTime: "09:00",
        endTime: "09:30",
        notes: "",
        link: null,
        circled: false,
        repeat: null,
        repeatUntil: null,
        participantIds: [],
      }}
      trigger={
        <>
          <Plus aria-hidden className="size-4" />
          New event
        </>
      }
      triggerClassName={TOOLBAR_NEW}
      defaultOpen={q.add === "1"}
    />
  );
  const clearAdd = q.add === "1" && <ClearAddParam />;

  const days = grid ? [] : agendaDays(list, today);

  return (
    <ToolPage
      project={project}
      tool={tool}
      wide={grid}
      toolbar={
        <>
          {dialog}
          <div className="flex items-center overflow-hidden rounded-lg border bg-card">
            <Link
              href={base}
              className={cn(
                SEGMENT,
                grid ? "font-semibold" : "bg-muted/60 text-muted-foreground",
              )}
            >
              Calendar
            </Link>
            <Link
              href={`${base}?view=agenda`}
              className={cn(
                SEGMENT,
                !grid ? "font-semibold" : "bg-muted/60 text-muted-foreground",
              )}
            >
              Agenda
            </Link>
          </div>
          {grid && (
            <div className="flex items-center">
              <Link
                href={`${base}?from=${addDays(rangeStart, -42)}`}
                aria-label="Earlier weeks"
                className="flex size-9 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
              >
                <ChevronLeft aria-hidden className="size-4" />
              </Link>
              <Link
                href={`${base}?from=${addDays(rangeStart, 42)}`}
                aria-label="Later weeks"
                className="flex size-9 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
              >
                <ChevronRight aria-hidden className="size-4" />
              </Link>
            </div>
          )}
          {!grid && <FilterBox target={ITEMS} label="Filter events" />}
        </>
      }
    >
      {clearAdd}
      {grid ? (
        <section aria-label="Calendar">
          <div className="overflow-x-auto">
            <div className="border-t border-l sm:min-w-[44rem]">
              <div className="grid grid-cols-7">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div
                    key={d}
                    className="border-r border-b py-1 text-center text-xs text-muted-foreground uppercase"
                  >
                    {d}
                  </div>
                ))}
              </div>
              {weeks.map((week) => {
                const bars = weekBars(list, week);
                const lanes = Math.max(0, ...bars.map((b) => b.lane + 1));
                return (
                  <div
                    key={week[0]}
                    style={{ "--lanes": lanes } as React.CSSProperties}
                    className="relative grid grid-cols-7"
                  >
                    {week.map((day) => {
                      const first = dayOfMonth(day) === 1;
                      const dim = weekday(day) === 0 || weekday(day) === 6;
                      return (
                        <div
                          key={day}
                          className={cn(
                            "min-h-16 border-r border-b sm:min-h-28",
                            dim && "bg-muted/40",
                            day === today && "bg-amber-100/70",
                          )}
                        >
                          <p
                            className={cn(
                              "px-1 py-0.5 text-right text-xs sm:px-1.5",
                              first && "bg-[#b79a7a] font-semibold text-white",
                            )}
                          >
                            {day === today ? (
                              <>
                                <span className="max-sm:hidden">Today, </span>
                                {monthName(day)} {dayOfMonth(day)}
                              </>
                            ) : first ? (
                              <>
                                {monthName(day)} 1
                                <span className="max-sm:hidden">
                                  , {day.slice(0, 4)}
                                </span>
                              </>
                            ) : (
                              dayOfMonth(day)
                            )}
                          </p>
                          <ul className="flex flex-col gap-0.5 p-1 max-sm:flex-row max-sm:flex-wrap sm:pt-[calc(var(--lanes)*1.5rem+0.25rem)]">
                            {list
                              .filter((e) => coversDay(e, day))
                              .map((e) => (
                                // A multi-day event is a bar across the row on a wide page; on a phone it is a dot in each day.
                                <li
                                  key={e.key}
                                  className={
                                    e.startOn < e.endOn
                                      ? "sm:hidden"
                                      : undefined
                                  }
                                >
                                  <Link
                                    href={eventPath(base, e)}
                                    title={e.title}
                                    className={cn(
                                      "flex flex-col rounded bg-primary/10 px-1.5 py-1 text-xs outline-none hover:bg-primary/20 focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-2.5 max-sm:rounded-full max-sm:bg-primary max-sm:p-0 max-sm:[&>*]:hidden",
                                      e.circled && "ring-2 ring-primary",
                                    )}
                                  >
                                    {e.startTime && e.startOn === day && (
                                      <span className="text-muted-foreground">
                                        {formatClock(e.startTime)}
                                      </span>
                                    )}
                                    <span className="truncate font-medium">
                                      {e.title}
                                    </span>
                                    {e.participants.length > 0 && (
                                      <span className="mt-0.5 flex -space-x-1">
                                        {e.participants.slice(0, 4).map((p) => (
                                          <Avatar
                                            key={p.id}
                                            name={p.name}
                                            className="size-4 text-[0.5rem] ring-1 ring-card"
                                          />
                                        ))}
                                      </span>
                                    )}
                                  </Link>
                                </li>
                              ))}
                          </ul>
                        </div>
                      );
                    })}
                    {bars.length > 0 && (
                      <div className="pointer-events-none absolute inset-x-0 top-6 grid auto-rows-6 grid-cols-7 max-sm:hidden">
                        {bars.map((b) => (
                          <Link
                            key={b.event.key}
                            href={eventPath(base, b.event)}
                            title={b.event.title}
                            style={{
                              gridColumn: `${b.col} / span ${b.span}`,
                              gridRow: b.lane + 1,
                            }}
                            className={cn(
                              "pointer-events-auto mx-1 mb-0.5 flex items-center truncate bg-primary/20 px-1.5 text-xs font-medium outline-none hover:bg-primary/30 focus-visible:ring-3 focus-visible:ring-ring/50",
                              b.event.circled && "ring-2 ring-primary",
                              b.before ? "-ml-px rounded-l-none" : "rounded-l",
                              b.after ? "-mr-px rounded-r-none" : "rounded-r",
                            )}
                          >
                            <span className="truncate">{b.event.title}</span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <div id={ITEMS} className="[&_[hidden]]:hidden">
          {days.map((day, i) => {
            const todays = list.filter((e) => coversDay(e, day));
            return (
              <div key={day}>
                {(i === 0 || day.slice(0, 7) !== days[i - 1].slice(0, 7)) && (
                  <h2 className="display-title mt-6 mb-2 border-b pb-2 text-xl">
                    {monthTitle(day)}
                  </h2>
                )}
                <div
                  data-name={todays.map((e) => e.title).join(" ")}
                  className={cn(
                    "flex items-start gap-4 border-b px-2 py-3",
                    day === today && "bg-amber-100/60",
                  )}
                >
                  <DateTile day={day} today={day === today} />
                  <div className="min-w-0 flex-1">
                    {todays.length === 0 ? (
                      <p className="py-3 text-muted-foreground">
                        No events today
                      </p>
                    ) : (
                      todays.map((e) => (
                        <EventLine key={e.key} base={base} event={e} />
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </ToolPage>
  );
}
