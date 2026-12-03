import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { progress, statusOf } from "@/lib/roadmap";
import { cn } from "@/lib/utils";
import type { ObjectiveRow } from "@/server/roadmap/queries";

// The Roadmap card on the project home: the first objectives with a status dot and how far their key results are.
export function RoadmapPreview({ objectives }: { objectives: ObjectiveRow[] }) {
  if (objectives.length === 0)
    return (
      <CardEmpty
        kind="roadmap"
        title="No objectives yet"
        hint="Set goals and track them here"
      />
    );
  return (
    <ul className={cn(PREVIEW_CARD, "flex flex-col gap-2 p-3")}>
      {objectives.slice(0, 3).map((o) => {
        const p = progress(o.keyResults);
        return (
          <li key={o.id} className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium">
              <span
                aria-hidden
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  statusOf(o.status).dot,
                )}
              />
              <span className="truncate">{o.title}</span>
            </p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${p.share * 100}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
