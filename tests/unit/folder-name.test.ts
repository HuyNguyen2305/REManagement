import { expect, test } from "vitest";
import { parseFolderName } from "@/server/files/validate";

test("keeps Vietnamese, trims and collapses spaces, drops slashes", () => {
  expect(parseFolderName("  Bản   vẽ / đèn ")).toEqual({ name: "Bản vẽ đèn" });
});

test("empty and over-long names are refused", () => {
  expect(parseFolderName("  /  ")).toHaveProperty("error");
  expect(parseFolderName("a".repeat(101))).toHaveProperty("error");
  expect(parseFolderName("a".repeat(100))).toEqual({ name: "a".repeat(100) });
});
