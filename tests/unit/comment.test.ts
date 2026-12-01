import { expect, test } from "vitest";
import { COMMENT_MAX, parseComment } from "@/lib/comment";

test("a comment is trimmed, and empty or huge ones are refused", () => {
  expect(parseComment("  xin chào \n")).toEqual({ body: "xin chào" });
  expect(parseComment("   ")).toHaveProperty("error");
  expect(parseComment(null)).toHaveProperty("error");
  expect(parseComment("a".repeat(COMMENT_MAX))).toHaveProperty("body");
  expect(parseComment("a".repeat(COMMENT_MAX + 1))).toHaveProperty("error");
});
