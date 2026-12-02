import { expect, test } from "vitest";
import {
  byColumnOrder,
  DEFAULT_COLUMNS,
  isColumnColor,
  placeAt,
} from "@/lib/cards";
import { parseCardTitle, parseColumnName } from "@/server/cards/validate";

test("placeAt puts an id at an index counted without it, clamped", () => {
  expect(placeAt(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  expect(placeAt(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
  expect(placeAt(["a", "b"], "z", 99)).toEqual(["a", "b", "z"]);
  expect(placeAt(["a", "b"], "b", -5)).toEqual(["b", "a"]);
});

test("columns sort Triage, added columns by position, Not now, Done", () => {
  const cols = [...DEFAULT_COLUMNS].reverse().sort(byColumnOrder);
  expect(cols.map((c) => c.name)).toEqual([
    "Triage",
    "Figuring it out",
    "In progress",
    "Not now",
    "Done",
  ]);
});

test("colours and names are checked", () => {
  expect(isColumnColor("green")).toBe(true);
  expect(isColumnColor("teal")).toBe(false);
  expect(parseColumnName("  Đang   làm ")).toEqual({ name: "Đang làm" });
  expect(parseColumnName(" ")).toHaveProperty("error");
  expect(parseColumnName("x".repeat(41))).toHaveProperty("error");
  expect(parseCardTitle("x".repeat(201))).toHaveProperty("error");
  expect(parseCardTitle("Thiết kế đèn")).toEqual({ title: "Thiết kế đèn" });
});
