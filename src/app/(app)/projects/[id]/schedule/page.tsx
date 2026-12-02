import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { DateTile, EventLine } from "@/components/events/event-bits";
import { EventDialog } from "@/components/events/event-dialog";
import { FilterBox } from "@/components/files/filter-box";
import { RenameName } from "@/components/files/rename-name";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import {
  addDays,
  coversDay,
  dayOfMonth,
  formatClock,
  monthName,
  monthTitle,
  weekday,
  weeksFrom,
} from "@/lib/calendar";
import { todayDay } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { cn } from "@/lib/utils";
import { requireMember } from "@/server/access";
import { listEvents } from "@/server/events/queries";
import { listMembers } from "@/server/projects/queries";
import { isRealDay } from "@/server/todos/validate";

const ITEMS = "event-items"; // id the Filter box looks inside
const SEGMENT =
  "flex h-9 items-center px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11";

// Basecamp's Calendar: Agenda (upcoming events by month) or Calendar (six weeks in a grid, on a wider page).
export default async function SchedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string; from?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { project } = await requireMember(id);
  if (!project.tools.includes("schedule")) notFound();
  const members = await listMembers(project.id);
  const today = todayDay();
  const grid = q.view === "calendar";
  const from = q.from && isRealDay(q.from) ? q.from : today;
  const base = `/projects/${project.id}/schedule`;

  const weeks = grid ? weeksFrom(from, 6) : [];
  const rangeStart = grid ? weeks[0][0] : today;
  const rangeEnd = grid ? weeks[5][6] : addDays(today, 365);
  const list = await listEvents(project.id, rangeStart, rangeEnd);

  const dialog = (
    <EventDialog
      projectId={project.id}
      members={members.map((m) => ({ id: m.id, name: m.name }))}
      values={{
        title: "",
        startOn: today,
        endOn: today,
        startTime: "09:00",
        endTime: "09:30",
        notes: "",
        participantIds: [],
      }}
      trigger={
        <>
          <Plus aria-hidden className="size-4" />
          New event
        </>
      }
      triggerClassName="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-md outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11"
    />
  );

  // Agenda: every day that has an event, plus today, grouped under month headings.
  const days = grid
    ? []
    : [
        ...new Set([
          today,
          ...list.flatMap((e) =>
            Array.from(
              { length: Math.min(60, daysSpan(e.startOn, e.endOn)) },
              (_, i) => addDays(e.startOn, i),
            ).filter((d) => d >= today),
          ),
        ]),
      ].sort();

  return (
    <PageFrame wide={grid}>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
          <ToolMenu />
        </PanelBar>
        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id="schedule"
            name={toolName(project, "schedule")}
          />
        </h1>
        <div className="mt-6 flex flex-wrap items-center gap-2">
          {dialog}
          <div className="flex items-center overflow-hidden rounded-lg border bg-card">
            <Link
              href={`${base}?view=calendar`}
              className={cn(
                SEGMENT,
                grid ? "font-semibold" : "bg-muted/60 text-muted-foreground",
              )}
            >
              Calendar
            </Link>
            <Link
              href={base}
              className={cn(
                SEGMENT,
                !grid ? "font-semibold" : "bg-muted/60 text-muted-foreground",
              )}
            >
              Agenda
            </Link>
          </div>
          {!grid && <FilterBox target={ITEMS} label="Filter events" />}
        </div>

        {grid ? (
          <section aria-label="Calendar" className="mt-6">
            <div className="mb-3 flex items-center justify-center gap-4">
              <Link
                href={`${base}?view=calendar&from=${addDays(rangeStart, -42)}`}
                aria-label="Previous 6 weeks"
                className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ChevronLeft aria-hidden className="size-4" />
              </Link>
              <span className="text-sm font-semibold">Next 6 weeks</span>
              <Link
                href={`${base}?view=calendar&from=${addDays(rangeStart, 42)}`}
                aria-label="Next 6 weeks"
                className="flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <ChevronRight aria-hidden className="size-4" />
              </Link>
            </div>
            <div className="overflow-x-auto">
              <div className="grid min-w-[44rem] grid-cols-7 border-t border-l">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                  <div
                    key={d}
                    className="border-r border-b py-1 text-center text-xs text-muted-foreground uppercase"
                  >
                    {d}
                  </div>
                ))}
                {weeks.flat().map((day) => {
                  const first = dayOfMonth(day) === 1;
                  const dim = weekday(day) === 0 || weekday(day) === 6;
                  return (
                    <div
                      key={day}
                      className={cn(
                        "min-h-28 border-r border-b",
                        dim && "bg-muted/40",
                        day === today && "bg-amber-100/70",
                      )}
                    >
                      <p
                        className={cn(
                          "px-1.5 py-0.5 text-right text-xs",
                          first && "bg-[#b79a7a] font-semibold text-white",
                        )}
                      >
                        {day === today
                          ? `Today, ${monthName(day)} ${dayOfMonth(day)}`
                          : first
                            ? `${monthName(day)} 1, ${day.slice(0, 4)}`
                            : dayOfMonth(day)}
                      </p>
                      <ul className="flex flex-col gap-0.5 p-1">
                        {list
                          .filter((e) => coversDay(e, day))
                          .map((e) => (
                            <li key={e.id}>
                              <Link
                                href={`${base}/${e.id}`}
                                title={e.title}
                                className="block truncate rounded bg-primary/10 px-1.5 py-0.5 text-xs outline-none hover:bg-primary/20 focus-visible:ring-3 focus-visible:ring-ring/50"
                              >
                                {e.startTime && e.startOn === day
                                  ? `${formatClock(e.startTime)} `
                                  : ""}
                                {e.title}
                              </Link>
                            </li>
                          ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        ) : (
          <div id={ITEMS} className="mt-6 [&_[hidden]]:hidden">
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
                          <EventLine
                            key={e.id}
                            projectId={project.id}
                            event={e}
                          />
                        ))
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Workspace>
    </PageFrame>
  );
}

// How many days an event spans, to list it under each of them in the Agenda.
function daysSpan(startOn: string, endOn: string) {
  return (Date.parse(endOn) - Date.parse(startOn)) / 86_400_000 + 1;
}
