import { expect, test } from "vitest";
import { fitWithin } from "@/lib/thumbnail";

test("big images scale down to 480 on the longest side, small ones stay", () => {
  expect(fitWithin(4000, 3000)).toEqual({ width: 480, height: 360 });
  expect(fitWithin(3000, 4000)).toEqual({ width: 360, height: 480 });
  expect(fitWithin(300, 200)).toEqual({ width: 300, height: 200 });
  expect(fitWithin(10000, 1)).toEqual({ width: 480, height: 1 }); // never 0
});
