import { expect, test } from "vitest";
import {
  cleanFilename,
  keyBelongsToProject,
  MAX_FILE_SIZE,
  PART_SIZE,
  splitParts,
  uploadKey,
} from "@/lib/upload-keys";

const P = "11111111-1111-4111-8111-111111111111";

test("Vietnamese filenames are kept", () => {
  expect(cleanFilename("Bản vẽ đèn — tầng 2.pdf")).toBe(
    "Bản vẽ đèn — tầng 2.pdf",
  );
});

test("paths, control characters and leading dots can't escape the folder", () => {
  expect(cleanFilename("../../etc/passwd")).toBe("etc passwd");
  expect(cleanFilename("a\\b/c\u0000d.txt")).toBe("a b c d.txt");
  expect(cleanFilename("...hidden")).toBe("hidden");
  expect(cleanFilename("   ")).toBe("file");
});

test("a very long name is shortened but keeps its extension", () => {
  const name = cleanFilename("x".repeat(500) + ".dwg");
  expect(name).toHaveLength(200);
  expect(name.endsWith(".dwg")).toBe(true);
});

test("parts: 40 MB is three parts, the last one shorter", () => {
  const size = 40 * 1024 * 1024;
  const parts = splitParts(size);
  expect(parts).toHaveLength(3);
  expect(parts[0]).toEqual({ start: 0, end: PART_SIZE });
  expect(parts[2]).toEqual({ start: 2 * PART_SIZE, end: size });
});

test("parts: tiny files are one part; the biggest file fits R2's 10,000 part limit", () => {
  expect(splitParts(1)).toEqual([{ start: 0, end: 1 }]);
  expect(splitParts(MAX_FILE_SIZE).length).toBeLessThanOrEqual(10_000);
});

test("keys live under their project and only that project", () => {
  const key = uploadKey(P, "abc", "plan.pdf");
  expect(key).toBe(`projects/${P}/abc/plan.pdf`);
  expect(keyBelongsToProject(key, P)).toBe(true);
  expect(keyBelongsToProject(key, "22222222-2222-4222-8222-222222222222")).toBe(
    false,
  );
  expect(keyBelongsToProject(`projects/${P}/../other/x`, P)).toBe(false);
  expect(keyBelongsToProject("other/x", P)).toBe(false);
});
