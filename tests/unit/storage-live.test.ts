import { existsSync, readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";

// Real round trip against the Supabase "files" bucket: signed upload, signed download, delete. Skips without credentials.
// Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
vi.mock("server-only", () => ({}));
const live = !!(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
);

test.skipIf(!live)(
  "upload, download and delete a small file",
  async () => {
    const { signUpload, signDownload, deleteObject } =
      await import("@/lib/storage");
    const key = `projects/test/${crypto.randomUUID()}`;
    const body = new TextEncoder().encode("hello from the live test");

    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", new Blob([body], { type: "text/plain" }));
    const put = await fetch(await signUpload(key), {
      method: "PUT",
      body: form,
    });
    expect(put.ok, await put.clone().text()).toBe(true);

    try {
      const res = await fetch(await signDownload(key, "Bản vẽ.txt"));
      expect(res.ok).toBe(true);
      expect(await res.text()).toBe("hello from the live test");
      expect(res.headers.get("content-disposition")).toContain("attachment");
    } finally {
      await deleteObject(key);
    }
    await expect(signDownload(key, "x.txt")).rejects.toThrow(); // gone
  },
  30_000,
);
