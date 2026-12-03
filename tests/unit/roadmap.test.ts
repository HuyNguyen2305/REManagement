import { expect, test } from "vitest";
import { chunk } from "@/lib/chunk";
import {
  isEffort,
  isStatus,
  progress,
  shift,
  statusShares,
  STATUSES,
} from "@/lib/roadmap";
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

test("dates stay in 2000 to 2100 so one typo cannot stretch the Timeline", () => {
  for (const day of ["0202-12-10", "2101-01-01", "1999-12-31"])
    expect(parseObjective(form({ title: "a", startOn: day }))).toHaveProperty(
      "error",
    );
  expect(
    parseObjective(form({ title: "a", endOn: "0202-12-10" })),
  ).toHaveProperty("error");
  for (const day of ["2000-01-01", "2100-12-31"])
    expect(
      parseObjective(form({ title: "a", startOn: day })),
    ).not.toHaveProperty("error");
});

test("shift moves one place and stops at the ends", () => {
  expect(shift(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
  expect(shift(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
  expect(shift(["a", "b", "c"], "a", "up")).toEqual(["a", "b", "c"]);
  expect(shift(["a", "b", "c"], "c", "down")).toEqual(["a", "b", "c"]);
});

test("chunk cuts a list into groups of at most the size", () => {
  expect(chunk([], 1000)).toEqual([]);
  expect(chunk(Array(1000).fill(0), 1000)).toHaveLength(1);
  expect(chunk(Array(2500).fill(0), 1000).map((g) => g.length)).toEqual([
    1000, 1000, 500,
  ]);
});

test("status shares list all five statuses and add up to 100", () => {
  const none = statusShares([]);
  expect(none.map((s) => s.id)).toEqual(STATUSES.map((s) => s.id));
  expect(none.every((s) => s.count === 0 && s.percent === 0)).toBe(true);

  const three = statusShares([
    { status: "done" },
    { status: "blocked" },
    { status: "on_track" },
  ]);
  expect(three.map((s) => s.percent).sort()).toEqual([0, 0, 33, 33, 34].sort());
  expect(three.reduce((n, s) => n + s.percent, 0)).toBe(100);

  const mixed = statusShares([
    { status: "on_track" },
    { status: "on_track" },
    { status: "at_risk" },
    { status: "done" },
  ]);
  expect(mixed.find((s) => s.id === "on_track")).toMatchObject({
    count: 2,
    percent: 50,
  });
  expect(mixed.find((s) => s.id === "blocked")).toMatchObject({
    count: 0,
    percent: 0,
  });
  expect(mixed.reduce((n, s) => n + s.percent, 0)).toBe(100);
});
