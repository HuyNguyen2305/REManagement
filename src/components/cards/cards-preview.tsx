import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { columnColor } from "@/lib/cards";
import { cn } from "@/lib/utils";
import type { BoardColumn } from "@/server/cards/queries";

// The Card Table card on the project home: each column as a row with its colour, name and card count (a square card is too narrow for columns side by side).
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
    <ul className={cn(PREVIEW_CARD, "flex flex-col gap-1.5 p-2.5")}>
      {columns.map((c) => {
        const look = columnColor(c.color);
        return (
          <li
            key={c.id}
            className={cn(
              "flex min-h-0 flex-1 items-center justify-between gap-2 rounded-md border border-l-4 px-2 text-xs",
              look.left,
              look.tint,
            )}
          >
            <span className="min-w-0 truncate font-medium">{c.name}</span>
            <span className="shrink-0 text-muted-foreground">
              {c.cards.length}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
