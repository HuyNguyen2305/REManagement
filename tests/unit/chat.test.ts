import { expect, test } from "vitest";
import { groupChat, type ChatLine } from "@/lib/chat";
import { CHAT_MAX, parseChatMessage, quoteText } from "@/server/chat/validate";

test("a message is trimmed, keeps its line breaks and Vietnamese letters, and is refused when empty or too long", () => {
  // "ệ" typed as e + two combining marks comes out as one letter.
  expect(parseChatMessage("  Xin chào\r\nbạn ệ ")).toEqual({
    body: "Xin chào\nbạn ệ",
  });
  expect(parseChatMessage("   \n ")).toHaveProperty("error");
  expect(parseChatMessage(undefined)).toHaveProperty("error");
  expect(parseChatMessage("x".repeat(CHAT_MAX))).toHaveProperty("body");
  expect(parseChatMessage("x".repeat(CHAT_MAX + 1))).toHaveProperty("error");
});

const line = (id: string, authorId: string, at: string): ChatLine => ({
  id,
  authorId,
  authorName: authorId,
  body: id,
  createdAt: new Date(at),
  editedAt: null,
  replyName: null,
  replyText: null,
  attachments: [],
});

test("one person in a row shares a header; another person, a long pause or a new day starts a new one", () => {
  const blocks = groupChat([
    line("1", "an", "2026-12-01T01:00:00Z"),
    line("2", "an", "2026-12-01T01:05:00Z"), // 5 minutes later: same header
    line("3", "binh", "2026-12-01T01:06:00Z"), // someone else
    line("4", "binh", "2026-12-01T01:30:00Z"), // 24 minutes later: new header
    line("5", "binh", "2026-12-01T20:00:00Z"), // 03:00 the next day in Vietnam: new day
  ]);
  expect(
    blocks.map((b) =>
      b.type === "day" ? "day" : b.lines.map((l) => l.id).join("+"),
    ),
  ).toEqual(["day", "1+2", "3", "4", "day", "5"]);
});

test("the day changes at midnight in Vietnam, not in UTC", () => {
  const blocks = groupChat([
    line("1", "an", "2026-12-01T16:50:00Z"), // 23:50 on the 1st in Vietnam
    line("2", "an", "2026-12-01T17:05:00Z"), // 00:05 on the 2nd
  ]);
  expect(blocks.map((b) => b.type)).toEqual(["day", "group", "day", "group"]);
});

test("a reply quotes one line of text, cut at 200 characters; only files is Attachment", () => {
  expect(quoteText("  xin \n chào  ")).toBe("xin chào");
  expect(quoteText("a".repeat(300))).toHaveLength(200);
  expect(quoteText("")).toBe("Attachment");
});
