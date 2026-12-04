import { describe, expect, test } from "vitest";
import {
  isReactionEmoji,
  isReactionType,
  QUICK_EMOJIS,
  REACTION_TYPES,
} from "@/lib/reactions";

describe("reactions rules", () => {
  test("every quick emoji and picker emoji is allowed; other text is not", () => {
    for (const e of QUICK_EMOJIS) expect(isReactionEmoji(e)).toBe(true);
    expect(isReactionEmoji("🔥")).toBe(true);
    expect(QUICK_EMOJIS).toContain("🚀"); // Basecamp's rocket is an emoji boost
    for (const bad of ["", "hi", "👍👍", "<b>", 5, null, undefined])
      expect(isReactionEmoji(bad)).toBe(false);
  });

  test("only known kinds of thing can be boosted", () => {
    for (const t of REACTION_TYPES) expect(isReactionType(t)).toBe(true);
    for (const bad of ["users", "files; drop table", "", 3, undefined])
      expect(isReactionType(bad)).toBe(false);
  });
});
