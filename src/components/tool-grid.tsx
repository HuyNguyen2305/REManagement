"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { placeAt } from "@/lib/cards";
import { measureSpots, slide, startDrag } from "@/lib/drag-sort";
import { cn } from "@/lib/utils";
import { moveTool } from "@/server/projects/tools";

type Item = { id: string; wide: boolean; node: React.ReactNode };

// The tool cards on the project home. Drag one to change its place: a mouse or pen lifts it after 5px; a finger lifts it after
// a short hold (then the page stops scrolling and the card follows the finger). The cards are drawn on the server and come in
// as ready nodes; this only keeps their order, slides the others aside (FLIP) and saves the new order on drop.
export function ToolGrid({
  projectId,
  items,
  children,
}: {
  projectId: string;
  items: Item[];
  children?: React.ReactNode;
}) {
  const ids = items.map((i) => i.id);
  const key = ids.join();
  const [order, setOrder] = useState(ids);
  const [seen, setSeen] = useState(key);
  if (seen !== key) {
    // The server sent a new list (a tool added or removed, or the saved order): start from it.
    setSeen(key);
    setOrder(ids);
  }
  const [dragId, setDragId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [, start] = useTransition();
  const grid = useRef<HTMLUListElement>(null);
  const dragging = useRef(false);
  const touching = useRef(false);
  const spots = useRef(new Map<string, { left: number; top: number }>());
  const off = useRef<(() => void) | null>(null);
  const byId = new Map(items.map((i) => [i.id, i]));

  useEffect(() => () => off.current?.(), []);

  // Slide the cards that changed place (only after a reorder made by a drag).
  useLayoutEffect(() => {
    spots.current = dragging.current
      ? slide(grid.current, "tool", spots.current)
      : measureSpots(grid.current, "tool");
  }, [order]);

  function begin(e: React.PointerEvent<HTMLElement>, id: string) {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button, input"))
      return;
    const el = e.currentTarget;
    const first = order;
    const g = grid.current!;
    const o = g.getBoundingClientRect();
    touching.current = e.pointerType === "touch";
    off.current = startDrag(e, {
      el,
      origin: first.indexOf(id),
      slots: Array.from(g.querySelectorAll<HTMLElement>("[data-tool]")).map(
        (c) => ({
          left: o.left + window.scrollX + c.offsetLeft,
          top: o.top + window.scrollY + c.offsetTop,
          width: c.offsetWidth,
          height: c.offsetHeight,
        }),
      ),
      spot: () =>
        g
          .querySelector<HTMLElement>(`[data-tool="${id}"]`)
          ?.getBoundingClientRect(),
      onLift: () => {
        spots.current = measureSpots(g, "tool");
        dragging.current = true;
        setDragId(id);
      },
      onOver: (index) => setOrder(placeAt(first, id, index)),
      onDrop: (index) =>
        start(async () => {
          const r = await moveTool(projectId, id, index);
          if (r.error) {
            setOrder(first);
            setError(r.error);
          } else setError("");
        }),
      onCancel: () => setOrder(first),
      onEnd: () => {
        dragging.current = false;
        touching.current = false;
        setDragId(null);
      },
    });
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <ul
        ref={grid}
        data-drag={dragId ? "" : undefined}
        className="relative grid grid-cols-1 items-start gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {order.map((id) => {
          const item = byId.get(id);
          return (
            item && (
              <li
                key={id}
                data-tool={id}
                onPointerDown={(e) => begin(e, id)}
                onDragStart={(e) => e.preventDefault()}
                onContextMenu={(e) => touching.current && e.preventDefault()}
                className={cn(
                  "min-w-0 select-none [-webkit-touch-callout:none]",
                  item.wide && "sm:col-span-2",
                  dragId === id && "opacity-40",
                )}
              >
                {item.node}
              </li>
            )
          );
        })}
        {children}
      </ul>
    </>
  );
}
