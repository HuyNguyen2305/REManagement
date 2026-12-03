import { expect, test } from "vitest";
import { isEffort, isStatus, progress, STATUSES } from "@/lib/roadmap";
import { parseKeyResult, parseObjective } from "@/server/roadmap/validate";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

test("five statuses, and efforts are S, M or L", () => {
  expect(STATUSES.map((s) => s.id)).toEqual([
    "not_started",
    "on_track",
    "at_risk",
    "blocked",
    "done",
  ]);
  expect(isStatus("done")).toBe(true);
  expect(isStatus("late")).toBe(false);
  expect(isEffort("M")).toBe(true);
  expect(isEffort("XL")).toBe(false);
});

test("progress counts done key results", () => {
  expect(progress([])).toEqual({ done: 0, total: 0, share: 0 });
  expect(
    progress([
      { status: "done" },
      { status: "at_risk" },
      { status: "done" },
      { status: "blocked" },
    ]),
  ).toEqual({ done: 2, total: 4, share: 0.5 });
});

test("an objective needs a title, a known status, real dates in order", () => {
  expect(parseObjective(form({ title: " " }))).toHaveProperty("error");
  expect(parseObjective(form({ title: "x".repeat(201) }))).toHaveProperty(
    "error",
  );
  expect(parseObjective(form({ title: "a", status: "late" }))).toHaveProperty(
    "error",
  );
  expect(
    parseObjective(form({ title: "a", startOn: "2026-02-31" })),
  ).toHaveProperty("error");
  expect(
    parseObjective(
      form({ title: "a", startOn: "2026-12-10", endOn: "2026-12-01" }),
    ),
  ).toHaveProperty("error");
  expect(parseObjective(form({ title: "a", owner: "nope" }))).toHaveProperty(
    "error",
  );
  expect(
    parseObjective(form({ title: "  Ra  mắt  đèn ", description: "Mô tả" })),
  ).toMatchObject({
    title: "Ra mắt đèn",
    status: "not_started",
    description: "Mô tả",
    ownerId: null,
    startOn: null,
    endOn: null,
  });
});

test("a key result takes an effort of S, M or L only", () => {
  expect(parseKeyResult(form({ title: "a", effort: "XL" }))).toHaveProperty(
    "error",
  );
  expect(parseKeyResult(form({ title: "a", effort: "L" }))).toMatchObject({
    effort: "L",
  });
  expect(parseKeyResult(form({ title: "a" }))).toMatchObject({ effort: null });
});
