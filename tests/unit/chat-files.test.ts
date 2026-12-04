import { describe, expect, test } from "vitest";
import {
  CHAT_FILES_MAX,
  parseAttachments,
  parseChatMessage,
} from "@/server/chat/validate";

const P = "11111111-1111-4111-8111-111111111111";
const key = (n: number | string) => `projects/${P}/${n}`;
const file = (over: Record<string, unknown> = {}) => ({
  key: key("a"),
  thumbKey: null,
  name: "Bản vẽ.pdf",
  size: 1000,
  mimeType: "application/pdf",
  ...over,
});
const parse = (v: unknown) => parseAttachments(JSON.stringify(v), P);

describe("chat files", () => {
  test("a message may be files only, but not empty", () => {
    expect(parseChatMessage("", true)).toEqual({ body: "" });
    expect(parseChatMessage("  ", false)).toHaveProperty("error");
  });

  test("no files is fine; good files pass with a cleaned name", () => {
    expect(parseAttachments(undefined, P)).toEqual({ files: [] });
    expect(parseAttachments("", P)).toEqual({ files: [] });
    expect(parse([file({ name: "../a/b.png", thumbKey: key("t") })])).toEqual({
      files: [
        {
          key: key("a"),
          thumbKey: key("t"),
          name: "a b.png",
          size: 1000,
          mimeType: "application/pdf",
        },
      ],
    });
  });

  test("anything odd is refused", () => {
    const bad = [
      "{not json",
      JSON.stringify({}),
      Array.from({ length: CHAT_FILES_MAX + 1 }, (_, i) =>
        file({ key: key(i) }),
      ),
      [file({ key: "projects/other/a" })],
      [file({ key: `projects/${P}/../x` })],
      [file({ thumbKey: "projects/other/t" })],
      [file({ thumbKey: key("a") })],
      [file({ size: 0 })],
      [file({ size: 51 * 1024 * 1024 })],
      [file({ size: 1.5 })],
      [file({ name: 5 })],
      [file(), file()], // the same key twice
      [null],
    ];
    for (const b of bad)
      expect(
        typeof b === "string" ? parseAttachments(b, P) : parse(b),
      ).toHaveProperty("error");
  });

  test("a missing type falls back to a generic one", () => {
    const r = parse([file({ mimeType: undefined })]);
    expect(r).toMatchObject({
      files: [{ mimeType: "application/octet-stream" }],
    });
  });
});
