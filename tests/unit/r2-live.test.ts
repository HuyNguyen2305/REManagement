import { loadEnvConfig } from "@next/env";
import { expect, test, vi } from "vitest";
import { splitParts, uploadKey } from "@/lib/upload-keys";

// Real round trip against the bucket in .env.local: start, send two parts, complete, download, delete.
// Skipped when the R2 keys aren't set (CI), so it never fails there.
loadEnvConfig(process.cwd());
vi.mock("server-only", () => ({}));
const live = !!process.env.R2_BUCKET && !!process.env.R2_ACCESS_KEY_ID;

test.skipIf(!live)(
  "a 17 MB file goes up in two parts, comes back whole, and is deleted",
  async () => {
    const r2 = await import("@/lib/r2");
    const size = 17 * 1024 * 1024;
    const data = new Uint8Array(size).map((_, i) => i % 251);
    const key = uploadKey(
      "00000000-0000-4000-8000-000000000000",
      crypto.randomUUID(),
      "Bản vẽ test.bin",
    );
    const parts = splitParts(size);
    expect(parts).toHaveLength(2);

    const uploadId = await r2.startMultipartUpload(
      key,
      "application/octet-stream",
    );
    try {
      const urls = await r2.signPartUrls(key, uploadId, parts.length);
      const etags: string[] = [];
      for (const [i, p] of parts.entries()) {
        const res = await fetch(urls[i], {
          method: "PUT",
          body: data.slice(p.start, p.end),
        });
        expect(res.status).toBe(200);
        etags.push(res.headers.get("etag")!);
      }
      await r2.completeMultipartUpload(
        key,
        uploadId,
        etags.map((etag, i) => ({ partNumber: i + 1, etag })),
      );

      const back = await fetch(
        await r2.signDownloadUrl(key, "Bản vẽ test.bin"),
      );
      expect(back.status).toBe(200);
      expect(back.headers.get("content-disposition")).toContain(
        "UTF-8''B%E1%BA%A3n",
      );
      expect((await back.arrayBuffer()).byteLength).toBe(size);
    } catch (error) {
      await r2.abortMultipartUpload(key, uploadId).catch(() => {});
      throw error;
    } finally {
      await r2.deleteObject(key);
    }
  },
  120_000,
);
