import { expect, test } from "vitest";
import { parseDriveLinkInput, parseLinkInput } from "@/server/links/validate";

const form = (name: string, url: string) => {
  const f = new FormData();
  f.set("name", name);
  f.set("url", url);
  return f;
};

test("a Google link keeps its address; a missing https:// is added and the title is tidied", () => {
  expect(
    parseLinkInput(
      "google-docs",
      form("  Bảng  giá ", "docs.google.com/document/d/1"),
    ),
  ).toEqual({ name: "Bảng giá", url: "https://docs.google.com/document/d/1" });
});

test("only web addresses are kept, and a Google service only takes its own host", () => {
  const bad = (service: string, url: string) =>
    expect(parseLinkInput(service, form("x", url))).toHaveProperty("error");
  bad("link", "javascript:alert(1)");
  bad("link", "data:text/html,hi");
  bad("link", "ftp://example.com/file");
  bad("google-docs", "https://example.com/document/d/1");
  bad("google-drive", "https://docs.google.com@evil.com/x"); // the host is evil.com, not docs.google.com
  bad("google-drive", "https://docs.google.com/document/d/1");
  bad("nope", "https://example.com");
  expect(
    parseLinkInput("link", form("Site", "http://example.com/a?b=1")),
  ).toEqual({ name: "Site", url: "http://example.com/a?b=1" });
});

test("empty and oversized input is refused", () => {
  expect(parseLinkInput("link", form("", "https://a.com"))).toHaveProperty(
    "error",
  );
  expect(parseLinkInput("link", form("x", "  "))).toHaveProperty("error");
  expect(
    parseLinkInput("link", form("x".repeat(101), "https://a.com")),
  ).toHaveProperty("error");
  expect(
    parseLinkInput("link", form("x", `https://a.com/${"a".repeat(2000)}`)),
  ).toHaveProperty("error");
});

const drive = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    kind: "doc",
    title: "Bảng giá",
    url: "docs.google.com/document/d/1",
    notes: "",
    ...o,
  }))
    f.set(k, v);
  return f;
};

test("a Google link in Docs & Files keeps kind, title, address and notes", () => {
  expect(parseDriveLinkInput(drive({ kind: "sheet", notes: " hi " }))).toEqual({
    kind: "sheet",
    title: "Bảng giá",
    url: "https://docs.google.com/document/d/1",
    notes: "hi",
  });
  expect(
    parseDriveLinkInput(drive({ url: "https://drive.google.com/file/d/2" })),
  ).toHaveProperty("url", "https://drive.google.com/file/d/2");
});

test("a Google link in Docs & Files must be Google, a known kind, titled and not oversized", () => {
  const bad = (o: Record<string, string>) =>
    expect(parseDriveLinkInput(drive(o))).toHaveProperty("error");
  bad({ url: "https://example.com/x" });
  bad({ url: "https://docs.google.com@evil.com/x" });
  bad({ url: "javascript:alert(1)" });
  bad({ kind: "video" });
  bad({ title: "  " });
  bad({ notes: "x".repeat(5001) });
});

test("Google Meet, YouTube, GameVui.vn and REM Design links only accept their own sites", () => {
  const ok = (service: string, url: string) =>
    expect(parseLinkInput(service, form("x", url))).toHaveProperty("url");
  const bad = (service: string, url: string) =>
    expect(parseLinkInput(service, form("x", url))).toHaveProperty("error");
  ok("google-meet", "https://meet.google.com/abc-defg-hij");
  ok("youtube", "https://www.youtube.com/watch?v=1");
  ok("youtube", "https://youtu.be/1");
  ok("youtube", "youtube.com/watch?v=1");
  ok("gamevui", "https://gamevui.vn/game-hay/");
  ok("rem-design", "https://rem-design.co/");
  ok("rem-design", "www.rem-design.co/work");
  bad("rem-design", "https://rem-design.co.evil.com/");
  bad("rem-design", "https://rem-design.com/");
  bad("google-meet", "https://example.com/abc");
  bad("youtube", "https://youtube.com.evil.com/x");
  bad("gamevui", "https://gamevui.com/x");
});

test("a Meet link needs meet.google.com; an External link takes any web address but not other schemes", () => {
  expect(
    parseDriveLinkInput(
      drive({ kind: "meet", url: "meet.google.com/abc-defg" }),
    ),
  ).toHaveProperty("url", "https://meet.google.com/abc-defg");
  expect(
    parseDriveLinkInput(
      drive({ kind: "meet", url: "https://docs.google.com/x" }),
    ),
  ).toHaveProperty("error");
  expect(
    parseDriveLinkInput(
      drive({ kind: "external", url: "https://example.com/a?b=1" }),
    ),
  ).toHaveProperty("url", "https://example.com/a?b=1");
  expect(
    parseDriveLinkInput(
      drive({ kind: "external", url: "javascript:alert(1)" }),
    ),
  ).toHaveProperty("error");
  // A Google kind still refuses a non-Google address.
  expect(
    parseDriveLinkInput(drive({ kind: "doc", url: "https://example.com/x" })),
  ).toHaveProperty("error");
});
