import { slotAt, type Box } from "@/lib/cards";

export const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
export const still = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const HOLD_MS = 350; // a finger must rest this long before an item lifts (a quicker swipe scrolls the page)
const EDGE = 40; // px from the top or bottom of the screen where the page starts to scroll by itself

export type DragSpec = {
  el: HTMLElement; // what is dragged; its copy follows the pointer
  slots: Box[]; // every sibling's box in document coordinates, in order, el's own included, frozen now
  origin: number; // el's index in `slots`
  spot: () => DOMRect | undefined; // where el is drawn now (the copy settles there on drop)
  onLift?: () => void;
  onOver: (index: number) => void; // the slot under the pointer changed
  onDrop: (index: number) => void; // dropped on another slot than it started in
  onCancel: () => void; // Escape, or the browser took the pointer: put everything back
  onEnd?: () => void; // the copy is gone
  dress?: (copy: HTMLElement) => void; // last touches to the copy (it is a clone of el)
};

// One drag-to-reorder gesture, shared by the home cards and the Timeline rows. A mouse or pen lifts after 5px; a finger lifts
// after a short hold (then the page stops scrolling). Slots are matched against a layout frozen at the start, so a reorder
// cannot change what the pointer is over (no flip-flopping). Returns a function that cancels it (for unmounting).
export function startDrag(
  e: { pointerType: string; clientX: number; clientY: number },
  spec: DragSpec,
) {
  const touch = e.pointerType === "touch";
  const from = { x: e.clientX, y: e.clientY };
  const at = { ...from };
  let target = spec.origin;
  let box = spec.el.getBoundingClientRect();
  let ghost: HTMLElement | null = null;
  let lastMove = "";
  let timer = 0;
  let frame = 0;

  // Once a frame: the copy follows the pointer, the slot is re-checked, and near the top or bottom edge the page scrolls by
  // itself (faster the closer to the edge; the bottom bar is not part of the page).
  const tick = () => {
    if (ghost) ghost.style.transform = lastMove;
    const top = EDGE - at.y;
    const bottom = at.y - (window.innerHeight - 56 - EDGE);
    const by = top > 0 ? -top : bottom > 0 ? bottom : 0;
    if (by) window.scrollBy(0, Math.round((Math.min(by, EDGE) / EDGE) * 10));
    const index = slotAt(spec.slots, {
      x: at.x + window.scrollX,
      y: at.y + window.scrollY,
    });
    if (index !== target) {
      target = index;
      spec.onOver(index);
    }
    frame = requestAnimationFrame(tick);
  };

  const lift = () => {
    box = spec.el.getBoundingClientRect();
    ghost = spec.el.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("data-tool");
    ghost.removeAttribute("data-row");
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
      willChange: "transform",
    });
    spec.dress?.(ghost);
    document.body.append(ghost);
    document.body.style.userSelect = "none";
    if (touch) navigator.vibrate?.(12);
    spec.onLift?.();
    frame = requestAnimationFrame(tick);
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
    lastMove = `translate(${at.x - from.x}px, ${at.y - from.y}px) rotate(1.5deg)`;
  };

  // While a finger holds a lifted item the page must not scroll under it.
  const hold = (ev: TouchEvent) => ghost && ev.preventDefault();

  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", key);
    window.removeEventListener("touchmove", hold);
  };
  const end = () => {
    ghost?.remove();
    ghost = null;
    document.body.style.userSelect = "";
    spec.onEnd?.();
  };
  const cancel = () => {
    const had = ghost;
    stop();
    if (!had) return;
    spec.onCancel();
    end();
  };
  const key = (ev: KeyboardEvent) => ev.key === "Escape" && cancel();
  const up = () => {
    const g = ghost;
    stop();
    if (!g) return;
    // The click that ends a drag must not open what was dragged.
    const swallow = (ev: Event) => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    window.addEventListener("click", swallow, { capture: true, once: true });
    setTimeout(
      () => window.removeEventListener("click", swallow, { capture: true }),
      0,
    );
    const spot = spec.spot();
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
    if (target !== spec.origin) spec.onDrop(target);
  };

  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", cancel);
  window.addEventListener("keydown", key);
  if (touch) {
    window.addEventListener("touchmove", hold, { passive: false });
    timer = window.setTimeout(lift, HOLD_MS);
  }
  return cancel;
}

type Spots = Map<string, { left: number; top: number }>;

// Where each element matching `selector` sits in its parent's own layout (offsetLeft/Top): scrolling, or a slide in progress,
// does not change it. Elements are named by their `data-<attr>`.
export function measureSpots(root: HTMLElement | null, attr: string) {
  const next: Spots = new Map();
  root?.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((el) => {
    next.set(el.dataset[attr]!, { left: el.offsetLeft, top: el.offsetTop });
  });
  return next;
}

// Slide whatever moved since `before` to its new spot (FLIP). Returns the new spots.
export function slide(root: HTMLElement | null, attr: string, before: Spots) {
  const next = measureSpots(root, attr);
  if (!still())
    root?.querySelectorAll<HTMLElement>(`[data-${attr}]`).forEach((el) => {
      const was = before.get(el.dataset[attr]!);
      const r = next.get(el.dataset[attr]!)!;
      if (was && (was.left !== r.left || was.top !== r.top))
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
  return next;
}
