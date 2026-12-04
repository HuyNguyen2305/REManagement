import { describe, expect, it } from "vitest";
import { parseDocInput } from "@/server/docs/validate";

const form = (title: string, body: string) => {
  const f = new FormData();
  f.set("title", title);
  f.set("body", body);
  return f;
};

describe("parseDocInput", () => {
  it("lets a draft be empty", () => {
    expect(parseDocInput(form("", ""), false)).toEqual({ title: "", body: "" });
  });
  it("needs a title and text to post", () => {
    expect(parseDocInput(form("", "<p>x</p>"), true)).toHaveProperty("error");
    expect(parseDocInput(form("Hi", "<p> </p>"), true)).toHaveProperty("error");
    expect(parseDocInput(form("Hi", "<p>x</p>"), true)).toEqual({
      title: "Hi",
      body: "<p>x</p>",
    });
  });
  it('stores a text-less body as nothing, so a blank draft is exactly title "" and body ""', () => {
    expect(parseDocInput(form("", "<p> </p>"), false)).toEqual({
      title: "",
      body: "",
    });
  });
  it("counts a picture as content, so a doc of one picture can be saved and posted", () => {
    const img = '<img data-image="0b6f0c1e-9a53-4c6e-8f0e-3a9d3b1f2c11" />';
    expect(parseDocInput(form("", img), false)).toEqual({
      title: "",
      body: img,
    });
    expect(parseDocInput(form("Hi", img), true)).toEqual({
      title: "Hi",
      body: img,
    });
  });
  it("strips scripts and keeps Vietnamese", () => {
    const r = parseDocInput(
      form("Đèn  chiếu sáng", "<p>Ánh sáng</p><script>x()</script>"),
      true,
    );
    expect(r).toEqual({ title: "Đèn chiếu sáng", body: "<p>Ánh sáng</p>" });
  });
});
