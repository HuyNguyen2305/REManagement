import { expect, test } from "vitest";
import { EMOJI_GROUPS, insertAt } from "@/lib/emoji";

test("an emoji goes at the cursor, over a selection, or at the end, and the caret lands after it", () => {
  expect(insertAt("Chào bạn", 4, 4, "👍")).toEqual({
    value: "Chào👍 bạn",
    caret: 6,
  });
  expect(insertAt("abcdef", 1, 4, "🔥")).toEqual({ value: "a🔥ef", caret: 3 });
  expect(insertAt("hi", 2, 2, "✅")).toEqual({ value: "hi✅", caret: 3 });
});

test("nothing is inserted when it would go over the box limit", () => {
  expect(insertAt("abc", 3, 3, "👍", 4)).toBeNull(); // 👍 is 2 units: 5 > 4
  expect(insertAt("abc", 3, 3, "👍", 5)).not.toBeNull();
  expect(insertAt("abcd", 0, 4, "👍", 4)).not.toBeNull(); // replacing a selection frees room
});

test("the emoji list has groups, no empty group and no duplicate", () => {
  const all = EMOJI_GROUPS.flatMap((g) => [...g.emojis]);
  expect(EMOJI_GROUPS.every((g) => g.emojis.length > 0)).toBe(true);
  expect(new Set(all).size).toBe(all.length);
});
