import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { columnColor } from "@/lib/cards";
import { cn } from "@/lib/utils";
import type { BoardColumn } from "@/server/cards/queries";

const MAX_COLUMNS = 6;
const MAX_MINI = 3;

// The Card Table card on the project home: each column as a tall strip (colour on top, count, name written downward, a few mini cards), like Basecamp's.
export function CardsPreview({ columns }: { columns: BoardColumn[] }) {
  if (columns.every((c) => c.cards.length === 0))
    return (
      <CardEmpty
        kind="cards"
        title="No cards yet"
        hint="Track work by moving cards across columns"
      />
    );
  return (
    <ul className={cn(PREVIEW_CARD, "flex gap-1.5 p-2.5")}>
      {columns.slice(0, MAX_COLUMNS).map((c) => {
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
              className={cn("h-1 w-full shrink-0", look.swatch)}
            />
            <span className="mt-2 text-xs text-muted-foreground tabular-nums">
              {c.cards.length}
            </span>
            <span className="mt-2 min-h-0 flex-1 overflow-hidden text-xs font-medium [writing-mode:vertical-rl]">
              {c.name}
            </span>
            <span className="mt-2 flex w-full flex-col gap-1 px-1 pb-1.5">
              {c.cards.slice(0, MAX_MINI).map((card) => (
                <span
                  key={card.id}
                  aria-hidden
                  className="h-3.5 rounded-[3px] border border-foreground/10 bg-card"
                />
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
