"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import {
  Fragment,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { AddCardDialog } from "@/components/cards/add-card-dialog";
import { Avatar } from "@/components/avatar";
import { FilterBox } from "@/components/files/filter-box";
import { Button } from "@/components/ui/button";
import { AddColumnDialog } from "@/components/cards/add-column-dialog";
import { CardMoveMenu } from "@/components/cards/move-menu";
import { ColumnMenu } from "@/components/cards/column-menu";
import {
  columnColor,
  dropTarget,
  moveCardIn,
  moveColumnIn,
  slotIndex,
} from "@/lib/cards";
import { formatDue, formatShortDate, shortName } from "@/lib/format";
import { cn } from "@/lib/utils";
import { moveCard, moveColumn } from "@/server/cards/actions";
import type { BoardColumn } from "@/server/cards/queries";

type Drag = { type: "card" | "column"; id: string } | null;
type Target = { columnId: string; index: number };

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const still = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// The board: Triage across the top, then the columns side by side. With a mouse, a card or a column is lifted and the others
// slide aside to make room while it follows the pointer; the new order is saved on drop. Every card also has a "Move to…"
// menu, which is what works on a phone and by keyboard.
// shortcut: touch has no drag (use the menu) and the board does not scroll by itself while dragging; add both if the team asks.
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
  const [local, setLocal] = useState(columns); // what is drawn: the server's columns, reordered live while dragging
  // shortcut: a refresh that lands in the middle of a drag redraws the server's order; fine for five people, hold the refresh while dragging if it shows.
  const [seen, setSeen] = useState(columns);
  if (seen !== columns) {
    setSeen(columns);
    setLocal(columns);
  }
  const [drag, setDrag] = useState<Drag>(null);
  const [railOver, setRailOver] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ open: boolean; columnId: string }>({
    open: addOpen,
    columnId: columns[0]?.id ?? "",
  });
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const root = useRef<HTMLDivElement>(null);
  const live = useRef(local);
  const dragging = useRef(false);
  const rects = useRef(new Map<string, { left: number; top: number }>());

  const triage = local.filter((c) => c.kind === "triage");
  const notNow = local.find((c) => c.kind === "not_now");
  const done = local.find((c) => c.kind === "done");
  const added = local.filter((c) => c.kind === "column");
  const pick = local.map((c) => ({ id: c.id, name: c.name }));
  const boardHref = `/projects/${projectId}/cards/${toolId}`;

  const finish = (result: { error?: string }) => {
    setError(result.error ?? "");
    router.refresh();
  };

  // Slide whatever changed place to its new spot (FLIP), only while dragging.
  useLayoutEffect(() => {
    live.current = local;
    const next = new Map<string, { left: number; top: number }>();
    const animate = dragging.current && !still();
    // Positions are taken from the board's own corner, so scrolling the page does not look like a move.
    const o = root.current?.getBoundingClientRect() ?? { left: 0, top: 0 };
    root.current?.querySelectorAll<HTMLElement>("[data-flip]").forEach((el) => {
      const id = el.dataset.flip!;
      const b = el.getBoundingClientRect();
      const r = { left: b.left - o.left, top: b.top - o.top };
      next.set(id, r);
      const was = rects.current.get(id);
      if (
        animate &&
        was &&
        (Math.abs(was.left - r.left) > 1 || Math.abs(was.top - r.top) > 1)
      )
        el.animate(
          [
            {
              transform: `translate(${was.left - r.left}px, ${was.top - r.top}px)`,
            },
            { transform: "none" },
          ],
          { duration: 160, easing: EASE },
        );
    });
    rects.current = next;
  });

  // Start a drag on pointer down; it begins after 5px of movement, so a plain click still opens the card.
  function begin(
    e: React.PointerEvent,
    type: "card" | "column",
    id: string,
    el: HTMLElement,
  ) {
    if (e.button !== 0 || e.pointerType === "touch") return;
    if ((e.target as HTMLElement).closest("button")) return;
    const from = { x: e.clientX, y: e.clientY };
    const box = el.getBoundingClientRect();
    // Where the card is drawn now: a column and its place in it.
    const spotOf = (): Target | null => {
      for (const c of live.current) {
        const i = c.cards.findIndex((x) => x.id === id);
        if (i >= 0) return { columnId: c.id, index: i };
      }
      return null;
    };
    const origin: Target | null =
      type === "card"
        ? spotOf()
        : {
            columnId: id,
            index: live.current
              .filter((c) => c.kind === "column")
              .findIndex((c) => c.id === id),
          };
    let ghost: HTMLElement | null = null;
    let lastMove = "";
    let target: Target | null = null;

    const hit = (x: number, y: number) =>
      Array.from(
        root.current?.querySelectorAll<HTMLElement>("[data-col]") ?? [],
      ).find((s) => {
        const r = s.getBoundingClientRect();
        return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      });

    const over = (x: number, y: number) => {
      if (type === "card") {
        const section = hit(x, y);
        if (!section) {
          target = dropTarget(target, null, spotOf());
          setRailOver(null);
          return;
        }
        const columnId = section.dataset.col!;
        if (section.dataset.rail) {
          target = dropTarget(target, { columnId }, null);
          setRailOver(columnId);
          return;
        }
        setRailOver(null);
        const others = Array.from(
          section.querySelectorAll<HTMLElement>("[data-card]"),
        )
          .filter((c) => c.dataset.flip !== id)
          .map((c) => c.getBoundingClientRect());
        const index = slotIndex(others, { x, y }, !!section.dataset.row);
        target = dropTarget(target, { columnId, index }, null);
        setLocal((cur) => moveCardIn(cur, id, columnId, index));
      } else {
        const others = Array.from(
          root.current?.querySelectorAll<HTMLElement>("[data-col-move]") ?? [],
        ).filter((c) => c.dataset.col !== id);
        const index = others.filter((c) => {
          const r = c.getBoundingClientRect();
          return r.left + r.width / 2 < x;
        }).length;
        target = { columnId: id, index };
        setLocal((cur) => moveColumnIn(cur, id, index));
      }
    };

    const move = (ev: PointerEvent) => {
      if (!ghost) {
        if (Math.hypot(ev.clientX - from.x, ev.clientY - from.y) < 5) return;
        ghost = el.cloneNode(true) as HTMLElement;
        ghost.removeAttribute("data-flip");
        Object.assign(ghost.style, {
          position: "fixed",
          left: `${box.left}px`,
          top: `${box.top}px`,
          width: `${box.width}px`,
          height: `${box.height}px`,
          margin: "0",
          zIndex: "60",
          pointerEvents: "none",
          boxShadow: "0 12px 28px rgb(0 0 0 / 0.18)",
          transition: "none",
          cursor: "grabbing",
        });
        document.body.append(ghost);
        document.body.style.userSelect = "none";
        dragging.current = true;
        setDrag({ type, id });
      }
      lastMove = `translate(${ev.clientX - from.x}px, ${ev.clientY - from.y}px) rotate(1.5deg)`;
      ghost.style.transform = lastMove;
      over(ev.clientX, ev.clientY);
    };

    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
    };
    const end = () => {
      ghost?.remove();
      document.body.style.userSelect = "";
      dragging.current = false;
      setDrag(null);
      setRailOver(null);
    };
    const cancel = () => {
      stop();
      if (!ghost) return;
      setLocal(columns);
      end();
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") cancel();
    };
    const up = () => {
      stop();
      const g = ghost;
      if (!g) return;
      // The click that ends a drag must not open the card.
      const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(
        () => window.removeEventListener("click", swallow, { capture: true }),
        0,
      );

      const t = target;
      const railId =
        t &&
        live.current.find(
          (c) =>
            c.id === t.columnId && c.kind !== "column" && c.kind !== "triage",
        )?.id;
      let count = 0;
      if (type === "card" && t && railId) {
        count = live.current.find((c) => c.id === railId)?.cards.length ?? 0;
        setLocal((cur) => moveCardIn(cur, id, railId, count));
      }
      const spot = root.current
        ?.querySelector<HTMLElement>(`[data-flip="${id}"]`)
        ?.getBoundingClientRect();
      const ms = still() ? 0 : 160;
      const settle =
        railId || !spot
          ? [
              { transform: lastMove, opacity: 1 },
              { transform: `${lastMove} scale(0.95)`, opacity: 0 },
            ]
          : [
              { transform: lastMove },
              {
                transform: `translate(${spot.left - box.left}px, ${spot.top - box.top}px)`,
              },
            ];
      const anim = g.animate(settle, {
        duration: ms,
        easing: EASE,
        fill: "forwards",
      });
      anim.onfinish = end;
      anim.oncancel = end;

      if (!t || !origin) return;
      if (type === "card") {
        const index = railId ? count : t.index;
        if (t.columnId === origin.columnId && index === origin.index) return;
        start(async () =>
          finish(await moveCard(projectId, id, t.columnId, index)),
        );
      } else if (t.index !== origin.index) {
        start(async () => finish(await moveColumn(projectId, id, t.index)));
      }
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
  }

  // Not now and Done: a narrow strip at the right edge. A card dropped on it goes to the end; a click opens its page.
  function renderRail(c: BoardColumn) {
    const look = columnColor(c.color);
    return (
      <section
        key={c.id}
        aria-label={c.name}
        data-col={c.id}
        data-rail
        className={cn(
          "overflow-hidden rounded-lg border transition-shadow",
          look.tint,
          railOver === c.id && "ring-2 ring-primary/50",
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
    return (
      <section
        key={c.id}
        aria-label={c.name}
        data-col={c.id}
        data-flip={`col:${c.id}`}
        data-row={row ? "" : undefined}
        data-col-move={draggable ? "" : undefined}
        className={cn(
          "group/col flex flex-col gap-2 overflow-hidden rounded-lg border pb-2",
          look.tint,
          row ? "w-full" : "min-w-64 flex-1 basis-0 max-sm:min-w-[85vw]",
          drag?.type === "column" && drag.id === c.id && "opacity-50",
        )}
      >
        <span aria-hidden className={cn("block h-1 shrink-0", look.bar)} />
        <header
          onPointerDown={
            draggable
              ? (e) =>
                  begin(e, "column", c.id, e.currentTarget.closest("section")!)
              : undefined
          }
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
                data-flip={card.id}
                data-name={card.title}
                onPointerDown={(e) =>
                  begin(e, "card", card.id, e.currentTarget)
                }
                className={cn(
                  "group/card relative rounded-md border bg-card p-2.5 shadow-xs transition-[box-shadow,opacity] duration-150 hover:shadow-md motion-reduce:transition-none",
                  row && "w-60 max-sm:w-full",
                  drag?.type === "card" && drag.id === card.id && "opacity-40",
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
        ref={root}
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
