// Card Table rules shared by the server and the board.

// The colours a column can have (Basecamp's swatches). Whole class names, so Tailwind sees them.
export const COLUMN_COLORS = [
  {
    id: "none",
    name: "No colour",
    bar: "bg-foreground/25",
    tint: "bg-muted/50",
    swatch: "bg-card",
  },
  {
    id: "yellow",
    name: "Yellow",
    bar: "bg-yellow-400",
    tint: "bg-yellow-50",
    swatch: "bg-yellow-400",
  },
  {
    id: "orange",
    name: "Orange",
    bar: "bg-orange-400",
    tint: "bg-orange-50",
    swatch: "bg-orange-400",
  },
  {
    id: "red",
    name: "Red",
    bar: "bg-red-400",
    tint: "bg-red-50",
    swatch: "bg-red-400",
  },
  {
    id: "pink",
    name: "Pink",
    bar: "bg-pink-400",
    tint: "bg-pink-50",
    swatch: "bg-pink-400",
  },
  {
    id: "purple",
    name: "Purple",
    bar: "bg-purple-400",
    tint: "bg-purple-50",
    swatch: "bg-purple-400",
  },
  {
    id: "blue",
    name: "Blue",
    bar: "bg-blue-400",
    tint: "bg-blue-50",
    swatch: "bg-blue-400",
  },
  {
    id: "green",
    name: "Green",
    bar: "bg-green-500",
    tint: "bg-green-50",
    swatch: "bg-green-500",
  },
  {
    id: "brown",
    name: "Brown",
    bar: "bg-amber-700",
    tint: "bg-amber-50",
    swatch: "bg-amber-700",
  },
] as const;

export type ColumnColor = (typeof COLUMN_COLORS)[number]["id"];

export const columnColor = (id: string) =>
  COLUMN_COLORS.find((c) => c.id === id) ?? COLUMN_COLORS[0];

export const isColumnColor = (v: unknown): v is ColumnColor =>
  COLUMN_COLORS.some((c) => c.id === v);

// "After the last card": the server clamps it to the end of the column.
export const END_OF_COLUMN = 1_000_000;

export type ColumnKind = "triage" | "column" | "not_now" | "done";

// What a new Card Table starts with. Triage is the top row, Not now and Done sit at the right edge; people add their own
// columns between, and rename or recolour any of them.
export const DEFAULT_COLUMNS = [
  { name: "Triage", kind: "triage", color: "none", position: 0 },
  { name: "Figuring it out", kind: "column", color: "purple", position: 0 },
  { name: "In progress", kind: "column", color: "orange", position: 1 },
  { name: "Not now", kind: "not_now", color: "none", position: 0 },
  { name: "Done", kind: "done", color: "green", position: 0 },
] as const;

const RANK: Record<ColumnKind, number> = {
  triage: 0,
  column: 1,
  not_now: 2,
  done: 3,
};

// Triage first, then the people's columns in their order, then Not now and Done.
export const byColumnOrder = (
  a: { kind: string; position: number },
  b: { kind: string; position: number },
) =>
  RANK[a.kind as ColumnKind] - RANK[b.kind as ColumnKind] ||
  a.position - b.position;

// `ids` with `id` taken out and put back at `index` (counted without it; too big or too small is clamped).
export function placeAt(ids: string[], id: string, index: number) {
  const rest = ids.filter((x) => x !== id);
  // A position that is not a number (the browser sends it) means "last", never "first".
  const at = Number.isFinite(index)
    ? Math.max(0, Math.min(rest.length, Math.trunc(index)))
    : rest.length;
  return [...rest.slice(0, at), id, ...rest.slice(at)];
}

// Live drag on the board: where a dragged card or column lands, worked out from the pointer. Pure, so it is tested without a browser.
export type Box = { left: number; top: number; width: number; height: number };
type Col = { id: string; kind: string; cards: { id: string }[] };

// The index among the other cards (those in `rects`, in order) where a card dropped at the pointer would go:
// next to the nearest card, before or after it by which half the pointer is in. `row` lays cards left to right.
export function slotIndex(
  rects: Box[],
  at: { x: number; y: number },
  row: boolean,
) {
  let best = -1;
  let bestDist = Infinity;
  rects.forEach((r, i) => {
    const d =
      (at.x - (r.left + r.width / 2)) ** 2 +
      (at.y - (r.top + r.height / 2)) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  if (best < 0) return 0;
  const r = rects[best];
  const after = row ? at.x > r.left + r.width / 2 : at.y > r.top + r.height / 2;
  return best + (after ? 1 : 0);
}

// Which slot a pointer is over, for a grid whose layout is frozen at the start of a drag (`slots`: each item's box in its
// original order, the dragged one included). The slot holding the pointer wins; in a gap or outside, the nearest one. Because
// the boxes never move while dragging, a reorder cannot change the answer for a still pointer (no flip-flopping).
export function slotAt(slots: Box[], at: { x: number; y: number }) {
  let best = 0;
  let bestDist = Infinity;
  slots.forEach((r, i) => {
    const dx = Math.max(r.left - at.x, 0, at.x - (r.left + r.width));
    const dy = Math.max(r.top - at.y, 0, at.y - (r.top + r.height));
    const d = dx * dx + dy * dy;
    if (d < bestDist) {
      bestDist = d;
      best = i;
    }
  });
  return best;
}

// The columns with one card moved to `index` of another (or the same) column. Returns the same array when nothing changes.
export function moveCardIn<C extends Col>(
  cols: C[],
  cardId: string,
  toId: string,
  index: number,
): C[] {
  const from = cols.find((c) => c.cards.some((x) => x.id === cardId));
  const to = cols.find((c) => c.id === toId);
  if (!from || !to) return cols;
  const card = from.cards.find((x) => x.id === cardId)!;
  const rest = (to === from ? from : to).cards.filter((x) => x.id !== cardId);
  const at = Math.max(0, Math.min(index, rest.length));
  if (from === to && from.cards[at]?.id === cardId) return cols;
  return cols.map((c) => {
    if (c === to) {
      const next = rest.slice();
      next.splice(at, 0, card);
      return { ...c, cards: next };
    }
    if (c === from)
      return { ...c, cards: c.cards.filter((x) => x.id !== cardId) };
    return c;
  });
}

// The columns people added, with one moved to `index` among the others; Triage, Not now and Done keep their places.
export function moveColumnIn<C extends Col>(
  cols: C[],
  columnId: string,
  index: number,
): C[] {
  const added = cols.filter((c) => c.kind === "column");
  const moving = added.find((c) => c.id === columnId);
  if (!moving) return cols;
  const next = added.filter((c) => c !== moving);
  next.splice(Math.max(0, Math.min(index, next.length)), 0, moving);
  if (next.every((c, i) => c === added[i])) return cols;
  let i = 0;
  return cols.map((c) => (c.kind === "column" ? next[i++] : c));
}

// Where a dragged card would be saved if released now. `over` is what the pointer is on: a column with its slot, a strip
// (Not now, Done: no `index`), or nothing. Over nothing it keeps the last column slot, but a strip is forgotten
// (the card never moved there on screen) and `spot`, the card's place on screen, is used instead.
export type Drop = { columnId: string; index: number };
export function dropTarget(
  last: Drop | null,
  over: { columnId: string; index?: number } | null,
  spot: Drop | null,
): Drop | null {
  if (over) return { columnId: over.columnId, index: over.index ?? Infinity };
  return last && last.index !== Infinity ? last : spot;
}
