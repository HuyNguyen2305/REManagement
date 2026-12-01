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

test("todayDay is a plain day that My Tasks can compare with due dates", async () => {
  const { todayDay } = await import("@/lib/format");
  const day = todayDay();
  expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const tomorrowUtc = new Date(Date.now() + 86_400_000)
    .toISOString()
    .slice(0, 10);
  expect(day <= tomorrowUtc).toBe(true);
  expect("2026-11-30" < "2026-12-01").toBe(true); // the overdue rule is a string compare
});
