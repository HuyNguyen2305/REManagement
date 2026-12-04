import { CircleDot } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { eventPath, longDate, eventWhen } from "@/lib/calendar";
import type { listMyEvents } from "@/server/events/queries";

// Upcoming events across my projects, by the day they start (an event already running shows under today).
export function MyEventsContent({
  rows,
  today,
}: {
  rows: Awaited<ReturnType<typeof listMyEvents>>;
  today: string;
}) {
  const days = new Map<string, typeof rows>();
  for (const e of rows) {
    const day = e.startOn > today ? e.startOn : today;
    days.set(day, [...(days.get(day) ?? []), e]);
  }
  return (
    <>
      <h1 className="display-title pt-10 text-2xl sm:text-3xl">My Events</h1>
      <div className="mt-6">
        {rows.length === 0 ? (
          <EmptyState title="No upcoming events" />
        ) : (
          [...days].map(([day, list]) => (
            <section key={day} className="mb-8">
              <h2 className="text-lg font-semibold">
                {day === today ? "Today" : longDate(day)}
              </h2>
              <ul className="mt-2 border-t">
                {list.map((e) => (
                  <li key={e.key} className="border-b">
                    <Link
                      href={eventPath(
                        `/projects/${e.projectId}/schedule/${e.toolId}`,
                        e,
                      )}
                      className="flex flex-wrap items-baseline gap-x-3 px-2 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span className="font-medium break-words">
                        {e.circled && (
                          <CircleDot
                            aria-label="Circled"
                            className="mr-1 inline size-4 text-primary"
                          />
                        )}
                        {e.title}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {eventWhen(e)}
                      </span>
                      <span className="ml-auto text-sm text-muted-foreground">
                        {e.projectName}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </>
  );
}
