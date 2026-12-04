import { expect, test } from "vitest";
import { plainText } from "@/server/messages/text";
import {
  BODY_MAX,
  TITLE_MAX,
  cleanBody,
  parseMessageInput,
  parsePostAt,
  parseMyNotes,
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
    postAt: null,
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

test("previews show typed entities as typed and drop protocol-relative links", () => {
  expect(plainText("<p>a &amp;lt; b</p><p>c</p>")).toBe("a &lt; b c");
  expect(cleanBody('<a href="//evil.example">x</a>')).not.toContain("evil");
});

test("a body of only a non-breaking space is empty", () => {
  expect(parseMessageInput(form("t", "<p>&nbsp;</p>"))).toHaveProperty("error");
});

test("divider, code and code blocks survive", () => {
  const out = cleanBody(
    "<p>a <code>x = 1</code></p><hr><pre><code>Đèn\nline 2</code></pre>",
  );
  expect(out).toContain("<hr />");
  expect(out).toContain("<code>x = 1</code>");
  expect(out).toContain("<pre><code>Đèn\nline 2</code></pre>");
  // a divider alone is not text
  expect(plainText("<hr>")).toBe("");
});

test("only the palette colours survive on text; any other style is removed", () => {
  const ok = cleanBody('<p><span style="color: #b91c1c">đỏ</span></p>');
  expect(ok).toContain('style="color:#b91c1c"');
  for (const bad of [
    '<span style="color: red">x</span>',
    '<span style="color: #123456">x</span>',
    '<span style="color: url(javascript:alert(1))">x</span>',
    '<span style="background: url(//evil.example/x)">x</span>',
    '<p style="color: #b91c1c">x</p>',
    '<span class="a" onclick="x()">x</span>',
  ]) {
    const out = cleanBody(bad);
    expect(out).not.toMatch(/red|123456|url|background|evil|onclick|class/);
    expect(out).not.toContain("style=");
  }
  // in a mixed style only the colour is kept
  expect(
    cleanBody('<span style="color: #b91c1c; position: fixed">x</span>'),
  ).toBe('<span style="color:#b91c1c">x</span>');
});

test("a colour the browser hands back as rgb() is kept (editing a coloured post must not lose it)", () => {
  expect(cleanBody('<span style="color: rgb(185, 28, 28)">x</span>')).toBe(
    '<span style="color:#b91c1c">x</span>',
  );
  // an rgb colour outside the palette is still removed
  expect(cleanBody('<span style="color: rgb(1, 2, 3)">x</span>')).toBe(
    "<span>x</span>",
  );
  // saving twice changes nothing
  const once = cleanBody('<span style="color: rgb(21, 128, 61)">x</span>');
  expect(cleanBody(once)).toBe(once);
});

test("My Notes: cleaned like a message, empty text is nothing, too long is refused", () => {
  expect(
    parseMyNotes("<p><strong>Ghi chú</strong></p><script>x</script>"),
  ).toEqual({
    body: "<p><strong>Ghi chú</strong></p>",
  });
  expect(parseMyNotes("<p> </p>")).toEqual({ body: "" });
  expect(parseMyNotes(null)).toEqual({ body: "" });
  expect(parseMyNotes("<p>" + "a".repeat(BODY_MAX) + "</p>")).toHaveProperty(
    "error",
  );
});

test("a table keeps its cells and spans, but not scripts or styles", () => {
  const out = cleanBody(
    '<table style="width:1px"><tbody><tr><th colspan="2" onclick="x()"><p>Tên</p></th></tr><tr><td><p>Đèn</p></td><td><script>x</script></td></tr></tbody></table>',
  );
  expect(out).toBe(
    '<table><tbody><tr><th colspan="2"><p>Tên</p></th></tr><tr><td><p>Đèn</p></td><td></td></tr></tbody></table>',
  );
});

test("a picture keeps only its id: no address, no other attributes, and none without a real id", () => {
  const id = "0b6f0c1e-9a53-4c6e-8f0e-3a9d3b1f2c11";
  expect(
    cleanBody(
      `<p>x</p><img data-image="${id}" src="https://evil.test/a.png" onerror="x()" alt="a">`,
    ),
  ).toBe(`<p>x</p><img data-image="${id}" />`);
  expect(cleanBody('<img src="https://evil.test/a.png">')).toBe("");
  expect(cleanBody('<img data-image="../../etc">')).toBe("");
});

test("Post later: Vietnam wall clock, in the future, within a year", () => {
  const now = new Date("2026-12-04T00:00:00Z");
  expect(parsePostAt("", now)).toEqual({ postAt: null });
  expect(parsePostAt("2026-12-09T09:00", now)).toEqual({
    postAt: new Date("2026-12-09T02:00:00Z"), // 09:00 in UTC+7
  });
  expect(parsePostAt("2026-12-03T09:00", now)).toHaveProperty("error");
  expect(parsePostAt("2028-01-01T09:00", now)).toHaveProperty("error");
  expect(parsePostAt("tomorrow", now)).toHaveProperty("error");
});
