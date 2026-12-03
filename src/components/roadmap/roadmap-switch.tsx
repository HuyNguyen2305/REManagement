import Link from "next/link";
import { cn } from "@/lib/utils";

// Objectives | Timeline: two views of the same goals, switched with ?view=. A segmented control, like the Message board's.
export function RoadmapSwitch({
  base,
  view,
}: {
  base: string;
  view: "objectives" | "timeline";
}) {
  const seg = (id: "objectives" | "timeline", label: string) => (
    <Link
      href={id === "objectives" ? base : `${base}?view=timeline`}
      aria-current={view === id ? "page" : undefined}
      className={cn(
        "flex h-9 items-center px-3 text-sm outline-none first:rounded-l-lg last:rounded-r-lg focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11",
        view === id
          ? "bg-card font-semibold"
          : "bg-muted/60 text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Roadmap views"
      className="flex items-center rounded-lg border bg-card"
    >
      {seg("objectives", "Objectives")}
      {seg("timeline", "Timeline")}
    </nav>
  );
}
