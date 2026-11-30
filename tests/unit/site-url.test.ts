import { afterEach, expect, test } from "vitest";
import { siteUrl } from "@/lib/site-url";

const original = process.env.NEXT_PUBLIC_SITE_URL;
afterEach(() => {
  process.env.NEXT_PUBLIC_SITE_URL = original;
});

test("a missing site URL fails loudly", () => {
  delete process.env.NEXT_PUBLIC_SITE_URL;
  expect(() => siteUrl()).toThrow("NEXT_PUBLIC_SITE_URL");
});

test("a trailing slash is dropped", () => {
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:2305/";
  expect(siteUrl()).toBe("http://localhost:2305");
});
