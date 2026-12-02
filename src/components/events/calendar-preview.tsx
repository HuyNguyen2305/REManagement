import {
  coversDay,
  dayOfMonth,
  eventWhen,
  monthTitle,
  weeksFrom,
} from "@/lib/calendar";
import { cn } from "@/lib/utils";

const card =
  "aspect-square overflow-hidden rounded-xl border bg-card transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/60 group-hover:shadow-md motion-reduce:transition-none";

type Ev = {
  id: string;
  title: string;
  startOn: string;
  endOn: string;
  startTime: string | null;
  endTime: string | null;
};

// The Calendar card on the project page: this month as a small grid (dots on event days, today filled), then what is next.
export function CalendarPreview({
  today,
  events,
}: {
  today: string;
  events: Ev[];
}) {
  const monthStart = `${today.slice(0, 8)}01`;
  const weeks = weeksFrom(monthStart, 6).filter((w) =>
    w.some((d) => d.slice(0, 7) === today.slice(0, 7)),
  );
  const upcoming = events.filter((e) => e.endOn >= today).slice(0, 2);

  return (
    <div className={cn(card, "flex flex-col gap-2 p-3")}>
      <p className="text-center text-xs font-semibold">{monthTitle(today)}</p>
      <div className="grid grid-cols-7 gap-y-0.5 text-center text-[0.65rem]">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="text-muted-foreground">
            {d}
          </span>
        ))}
        {weeks.flat().map((d) => {
          const inMonth = d.slice(0, 7) === today.slice(0, 7);
          const has = inMonth && events.some((e) => coversDay(e, d));
          return (
            <span
              key={d}
              className={cn(
                "relative mx-auto flex size-5 items-center justify-center rounded-full",
                !inMonth && "text-muted-foreground/40",
                d === today && "bg-primary text-primary-foreground",
              )}
            >
              {dayOfMonth(d)}
              {has && d !== today && (
                <span
                  aria-hidden
                  className="absolute bottom-0 size-1 rounded-full bg-primary"
                />
              )}
            </span>
          );
        })}
      </div>
      <div className="min-h-0 border-t pt-2 text-xs">
        {upcoming.length === 0 ? (
          <p className="text-muted-foreground">No upcoming events</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {upcoming.map((e) => (
              <li key={e.id} className="min-w-0">
                <p className="truncate font-semibold" title={e.title}>
                  {e.title}
                </p>
                <p className="truncate text-muted-foreground">{eventWhen(e)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
