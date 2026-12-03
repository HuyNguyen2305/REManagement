import { describe, expect, it } from "vitest";
import {
  dropTarget,
  moveCardIn,
  moveColumnIn,
  slotAt,
  slotIndex,
} from "@/lib/cards";

const box = (left: number, top: number) => ({
  left,
  top,
  width: 100,
  height: 40,
});
const col = (id: string, kind: string, cards: string[]) => ({
  id,
  kind,
  cards: cards.map((c) => ({ id: c })),
});
const ids = (c: { cards: { id: string }[] }) => c.cards.map((x) => x.id);

describe("slotIndex", () => {
  it("is 0 in an empty column", () => {
    expect(slotIndex([], { x: 5, y: 5 }, false)).toBe(0);
  });
  it("goes before or after the nearest card by the pointer's half (column)", () => {
    const rects = [box(0, 0), box(0, 50), box(0, 100)];
    expect(slotIndex(rects, { x: 50, y: 55 }, false)).toBe(1);
    expect(slotIndex(rects, { x: 50, y: 80 }, false)).toBe(2);
    expect(slotIndex(rects, { x: 50, y: 400 }, false)).toBe(3);
  });
  it("uses left and right in a row", () => {
    const rects = [box(0, 0), box(110, 0)];
    expect(slotIndex(rects, { x: 20, y: 20 }, true)).toBe(0);
    expect(slotIndex(rects, { x: 200, y: 20 }, true)).toBe(2);
  });
});

describe("moveCardIn", () => {
  const cols = [col("a", "triage", ["1", "2"]), col("b", "column", ["3"])];
  it("moves a card to another column", () => {
    const out = moveCardIn(cols, "1", "b", 0);
    expect(out.map(ids)).toEqual([["2"], ["1", "3"]]);
    expect(cols.map(ids)).toEqual([["1", "2"], ["3"]]); // input untouched
  });
  it("reorders inside a column", () => {
    expect(ids(moveCardIn(cols, "1", "a", 1)[0])).toEqual(["2", "1"]);
  });
  it("returns the same array when the card is already there", () => {
    expect(moveCardIn(cols, "1", "a", 0)).toBe(cols);
  });
  it("clamps the index and ignores unknown ids", () => {
    expect(ids(moveCardIn(cols, "1", "b", 99)[1])).toEqual(["3", "1"]);
    expect(moveCardIn(cols, "x", "b", 0)).toBe(cols);
  });
});

describe("moveColumnIn", () => {
  const cols = [
    col("t", "triage", []),
    col("x", "column", []),
    col("y", "column", []),
    col("z", "column", []),
    col("d", "done", []),
  ];
  it("reorders only the added columns", () => {
    expect(moveColumnIn(cols, "z", 0).map((c) => c.id)).toEqual([
      "t",
      "z",
      "x",
      "y",
      "d",
    ]);
    expect(moveColumnIn(cols, "x", 2).map((c) => c.id)).toEqual([
      "t",
      "y",
      "z",
      "x",
      "d",
    ]);
  });
  it("returns the same array when nothing moves", () => {
    expect(moveColumnIn(cols, "x", 0)).toBe(cols);
    expect(moveColumnIn(cols, "t", 1)).toBe(cols);
  });
});

describe("dropTarget", () => {
  const spot = { columnId: "b", index: 1 };
  it("follows the column the pointer is over", () => {
    expect(dropTarget(null, { columnId: "a", index: 2 }, null)).toEqual({
      columnId: "a",
      index: 2,
    });
  });
  it("sends a card dropped on a strip to its end", () => {
    expect(dropTarget(null, { columnId: "done" }, null)).toEqual({
      columnId: "done",
      index: Infinity,
    });
  });
  it("keeps the last column slot over empty space", () => {
    const last = { columnId: "a", index: 0 };
    expect(dropTarget(last, null, spot)).toBe(last);
  });
  it("forgets a strip once the pointer leaves it (over a strip, then empty space)", () => {
    const onStrip = dropTarget(spot, { columnId: "done" }, null);
    expect(dropTarget(onStrip, null, spot)).toBe(spot);
  });
  it("saves nothing when the pointer was never over anything", () => {
    expect(dropTarget(null, null, null)).toBeNull();
  });
});

describe("slotAt (the home grid: a frozen layout with a double-width card)", () => {
  // Row 1: A (single), B (double). Row 2: C, D.
  const slots = [
    box(0, 0),
    { left: 100, top: 0, width: 200, height: 40 },
    box(0, 60),
    box(100, 60),
  ];
  it("the slot holding the pointer wins, even for the double-width card", () => {
    expect(slotAt(slots, { x: 50, y: 20 })).toBe(0);
    expect(slotAt(slots, { x: 140, y: 20 })).toBe(1);
    expect(slotAt(slots, { x: 280, y: 20 })).toBe(1);
    expect(slotAt(slots, { x: 150, y: 80 })).toBe(3);
  });
  it("in a gap or outside, the nearest slot wins (below the last row: the last one in that column)", () => {
    expect(slotAt(slots, { x: 50, y: 50 })).toBe(0); // the gap between A and C: a tie keeps the first
    expect(slotAt(slots, { x: 170, y: 200 })).toBe(3);
    expect(slotAt(slots, { x: -40, y: -40 })).toBe(0);
  });
  it("a still pointer always gets the same slot (no feedback from reordering)", () => {
    const at = { x: 130, y: 55 };
    expect(slotAt(slots, at)).toBe(slotAt(slots, at));
  });
});
