import { statusShares } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

// A donut of how many objectives are in each status, with a legend that carries the numbers (colour is never the only signal).
// Plain SVG: a circle of circumference 100, so each slice's length is its share of the total.
export function StatusPie({
  objectives,
  className,
}: {
  objectives: { status: string }[];
  className?: string;
}) {
  const total = objectives.length;
  const shares = statusShares(objectives);
  // Each slice starts where the one before it ends.
  const slices = shares
    .filter((s) => s.count > 0)
    .map((s, i, all) => ({
      ...s,
      len: (s.count / total) * 100,
      at: all.slice(0, i).reduce((n, x) => n + (x.count / total) * 100, 0),
    }));
  const label = shares
    .filter((s) => s.count > 0)
    .map((s) => `${s.name} ${s.percent}%`)
    .join(", ");
  return (
    <div className={cn("flex min-w-0 flex-col items-center gap-2", className)}>
      <svg
        viewBox="0 0 42 42"
        role="img"
        aria-label={`${total} objectives: ${label}`}
        className="size-24 shrink-0 -rotate-90"
      >
        <circle
          cx="21"
          cy="21"
          r="15.9155"
          fill="none"
          strokeWidth="6"
          className="stroke-muted"
        />
        {slices.map((s) => (
          <circle
            key={s.id}
            cx="21"
            cy="21"
            r="15.9155"
            fill="none"
            strokeWidth="6"
            strokeDasharray={`${s.len} ${100 - s.len}`}
            strokeDashoffset={-s.at}
            className={s.stroke}
          />
        ))}
        <text
          x="21"
          y="21"
          textAnchor="middle"
          dominantBaseline="central"
          className="rotate-90 origin-center fill-foreground text-[9px] font-semibold"
        >
          {total}
        </text>
      </svg>
      <ul className="flex w-full flex-col gap-0.5 text-xs">
        {shares.map((s) => (
          <li
            key={s.id}
            className={cn(
              "flex items-center gap-1.5",
              s.count === 0 && "text-muted-foreground/60",
            )}
          >
            <span
              aria-hidden
              className={cn("size-2 shrink-0 rounded-full", s.dot)}
            />
            <span className="min-w-0 flex-1 truncate">{s.name}</span>
            <span className="shrink-0 tabular-nums">
              {s.count} · {s.percent}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
