import Link from "next/link";
import { dayOfMonth, eventWhen, monthName, weekdayName } from "@/lib/calendar";
import { cn } from "@/lib/utils";

// Basecamp's little calendar page: month, big day number, weekday, and "TODAY" under it.
export function DateTile({ day, today }: { day: string; today?: boolean }) {
  return (
    <div className="flex w-12 shrink-0 flex-col items-center">
      <div className="w-full overflow-hidden rounded-md border border-foreground/70 text-center leading-none">
        <div className="bg-foreground/85 py-0.5 text-[0.65rem] text-background">
          {monthName(day)}
        </div>
        <div className="py-1 text-lg font-semibold">{dayOfMonth(day)}</div>
        <div className="pb-0.5 text-[0.6rem] text-muted-foreground uppercase">
          {weekdayName(day)}
        </div>
      </div>
      {today && (
        <span className="mt-0.5 text-[0.6rem] tracking-wide uppercase">
          Today
        </span>
      )}
    </div>
  );
}

type Row = {
  id: string;
  title: string;
  startOn: string;
  endOn: string;
  startTime: string | null;
  endTime: string | null;
  participants: { id: string; name: string }[];
};

// One event in the Agenda: time, bold name, who is invited.
export function EventLine({
  projectId,
  event: e,
  className,
}: {
  projectId: string;
  event: Row;
  className?: string;
}) {
  return (
    <Link
      href={`/projects/${projectId}/schedule/${e.id}`}
      data-name={e.title}
      className={cn(
        "block min-w-0 rounded-lg px-2 py-1.5 outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
    >
      <p className="font-semibold break-words">{e.title}</p>
      <p className="text-sm break-words text-muted-foreground">
        {eventWhen(e)}
        {e.participants.length > 0 &&
          ` · ${e.participants.map((p) => p.name).join(", ")}`}
      </p>
    </Link>
  );
}
