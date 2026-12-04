"use client";

import { Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Popover } from "@/components/popover";
import { MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_TRIGGER } from "@/components/menu-styles";

import { END_OF_COLUMN } from "@/lib/cards";
import { cn } from "@/lib/utils";
import { moveCard } from "@/server/cards/actions";

// The "…" on a card tile: move it to another column (the way to move a card on a phone or without a mouse).
export function CardMoveMenu({
  projectId,
  cardId,
  title,
  columns,
  currentId,
}: {
  projectId: string;
  cardId: string;
  title: string;
  columns: { id: string; name: string }[];
  currentId: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Popover
      label={`Move ${title}`}
      trigger={<MenuDots />}
      triggerClassName={cn(
        MENU_TRIGGER,
        "min-h-0 size-7 min-w-7 max-sm:size-11",
      )}
      panelClassName="right-0 w-56 origin-top-right p-1.5"
    >
      <p className="px-3 py-1.5 text-xs font-semibold text-muted-foreground">
        Move to…
      </p>
      {columns.map((c) => (
        <button
          key={c.id}
          type="button"
          data-close
          disabled={pending || c.id === currentId}
          onClick={() =>
            start(async () => {
              await moveCard(projectId, cardId, c.id, END_OF_COLUMN);
              router.refresh();
            })
          }
          className={MENU_ITEM}
        >
          {c.id === currentId && (
            <Check aria-hidden className="absolute left-3 size-4" />
          )}
          {c.name}
        </button>
      ))}
    </Popover>
  );
}
