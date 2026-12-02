import { expect, test } from "vitest";
import { parseSort, sortMessages } from "@/lib/messages";
import { parseCategoryInput } from "@/server/messages/validate";

const d = (n: number) => new Date(2026, 11, n);
const posts = [
  { title: "Đèn", createdAt: d(1), lastCommentAt: d(9) },
  { title: "An", createdAt: d(3), lastCommentAt: null },
  { title: "Bếp", createdAt: d(2), lastCommentAt: d(5) },
];

test("sorts by newest post, latest comment, and Vietnamese A-Z", () => {
  const t = (s: Parameters<typeof sortMessages>[1]) =>
    sortMessages(posts, s).map((p) => p.title);
  expect(t("newest")).toEqual(["An", "Bếp", "Đèn"]);
  expect(t("comment")).toEqual(["Đèn", "Bếp", "An"]); // An has no comment: counts from day 3
  expect(t("alpha")).toEqual(["An", "Bếp", "Đèn"]);
  expect(parseSort("nonsense")).toBe("newest");
});

test("a category needs one emoji and a name", () => {
  const f = (emoji: string, name: string) => {
    const x = new FormData();
    x.set("emoji", emoji);
    x.set("name", name);
    return parseCategoryInput(x);
  };
  expect(f("📢", " Thông  báo ")).toEqual({ emoji: "📢", name: "Thông báo" });
  expect(f("FYI", "x")).toHaveProperty("error");
  expect(f("", "x")).toHaveProperty("error");
  expect(f("📢", " ")).toHaveProperty("error");
  expect(f("📢", "a".repeat(41))).toHaveProperty("error");
});
