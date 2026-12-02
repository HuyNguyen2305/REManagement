import { expect, test } from "vitest";
import {
  BODY_MAX,
  TITLE_MAX,
  cleanBody,
  parseMessageInput,
} from "@/server/messages/validate";

const form = (title: string, body: string) => {
  const f = new FormData();
  f.set("title", title);
  f.set("body", body);
  return f;
};

test("scripts, handlers and javascript links are removed", () => {
  const out = cleanBody(
    '<p onclick="x()">Hi <script>alert(1)</script><a href="javascript:alert(1)">a</a> <img src=x onerror=y></p>',
  );
  expect(out).not.toMatch(/script|onclick|javascript:|<img|onerror/);
  expect(out).toContain("Hi");
});

test("formatting and https links survive; links open safely", () => {
  const out = cleanBody(
    '<p><strong>Đèn</strong> <a href="https://a.vn">x</a></p>',
  );
  expect(out).toContain("<strong>Đèn</strong>");
  expect(out).toContain('href="https://a.vn"');
  expect(out).toContain("noopener");
});

test("title and body rules", () => {
  expect(parseMessageInput(form("  Chào   bạn ", "<p>Xin chào</p>"))).toEqual({
    title: "Chào bạn",
    body: "<p>Xin chào</p>",
  });
  expect(parseMessageInput(form("", "<p>x</p>"))).toHaveProperty("error");
  expect(
    parseMessageInput(form("a".repeat(TITLE_MAX + 1), "<p>x</p>")),
  ).toHaveProperty("error");
  expect(parseMessageInput(form("t", "<p></p>"))).toHaveProperty("error");
  expect(parseMessageInput(form("t", "<p><br></p>"))).toHaveProperty("error");
  expect(
    parseMessageInput(form("t", `<p>${"a".repeat(BODY_MAX)}</p>`)),
  ).toHaveProperty("error");
});
