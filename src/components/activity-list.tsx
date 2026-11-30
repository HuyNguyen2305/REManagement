import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { formatDay, formatShortDate, formatTime } from "@/lib/format";

type Item = {
  id: string;
  summary: string;
  createdAt: Date;
  actorName: string;
  projectId: string;
  projectName: string;
};

// Compact feed for the home page: newest first, with the project name on each row.
export function ActivityList({ items }: { items: Item[] }) {
  return (
    <ul className="divide-y rounded-xl border">
      {items.map((a) => (
        <li key={a.id} className="px-4 py-3 text-sm leading-relaxed">
          <p className="break-words">
            <span className="font-medium">{a.actorName}</span> {a.summary}
          </p>
          <p className="mt-0.5 flex min-w-0 gap-2 text-xs text-muted-foreground">
            <time dateTime={a.createdAt.toISOString()} className="shrink-0">
              {formatShortDate(a.createdAt)}
            </time>
            <Link
              href={`/projects/${a.projectId}`}
              title={a.projectName}
              className="truncate underline-offset-2 hover:underline"
            >
              {a.projectName}
            </Link>
          </p>
        </li>
      ))}
    </ul>
  );
}

// Project page: grouped under a pill per day, each row with its time and who did it (like Basecamp's Latest Activity).
export function ActivityTimeline({ items }: { items: Item[] }) {
  const days: { day: string; rows: Item[] }[] = [];
  for (const a of items) {
    const day = formatDay(a.createdAt);
    const last = days[days.length - 1];
    if (last?.day === day) last.rows.push(a);
    else days.push({ day, rows: [a] });
  }
  return (
    <div className="flex flex-col gap-6">
      {days.map(({ day, rows }) => (
        <section key={day} aria-label={day}>
          <h3 className="inline-block rounded-md bg-muted px-3 py-1 text-xs font-medium tracking-wide uppercase">
            {day}
          </h3>
          <ul className="mt-3 flex flex-col gap-3">
            {rows.map((a) => (
              <li key={a.id} className="flex items-start gap-3">
                <time
                  dateTime={a.createdAt.toISOString()}
                  className="w-12 shrink-0 pt-2 text-xs text-muted-foreground tabular-nums"
                >
                  {formatTime(a.createdAt)}
                </time>
                <Avatar name={a.actorName} className="size-8" />
                <p className="min-w-0 flex-1 pt-1.5 text-sm leading-relaxed break-words">
                  <span className="font-medium">{a.actorName}</span> {a.summary}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
