import { describe, expect, it } from "vitest";
import { withoutAdd } from "@/components/clear-add-param";

describe("withoutAdd", () => {
  it("drops add and keeps the rest", () => {
    expect(withoutAdd("/p/files/t", "?add=1")).toBe("/p/files/t");
    expect(
      withoutAdd("/p/schedule/t", "?view=calendar&add=1&from=2026-12-01", "#x"),
    ).toBe("/p/schedule/t?view=calendar&from=2026-12-01#x");
  });
});
