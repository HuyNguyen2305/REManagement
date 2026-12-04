import { expect, test } from "vitest";
import { bookmarkHref, isBookmarkKind } from "@/lib/bookmarks";

const at = { projectId: "p", toolId: "t", toolKind: "schedule", itemId: "i" };

test("each kind opens the page it was saved from", () => {
  expect(bookmarkHref("tool", at)).toBe("/projects/p/schedule/t");
  expect(bookmarkHref("doc", at)).toBe("/projects/p/files/t/d/i");
  expect(bookmarkHref("file", at)).toBe("/projects/p/files/t/f/i");
  expect(bookmarkHref("link", at)).toBe("/projects/p/files/t/l/i");
  expect(bookmarkHref("message", at)).toBe("/projects/p/messages/t/i");
  expect(bookmarkHref("event", at)).toBe("/projects/p/schedule/t/i");
  expect(bookmarkHref("todo", at)).toBe("/projects/p/todos/t/i");
  expect(bookmarkHref("card", at)).toBe("/projects/p/cards/t/c/i");
});

test("only the known kinds are accepted", () => {
  expect(isBookmarkKind("doc")).toBe(true);
  expect(isBookmarkKind("file")).toBe(true);
  expect(isBookmarkKind("folder")).toBe(false);
  expect(isBookmarkKind(undefined)).toBe(false);
});
