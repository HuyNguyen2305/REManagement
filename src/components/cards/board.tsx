"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Fragment, useState, useTransition } from "react";
import { AddCardDialog } from "@/components/cards/add-card-dialog";
import { Avatar } from "@/components/avatar";
import { FilterBox } from "@/components/files/filter-box";
import { Button } from "@/components/ui/button";
import { AddColumnDialog } from "@/components/cards/add-column-dialog";
import { CardMoveMenu } from "@/components/cards/move-menu";
import { ColumnMenu } from "@/components/cards/column-menu";
import { columnColor } from "@/lib/cards";
import { formatDue, formatShortDate, shortName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { moveCard, moveColumn } from "@/server/cards/actions";
import type { BoardColumn } from "@/server/cards/queries";

type Drag = { type: "card" | "column"; id: string } | null;

// True when the pointer is in the lower (or right) half of the element it is over.
function inSecondHalf(e: React.DragEvent, vertical: boolean) {
  const r = e.currentTarget.getBoundingClientRect();
  return vertical
    ? e.clientY > r.top + r.height / 2
    : e.clientX > r.left + r.width / 2;
}

// The board: Triage across the top, then the columns side by side. Cards and the columns people added are dragged with the
// browser's own drag and drop (desktop); every card also has a "Move to…" menu, which is what works on a phone and by keyboard.
// shortcut: no live drag preview of the new order (the drop line shows it); a refresh after the drop shows the saved order.
export function Board({
  projectId,
  toolId,
  columns,
  addOpen = false,
}: {
  projectId: string;
  toolId: string;
  columns: BoardColumn[];
  addOpen?: boolean; // a project card's "Add a card" link opens the board with the dialog open
}) {
  const router = useRouter();
  const [drag, setDrag] = useState<Drag>(null);
  const [over, setOver] = useState<string | null>(null); // "card:<id>:before|after" or "column:<id>:before|after" or "end:<columnId>"
  const [adding, setAdding] = useState<{ open: boolean; columnId: string }>({
    open: addOpen,
    columnId: columns[0]?.id ?? "",
  });
  const [error, setError] = useState("");
  const [, start] = useTransition();

  const triage = columns.filter((c) => c.kind === "triage");
  const notNow = columns.find((c) => c.kind === "not_now");
  const done = columns.find((c) => c.kind === "done");
  const added = columns.filter((c) => c.kind === "column");
  const pick = columns.map((c) => ({ id: c.id, name: c.name }));
  const boardHref = `/projects/${projectId}/cards/${toolId}`;

  const finish = (result: { error?: string }) => {
    setError(result.error ?? "");
    router.refresh();
  };
  const clear = () => {
    setDrag(null);
    setOver(null);
  };

  function dropCard(columnId: string, index: number) {
    if (drag?.type !== "card") return;
    const id = drag.id;
    clear();
    start(async () => finish(await moveCard(projectId, id, columnId, index)));
  }

  function dropColumn(targetId: string, after: boolean) {
    if (drag?.type !== "column" || drag.id === targetId) return clear();
    const id = drag.id;
    const ids = added.map((c) => c.id).filter((x) => x !== id);
    const at = ids.indexOf(targetId) + (after ? 1 : 0);
    clear();
    start(async () => finish(await moveColumn(projectId, id, at)));
  }

  // Not now and Done: a narrow strip at the right edge. A card dropped on it goes to the end; a click opens its page.
  function renderRail(c: BoardColumn) {
    const look = columnColor(c.color);
    return (
      <section
        key={c.id}
        aria-label={c.name}
        onDragOver={(e) => {
          if (drag?.type !== "card") return;
          e.preventDefault();
          setOver(`end:${c.id}`);
        }}
        onDragLeave={() => setOver(null)}
        onDrop={(e) => {
          e.preventDefault();
          dropCard(c.id, c.cards.length);
        }}
        className={cn(
          "overflow-hidden rounded-lg border",
          look.tint,
          over === `end:${c.id}` && "ring-2 ring-primary/40",
        )}
      >
        <span aria-hidden className={cn("block h-1", look.bar)} />
        <Link
          href={`${boardHref}/col/${c.id}`}
          aria-label={`${c.name}, ${c.cards.length} cards`}
          className="flex h-full min-h-24 flex-col items-center gap-3 px-1 py-3 text-sm font-semibold outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-0 max-sm:flex-row max-sm:justify-center"
        >
          <span className="font-normal text-muted-foreground">
            {c.cards.length}
          </span>
          <span className="sm:[writing-mode:vertical-rl]">{c.name}</span>
        </Link>
      </section>
    );
  }

  function renderColumn(c: BoardColumn, row: boolean) {
    const look = columnColor(c.color);
    const draggable = c.kind === "column";
    const key = `column:${c.id}`;
    return (
      <section
        key={c.id}
        aria-label={c.name}
        draggable={draggable}
        onDragStart={(e) => {
          if (!draggable || (e.target as HTMLElement).closest("[data-card]"))
            return;
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", c.id);
          setDrag({ type: "column", id: c.id });
        }}
        onDragEnd={clear}
        onDragOver={(e) => {
          if (!drag) return;
          e.preventDefault();
          if (drag.type === "column" && draggable)
            setOver(`${key}:${inSecondHalf(e, false) ? "after" : "before"}`);
          else if (drag.type === "card") setOver(`end:${c.id}`);
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (drag?.type === "column" && draggable)
            dropColumn(c.id, inSecondHalf(e, false));
          else if (drag?.type === "card") dropCard(c.id, c.cards.length);
        }}
        className={cn(
          "group/col flex flex-col gap-2 overflow-hidden rounded-lg border pb-2",
          look.tint,
          row ? "w-full" : "min-w-64 flex-1 basis-0 max-sm:min-w-[85vw]",
          drag?.id === c.id && "opacity-50",
          over?.startsWith(`${key}:before`) &&
            "outline-2 outline-primary -outline-offset-2",
          over === `end:${c.id}` && "ring-2 ring-primary/40",
        )}
      >
        <span aria-hidden className={cn("block h-1 shrink-0", look.bar)} />
        <header
          className={cn(
            "flex items-center justify-between gap-2 px-3",
            draggable && "cursor-grab active:cursor-grabbing",
          )}
        >
          <h2 className="min-w-0 truncate text-sm font-semibold">
            {c.name}{" "}
            <span className="font-normal text-muted-foreground">
              ({c.cards.length})
            </span>
          </h2>
          <ColumnMenu
            projectId={projectId}
            boardHref={boardHref}
            column={c}
            onAddCard={() => setAdding({ open: true, columnId: c.id })}
          />
        </header>
        <ul
          className={cn(
            "flex gap-2 px-2",
            row ? "flex-row flex-wrap" : "min-h-16 flex-col",
          )}
        >
          {c.cards.length === 0 && !row && (
            <li
              aria-hidden
              className="h-14 rounded-md border border-dashed border-foreground/20"
            />
          )}
          {c.cards.map((card, i) => (
            <Fragment key={card.id}>
              {c.onHoldEnabled &&
                card.onHold &&
                !c.cards[i - 1]?.onHold &&
                !row && (
                  <li
                    aria-label="On hold"
                    className="flex items-center gap-2 text-[0.65rem] font-semibold tracking-wide text-muted-foreground uppercase before:h-px before:flex-1 before:bg-foreground/20 after:h-px after:flex-1 after:bg-foreground/20"
                  >
                    On hold
                  </li>
                )}
              <li
                data-card
                data-name={card.title}
                draggable
                onDragStart={(e) => {
                  e.stopPropagation();
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", card.id);
                  setDrag({ type: "card", id: card.id });
                }}
                onDragEnd={clear}
                onDragOver={(e) => {
                  if (drag?.type !== "card") return;
                  e.preventDefault();
                  e.stopPropagation();
                  setOver(
                    `card:${card.id}:${inSecondHalf(e, !row) ? "after" : "before"}`,
                  );
                }}
                onDrop={(e) => {
                  if (drag?.type !== "card") return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (drag.id === card.id) return clear();
                  const ids = c.cards
                    .map((x) => x.id)
                    .filter((x) => x !== drag.id);
                  dropCard(
                    c.id,
                    ids.indexOf(card.id) + (inSecondHalf(e, !row) ? 1 : 0),
                  );
                }}
                className={cn(
                  "group/card relative rounded-md border bg-card p-2.5 shadow-xs transition-[box-shadow,opacity] duration-150 hover:shadow-md motion-reduce:transition-none",
                  row && "w-60 max-sm:w-full",
                  drag?.id === card.id && "opacity-40",
                  over === `card:${card.id}:before` &&
                    "shadow-[0_-3px_0_0_var(--color-primary)]",
                  over === `card:${card.id}:after` &&
                    "shadow-[0_3px_0_0_var(--color-primary)]",
                )}
              >
                <Link
                  href={`${boardHref}/c/${card.id}`}
                  draggable={false}
                  className="block pr-7 text-sm font-medium break-words outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                >
                  {card.title}
                </Link>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  By {card.authorName} on{" "}
                  {formatShortDate(new Date(card.createdAt))}
                </p>
                {(card.assignees.length > 0 ||
                  card.dueOn ||
                  card.stepsTotal > 0 ||
                  card.comments > 0) && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {card.assignees.map((a) => (
                      <span
                        key={a.id}
                        title={a.name}
                        className="inline-flex items-center gap-1"
                      >
                        <Avatar
                          name={a.name}
                          className="size-4 text-[0.5rem]"
                        />
                        {card.assignees.length < 3 && shortName(a.name)}
                      </span>
                    ))}
                    {card.dueOn && <span>Due {formatDue(card.dueOn)}</span>}
                    {card.stepsTotal > 0 && (
                      <span>
                        {card.stepsDone}/{card.stepsTotal}
                      </span>
                    )}
                    {card.comments > 0 && (
                      <span
                        className="inline-flex items-center gap-1"
                        aria-label={`${card.comments} comments`}
                      >
                        <MessageCircle aria-hidden className="size-3" />
                        {card.comments}
                      </span>
                    )}
                  </p>
                )}
                <div className="absolute top-1 right-1 z-10 opacity-0 transition-opacity group-focus-within/card:opacity-100 group-hover/card:opacity-100 max-sm:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none">
                  <CardMoveMenu
                    projectId={projectId}
                    cardId={card.id}
                    title={card.title}
                    columns={pick}
                    currentId={c.id}
                  />
                </div>
              </li>
            </Fragment>
          ))}
        </ul>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={() =>
            setAdding({
              open: true,
              columnId: triage[0]?.id ?? columns[0]?.id ?? "",
            })
          }
          className="max-sm:h-11"
        >
          Add a card
        </Button>
        <FilterBox target="board-cards" label="Filter cards" />
      </div>
      <div
        id="board-cards"
        className="grid grid-cols-[minmax(0,1fr)_3rem] gap-x-3 gap-y-4 max-sm:grid-cols-1"
      >
        {triage.map((c) => renderColumn(c, true))}
        {notNow && renderRail(notNow)}
        <div className="-mx-1 flex min-h-[26rem] items-start gap-3 overflow-x-auto px-1 pb-3">
          {added.map((c) => renderColumn(c, false))}
          <AddColumnDialog projectId={projectId} toolId={toolId} />
        </div>
        {done && renderRail(done)}
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <AddCardDialog
        projectId={projectId}
        toolId={toolId}
        columns={pick}
        open={adding.open}
        columnId={adding.columnId}
        onClose={() => setAdding((a) => ({ ...a, open: false }))}
      />
    </div>
  );
}
