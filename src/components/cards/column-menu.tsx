"use client";

import { Check, Pause, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { DeleteItem } from "@/components/delete-item";
import { Popover } from "@/components/popover";
import { MenuDivider, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_TRIGGER } from "@/components/menu-styles";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { COLUMN_COLORS } from "@/lib/cards";
import { cn } from "@/lib/utils";
import {
  deleteColumn,
  renameColumn,
  setColumnColor,
  setColumnHold,
  type CardState,
} from "@/server/cards/actions";
import { COLUMN_NAME_MAX } from "@/server/cards/validate";

// The "…" of a column, like Basecamp's: Add card, the colour swatches, Rename, and (for a column people added) Delete.
// A column with cards in it cannot be deleted, so nothing is lost until the trash comes in step 22.
export function ColumnMenu({
  projectId,
  boardHref,
  column,
  onAddCard,
}: {
  projectId: string;
  boardHref: string;
  column: {
    id: string;
    name: string;
    color: string;
    kind: string;
    onHoldEnabled: boolean;
  };
  onAddCard: () => void;
}) {
  const router = useRouter();
  const [state, rename, pending] = useActionState<CardState, FormData>(
    (prev, formData) => renameColumn(projectId, column.id, prev, formData),
    {},
  );

  return (
    <Popover
      label={`Menu for ${column.name}`}
      trigger={<MenuDots />}
      triggerClassName={cn(
        MENU_TRIGGER,
        "min-h-0 size-7 min-w-7 max-sm:size-11",
      )}
      panelClassName="right-0 w-64 origin-top-right p-1.5"
    >
      <button
        type="button"
        data-close
        onClick={onAddCard}
        className={MENU_ITEM}
      >
        <Plus aria-hidden className="absolute left-3 size-4" />
        Add a card
      </button>
      {column.kind === "column" && (
        <button
          type="button"
          data-close
          onClick={async () => {
            await setColumnHold(projectId, column.id, !column.onHoldEnabled);
            router.refresh();
          }}
          className={MENU_ITEM}
        >
          <Pause aria-hidden className="absolute left-3 size-4" />
          {column.onHoldEnabled ? "Turn off On hold" : "Turn on On hold"}
        </button>
      )}
      <MenuDivider />
      <div
        role="group"
        aria-label="Column colour"
        className="flex flex-wrap gap-2 p-2"
      >
        {COLUMN_COLORS.map((c) => (
          <form
            key={c.id}
            action={async () => {
              await setColumnColor(projectId, column.id, c.id);
              router.refresh();
            }}
          >
            <button
              type="submit"
              aria-label={c.name}
              aria-pressed={column.color === c.id}
              title={c.name}
              className={cn(
                "flex size-7 items-center justify-center rounded-full border border-foreground/30 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-9",
                c.swatch,
              )}
            >
              {column.color === c.id && (
                <Check aria-hidden className="size-3.5 text-foreground" />
              )}
            </button>
          </form>
        ))}
      </div>
      <MenuDivider />
      <form
        action={rename}
        // A new key after a saved rename shows the saved name; a refused one keeps what was typed.
        key={column.name}
        className="flex flex-col gap-2 p-2"
      >
        <label className="text-sm font-medium" htmlFor={`rename-${column.id}`}>
          Rename
        </label>
        <Input
          id={`rename-${column.id}`}
          name="name"
          required
          maxLength={COLUMN_NAME_MAX}
          autoComplete="off"
          defaultValue={column.name}
          className="h-11 sm:h-9"
        />
        {state.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="max-sm:h-11"
        >
          Save
        </Button>
      </form>
      {column.kind === "column" && (
        <>
          <MenuDivider />
          <DeleteItem
            label="Delete this column"
            question="Delete this column? Only an empty column can be deleted."
            onDelete={() => deleteColumn(projectId, column.id)}
            goTo={boardHref}
          />
        </>
      )}
    </Popover>
  );
}
