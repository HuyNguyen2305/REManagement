import {
  Check,
  LayoutGrid,
  ListTodo,
  Mail,
  MessageSquare,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { formatDay, formatShortDate, formatTime } from "@/lib/format";

type Item = {
  id: string;
  summary: string;
  verb: string;
  createdAt: Date;
  actorId: string;
  actorName: string;
  projectId: string;
  projectName: string;
};

// Home page feed on the ground, like Basecamp's "Most recent activity": icon, date, small avatar, sentence, project.
export function ActivityList({ items }: { items: Item[] }) {
  return (
    <ul className="relative flex flex-col gap-4 before:absolute before:top-3 before:bottom-3 before:left-2.5 before:w-px before:bg-foreground/20">
      {items.map((a) => {
        const { icon: Icon, color } = KIND[a.verb] ?? OTHER;
        return (
          <li key={a.id} className="relative flex gap-3 text-sm leading-snug">
            <span
              className="z-10 mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-white"
              style={{ backgroundColor: color }}
            >
              <Icon aria-hidden className="size-3" />
            </span>
            <div className="min-w-0">
              <time
                dateTime={a.createdAt.toISOString()}
                className="text-xs text-muted-foreground"
              >
                {formatShortDate(a.createdAt)}
              </time>
              <p className="break-words">
                <span className="font-semibold">{a.actorName}</span> {a.summary}{" "}
                <Link
                  href={`/projects/${a.projectId}`}
                  title={a.projectName}
                  className="font-semibold text-primary underline underline-offset-2"
                >
                  {a.projectName}
                </Link>
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Colour and icon per kind of event, like Basecamp's timeline dots.
const KIND: Record<string, { icon: LucideIcon; color: string }> = {
  created: { icon: LayoutGrid, color: "oklch(0.5 0.08 250)" },
  invited: { icon: Mail, color: "oklch(0.5 0.1 200)" },
  added: { icon: ListTodo, color: "oklch(0.5 0.1 25)" },
  completed: { icon: Check, color: "oklch(0.5 0.12 155)" },
  commented: { icon: MessageSquare, color: "oklch(0.5 0.1 300)" },
  joined: { icon: UserPlus, color: "oklch(0.5 0.12 155)" },
};
const OTHER = { icon: LayoutGrid, color: "oklch(0.5 0.04 260)" };

// Project page: a pill per day with "N people active", then a vertical timeline (icon, time, avatar, sentence).
export function ActivityTimeline({ items }: { items: Item[] }) {
  const days: { day: string; rows: Item[] }[] = [];
  for (const a of items) {
    const day = formatDay(a.createdAt);
    const last = days[days.length - 1];
    if (last?.day === day) last.rows.push(a);
    else days.push({ day, rows: [a] });
  }
  return (
    <div className="flex flex-col gap-8">
      {days.map(({ day, rows }) => {
        const actors = [
          ...new Map(rows.map((r) => [r.actorId, r.actorName])).entries(),
        ];
        return (
          <section key={day} aria-label={day}>
            <div className="flex items-center gap-3">
              <h3 className="shrink-0 rounded-md border bg-card px-3 py-1 text-xs font-semibold tracking-wide uppercase">
                {day}
              </h3>
              <span aria-hidden className="h-px flex-1 bg-border" />
              <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                {actors.length} {actors.length === 1 ? "person" : "people"}{" "}
                active
                <span className="flex">
                  {actors.slice(0, 3).map(([id, name], i) => (
                    <Avatar
                      key={id}
                      name={name}
                      className={`size-5 text-[0.6rem] ring-2 ring-card ${i > 0 ? "-ml-1.5" : ""}`}
                    />
                  ))}
                </span>
              </span>
            </div>
            <ul className="relative mt-4 flex flex-col gap-4 before:absolute before:top-2 before:bottom-2 before:left-3 before:w-px before:bg-border">
              {rows.map((a) => {
                const { icon: Icon, color } = KIND[a.verb] ?? OTHER;
                return (
                  <li key={a.id} className="relative flex items-center gap-3">
                    <span
                      className="z-10 flex size-6 shrink-0 items-center justify-center rounded-full text-white"
                      style={{ backgroundColor: color }}
                    >
                      <Icon aria-hidden className="size-3.5" />
                    </span>
                    <time
                      dateTime={a.createdAt.toISOString()}
                      className="w-12 shrink-0 text-xs text-muted-foreground tabular-nums"
                    >
                      {formatTime(a.createdAt)}
                    </time>
                    <Avatar name={a.actorName} className="size-9" />
                    <p className="min-w-0 flex-1 text-sm leading-relaxed font-medium break-words">
                      {a.actorName} {a.summary}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
