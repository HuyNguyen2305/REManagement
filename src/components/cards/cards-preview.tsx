import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { columnColor } from "@/lib/cards";
import { cn } from "@/lib/utils";
import type { BoardColumn } from "@/server/cards/queries";

const MAX_COLUMNS = 6;

// The Card Table card on the project home, like Basecamp's: the Triage band across the top, each column a tall strip with its count under it.
export function CardsPreview({ columns }: { columns: BoardColumn[] }) {
  if (columns.every((c) => c.cards.length === 0))
    return (
      <CardEmpty
        kind="cards"
        title="No cards yet"
        hint="Track work by moving cards across columns"
      />
    );
  const triage = columns.find((c) => c.kind === "triage");
  const strips = columns
    .filter((c) => c.kind === "column" || c.kind === "done")
    .slice(0, MAX_COLUMNS);
  return (
    <div className={cn(PREVIEW_CARD, "flex flex-col gap-1.5 p-2.5")}>
      {triage && (
        <div className="shrink-0 rounded-md bg-muted/60 px-2 py-1.5">
          <p className="truncate text-[0.65rem] font-semibold tracking-wide uppercase">
            {triage.name}{" "}
            <span className="font-normal text-muted-foreground">
              ({triage.cards.length})
            </span>
          </p>
        </div>
      )}
      <ul className="flex min-h-0 flex-1 gap-1.5">
        {strips.map((c) => {
          const look = columnColor(c.color);
          return (
            <li
              key={c.id}
              title={`${c.name}: ${c.cards.length}`}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center overflow-hidden rounded-md",
                look.tint,
              )}
            >
              <span
                aria-hidden
                className={cn("h-1 w-full shrink-0", look.bar)}
              />
              <span className="mt-2 text-xs text-muted-foreground tabular-nums">
                {c.cards.length}
              </span>
              <span className="mt-2 min-h-0 flex-1 overflow-hidden pb-2 text-xs font-medium [writing-mode:vertical-rl]">
                {c.name}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
