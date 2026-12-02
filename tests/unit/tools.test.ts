import { expect, test } from "vitest";
import { formatDay, formatTime } from "@/lib/format";
import { isToolKind, TOOLS, toolById } from "@/lib/tools";

test("only known tool ids are accepted", () => {
  for (const t of TOOLS) expect(isToolKind(t.id)).toBe(true);
  expect(isToolKind("card-table")).toBe(false);
  expect(isToolKind("")).toBe(false);
  expect(isToolKind(undefined)).toBe(false);
  expect(isToolKind("todos; drop table projects")).toBe(false);
});

test("a stored id that no longer exists is dropped, not crashed on", () => {
  expect(toolById("removed-tool")).toBeUndefined();
  expect(
    ["todos", "removed-tool"].flatMap((t) => toolById(t) ?? []),
  ).toHaveLength(1);
});

test("dates show in Vietnam time, whatever the server zone", () => {
  const d = new Date("2026-11-29T20:30:00Z"); // 03:30 on the 30th in Vietnam
  expect(formatTime(d)).toBe("03:30");
  expect(formatDay(d)).toContain("30 November");
});

test("midnight shows as 00:05, not 24:05", () => {
  expect(formatTime(new Date("2026-11-29T17:05:00Z"))).toBe("00:05"); // 00:05 on the 30th in Vietnam
});
