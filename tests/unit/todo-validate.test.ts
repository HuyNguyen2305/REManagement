import { expect, test } from "vitest";
import {
  isRealDay,
  NOTES_MAX,
  parseListInput,
  parseTodoInput,
  TITLE_MAX,
} from "@/server/todos/validate";

const form = (entries: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries))
    for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

test("a list needs a name; description is optional", () => {
  expect(
    parseListInput(form({ name: "  Phase  1 ", description: "" })),
  ).toEqual({ name: "Phase 1", description: null });
  expect(parseListInput(form({ name: "  " }))).toHaveProperty("error");
  expect(parseListInput(form({ name: "x".repeat(101) }))).toHaveProperty(
    "error",
  );
});

test("a to-do keeps Vietnamese, trims, and dedupes assignees", () => {
  const r = parseTodoInput(
    form({
      title: " Lắp đèn chùm ",
      notes: "ghi chú",
      dueOn: "2026-12-24",
      assignee: [A, B, A, "not-an-id"],
    }),
  );
  expect(r).toEqual({
    title: "Lắp đèn chùm",
    notes: "ghi chú",
    dueOn: "2026-12-24",
    assigneeIds: [A, B],
  });
});

test("a to-do refuses an empty or huge title, huge notes and a fake date", () => {
  expect(parseTodoInput(form({ title: " " }))).toHaveProperty("error");
  expect(
    parseTodoInput(form({ title: "x".repeat(TITLE_MAX + 1) })),
  ).toHaveProperty("error");
  expect(
    parseTodoInput(form({ title: "a", notes: "x".repeat(NOTES_MAX + 1) })),
  ).toHaveProperty("error");
  expect(
    parseTodoInput(form({ title: "a", dueOn: "2026-02-31" })),
  ).toHaveProperty("error");
  expect(parseTodoInput(form({ title: "a" }))).toMatchObject({ dueOn: null });
});

test("isRealDay catches impossible dates and leap days", () => {
  expect(isRealDay("2028-02-29")).toBe(true);
  expect(isRealDay("2027-02-29")).toBe(false);
  expect(isRealDay("2026-13-01")).toBe(false);
  expect(isRealDay("26-1-1")).toBe(false);
});
