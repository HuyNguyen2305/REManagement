import { expect, test } from "vitest";
import { JOB_TITLE_MAX, parseProfile, PROFILE_NAME_MAX } from "@/lib/profile";

test("the name is one clean line in one Unicode form; the job title is optional", () => {
  // "e" + combining accent becomes the single letter, spaces and line breaks collapse
  expect(parseProfile("  Nguyễn   Văn\nAn ", " Lighting   designer ")).toEqual({
    name: "Nguyễn Văn An",
    jobTitle: "Lighting designer",
  });
  expect(parseProfile("An", "")).toEqual({ name: "An", jobTitle: null });
  expect(parseProfile("An", "   ")).toEqual({ name: "An", jobTitle: null });
  expect(parseProfile("An", null)).toEqual({ name: "An", jobTitle: null });
});

test("an empty name or an over-long name or title is refused", () => {
  for (const bad of [
    parseProfile("", "x"),
    parseProfile("   ", "x"),
    parseProfile(null, null),
    parseProfile("x".repeat(PROFILE_NAME_MAX + 1), ""),
    parseProfile("An", "x".repeat(JOB_TITLE_MAX + 1)),
  ])
    expect(bad).toHaveProperty("error");
  expect(
    parseProfile("x".repeat(PROFILE_NAME_MAX), "y".repeat(JOB_TITLE_MAX)),
  ).not.toHaveProperty("error");
});

test("invisible characters are removed, so a name of only those counts as empty", () => {
  expect(parseProfile("​​", "")).toHaveProperty("error");
  expect(parseProfile("An​ Bình", "​x")).toEqual({
    name: "An Bình",
    jobTitle: "x",
  });
});
