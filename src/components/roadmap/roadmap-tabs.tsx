import Link from "next/link";
import { cn } from "@/lib/utils";

// Objectives and Timeline: two views of the same goals, switched with ?view=.
export function RoadmapTabs({
  base,
  view,
}: {
  base: string;
  view: "objectives" | "timeline";
}) {
  const tab = (id: "objectives" | "timeline", label: string) => (
    <Link
      href={id === "objectives" ? base : `${base}?view=timeline`}
      aria-current={view === id ? "page" : undefined}
      className={cn(
        "-mb-px inline-flex min-h-11 items-center border-b-2 px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9",
        view === id
          ? "border-primary font-semibold"
          : "border-transparent text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
  return (
    <nav
      aria-label="Roadmap views"
      className="mt-4 flex gap-4 border-b text-sm"
    >
      {tab("objectives", "Objectives")}
      {tab("timeline", "Timeline")}
    </nav>
  );
}
