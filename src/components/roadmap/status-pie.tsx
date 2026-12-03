import { StatusIcon } from "@/components/roadmap/status-icon";
import { overallShare, statusShares } from "@/lib/roadmap";
import { cn } from "@/lib/utils";
import type { ObjectiveRow } from "@/server/roadmap/queries";

// A donut of the objectives by status, the percent complete in the middle, and a legend of the statuses in use (icon, name and count,
// so colour is never the only signal). Plain SVG: a circle of circumference 100, so a slice's length is its share of the total.
export function StatusPie({
  objectives,
  className,
}: {
  objectives: ObjectiveRow[];
  className?: string;
}) {
  const total = objectives.length;
  const used = statusShares(objectives).filter((s) => s.count > 0);
  // Each slice starts where the one before it ends.
  const slices = used.map((s, i) => ({
    ...s,
    len: (s.count / total) * 100,
    at: used.slice(0, i).reduce((n, x) => n + (x.count / total) * 100, 0),
  }));
  const percent = Math.round(overallShare(objectives) * 100);
  const label = used.map((s) => `${s.name} ${s.percent}%`).join(", ");
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-3", className)}>
      <div className="relative size-32 shrink-0">
        <svg
          viewBox="0 0 42 42"
          role="img"
          aria-label={`${total} objectives, ${percent}% complete: ${label}`}
          className="size-full -rotate-90"
        >
          <circle
            cx="21"
            cy="21"
            r="16.5"
            fill="none"
            strokeWidth="4"
            className="stroke-foreground/10"
          />
          {slices.map((s) => (
            <circle
              key={s.id}
              cx="21"
              cy="21"
              r="16.5"
              fill="none"
              strokeWidth="4"
              stroke="currentColor"
              strokeDasharray={`${(s.len / 100) * 103.67 - 0.8} ${103.67 - (s.len / 100) * 103.67 + 0.8}`}
              strokeDashoffset={-(s.at / 100) * 103.67}
              className={s.ink}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl leading-none font-semibold tabular-nums">
            {percent}%
          </span>
          <span className="mt-1 text-[0.65rem] text-muted-foreground">
            complete
          </span>
        </div>
      </div>
      <ul className="flex w-full flex-col gap-1 text-xs">
        {used.map((s) => (
          <li key={s.id} className="flex items-center gap-1.5">
            <StatusIcon status={s.id} className="size-3.5" />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <span className="shrink-0 tabular-nums">{s.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
