import { expect, test } from "vitest";
import {
  cleanFilename,
  keyBelongsToProject,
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

test("keys live under their project and only that project", () => {
  const key = uploadKey(P, "abc");
  expect(key).toBe(`projects/${P}/abc`);
  expect(keyBelongsToProject(key, P)).toBe(true);
  expect(keyBelongsToProject(key, "22222222-2222-4222-8222-222222222222")).toBe(
    false,
  );
  expect(keyBelongsToProject(`projects/${P}/../other/x`, P)).toBe(false);
  expect(keyBelongsToProject("other/x", P)).toBe(false);
});
