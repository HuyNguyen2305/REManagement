import { expect, test } from "vitest";
import { cn } from "@/lib/utils";

test("cn merges classes and lets later Tailwind classes win", () => {
  expect(cn("p-2", false && "hidden", "p-4")).toBe("p-4");
});

test("shortName keeps the first word and the last initial", async () => {
  const { shortName } = await import("@/lib/format");
  expect(shortName("Nguyễn Văn An")).toBe("Nguyễn A.");
  expect(shortName("An")).toBe("An");
  expect(shortName("  ")).toBe("");
});

test("formatDue shows a calendar day without shifting it", async () => {
  const { formatDue } = await import("@/lib/format");
  expect(formatDue("2026-11-13")).toBe("Fri 13 Nov");
});
