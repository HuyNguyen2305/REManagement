import { expect, test } from "vitest";
import {
  byColumnOrder,
  DEFAULT_COLUMNS,
  isColumnColor,
  placeAt,
} from "@/lib/cards";
import {
  parseCardInput,
  parseCardTitle,
  parseColumnName,
  parseStepInput,
} from "@/server/cards/validate";

test("placeAt puts an id at an index counted without it, clamped", () => {
  expect(placeAt(["a", "b", "c"], "a", 2)).toEqual(["b", "c", "a"]);
  expect(placeAt(["a", "b", "c"], "c", 0)).toEqual(["c", "a", "b"]);
  expect(placeAt(["a", "b"], "z", 99)).toEqual(["a", "b", "z"]);
  expect(placeAt(["a", "b"], "b", -5)).toEqual(["b", "a"]);
});

test("a position that is not a number puts the card last", () => {
  expect(placeAt(["a", "b"], "z", Number.NaN)).toEqual(["a", "b", "z"]);
  expect(placeAt(["a", "b"], "a", Infinity)).toEqual(["b", "a"]);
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

const form = (o: Record<string, string>, who: string[] = []) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  for (const id of who) f.append("assignee", id);
  return f;
};

test("the card form cleans notes, checks the day and keeps only real ids", () => {
  const id = crypto.randomUUID();
  const r = parseCardInput(
    form(
      {
        title: " Đèn  sảnh ",
        notes: "<p>Hi<script>x()</script></p>",
        dueOn: "2026-12-24",
      },
      [id, id, "nope"],
    ),
  );
  expect(r).toEqual({
    title: "Đèn sảnh",
    notes: "<p>Hi</p>",
    dueOn: "2026-12-24",
    assigneeIds: [id],
  });
  expect(
    parseCardInput(form({ title: "a", dueOn: "2026-02-31" })),
  ).toHaveProperty("error");
  expect(parseCardInput(form({ title: "" }))).toHaveProperty("error");
  expect(parseCardInput(form({ title: "a", notes: "<p></p>" }))).toMatchObject({
    notes: "",
  });
});

test("a subtask needs a title; person and day are optional but checked", () => {
  expect(parseStepInput(form({ title: "Đo" }))).toEqual({
    title: "Đo",
    assigneeId: null,
    dueOn: null,
  });
  expect(parseStepInput(form({ title: " " }))).toHaveProperty("error");
  expect(parseStepInput(form({ title: "a", assignee: "x" }))).toHaveProperty(
    "error",
  );
  expect(
    parseStepInput(form({ title: "a", dueOn: "2026-13-01" })),
  ).toHaveProperty("error");
});
