"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { placeAt, slotIndex } from "@/lib/cards";
import { cn } from "@/lib/utils";
import { moveTool } from "@/server/projects/tools";

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const HOLD_MS = 350; // a finger must rest this long before a card lifts (a quicker swipe scrolls the page)
const still = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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

  // Slide whatever changed place to its new spot, only while dragging. Positions come from the grid's own layout
  // (offsetLeft/Top), so neither scrolling nor a slide in progress looks like a move.
  useLayoutEffect(() => {
    const next = new Map<string, { left: number; top: number }>();
    const animate = dragging.current && !still();
    grid.current?.querySelectorAll<HTMLElement>("[data-tool]").forEach((el) => {
      const id = el.dataset.tool!;
      const r = { left: el.offsetLeft, top: el.offsetTop };
      next.set(id, r);
      const was = spots.current.get(id);
      if (animate && was && (was.left !== r.left || was.top !== r.top))
        el.animate(
          [
            {
              transform: `translate(${was.left - r.left}px, ${was.top - r.top}px)`,
            },
            { transform: "none" },
          ],
          { duration: 180, easing: EASE },
        );
    });
    spots.current = next;
  });

  function begin(e: React.PointerEvent<HTMLElement>, id: string) {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button, input"))
      return;
    const el = e.currentTarget;
    const touch = e.pointerType === "touch";
    const from = { x: e.clientX, y: e.clientY };
    const at = { ...from };
    const origin = order.indexOf(id);
    const first = order;
    let target = origin;
    let box = el.getBoundingClientRect();
    let ghost: HTMLElement | null = null;
    let lastMove = "";
    let timer = 0;
    let frame = 0;
    touching.current = touch;

    const over = () => {
      const g = grid.current;
      if (!g) return;
      const o = g.getBoundingClientRect();
      const others = Array.from(g.querySelectorAll<HTMLElement>("[data-tool]"))
        .filter((c) => c.dataset.tool !== id)
        .map((c) => ({
          left: o.left + c.offsetLeft,
          top: o.top + c.offsetTop,
          width: c.offsetWidth,
          height: c.offsetHeight,
        }));
      const row = getComputedStyle(g).gridTemplateColumns.split(" ").length > 1;
      const index = slotIndex(others, at, row);
      if (index === target) return;
      target = index;
      setOrder((cur) => placeAt(cur, id, index));
    };

    // Near the top or bottom edge the page scrolls by itself, so a card can be carried a long way.
    const scroll = () => {
      const by = at.y < 70 ? -14 : at.y > window.innerHeight - 70 ? 14 : 0;
      if (by) {
        window.scrollBy(0, by);
        over();
      }
      frame = requestAnimationFrame(scroll);
    };

    const lift = () => {
      box = el.getBoundingClientRect();
      ghost = el.cloneNode(true) as HTMLElement;
      ghost.removeAttribute("data-tool");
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
        cursor: "grabbing",
      });
      document.body.append(ghost);
      document.body.style.userSelect = "none";
      dragging.current = true;
      setDragId(id);
      if (touch) navigator.vibrate?.(12);
      frame = requestAnimationFrame(scroll);
    };

    const drawGhost = () => {
      lastMove = `translate(${at.x - from.x}px, ${at.y - from.y}px) rotate(1.5deg)`;
      if (ghost) ghost.style.transform = lastMove;
    };

    const move = (ev: PointerEvent) => {
      at.x = ev.clientX;
      at.y = ev.clientY;
      const far = Math.hypot(at.x - from.x, at.y - from.y);
      if (!ghost) {
        if (touch) {
          if (far > 8) stop(); // the finger is scrolling the page, not holding
          return;
        }
        if (far < 5) return;
        lift();
      }
      drawGhost();
      over();
    };

    // While a finger holds a lifted card the page must not scroll under it.
    const hold = (ev: TouchEvent) => ghost && ev.preventDefault();

    const stop = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      touching.current = false;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("touchmove", hold);
      off.current = null;
    };
    const end = () => {
      ghost?.remove();
      ghost = null;
      document.body.style.userSelect = "";
      dragging.current = false;
      setDragId(null);
    };
    const cancel = () => {
      const had = ghost;
      stop();
      if (!had) return;
      setOrder(first);
      end();
    };
    const key = (ev: KeyboardEvent) => ev.key === "Escape" && cancel();
    const up = () => {
      const g = ghost;
      stop();
      if (!g) return;
      // The click that ends a drag must not open the tool.
      const swallow = (ev: Event) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(
        () => window.removeEventListener("click", swallow, { capture: true }),
        0,
      );
      const spot = grid.current
        ?.querySelector<HTMLElement>(`[data-tool="${id}"]`)
        ?.getBoundingClientRect();
      const anim = g.animate(
        [
          { transform: lastMove },
          {
            transform: spot
              ? `translate(${spot.left - box.left}px, ${spot.top - box.top}px)`
              : lastMove,
          },
        ],
        { duration: still() ? 0 : 180, easing: EASE, fill: "forwards" },
      );
      anim.onfinish = end;
      anim.oncancel = end;
      if (target === origin) return;
      start(async () => {
        const r = await moveTool(projectId, id, target);
        if (r.error) {
          setOrder(first);
          setError(r.error);
        } else setError("");
      });
    };

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    if (touch) {
      window.addEventListener("touchmove", hold, { passive: false });
      timer = window.setTimeout(lift, HOLD_MS);
    }
    off.current = () => {
      cancel();
    };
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
