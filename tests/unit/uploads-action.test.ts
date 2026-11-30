import { beforeEach, expect, test, vi } from "vitest";

// The upload actions with R2 and the session mocked: who may upload, which keys are accepted.
const P = "11111111-1111-4111-8111-111111111111";
const mocks = vi.hoisted(() => ({
  member: true,
  complete: vi.fn(),
  abort: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (!mocks.member) throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/r2", () => ({
  startMultipartUpload: async () => "upload-1",
  signPartUrls: async (_k: string, _u: string, n: number) =>
    Array.from({ length: n }, (_, i) => `https://r2.example/part/${i + 1}`),
  completeMultipartUpload: mocks.complete,
  abortMultipartUpload: mocks.abort,
}));

const { startUpload, completeUpload, abortUpload } =
  await import("@/server/files/uploads");

beforeEach(() => {
  mocks.member = true;
  mocks.complete.mockClear();
  mocks.abort.mockClear();
});

test("a non-member can't start, complete or abort an upload", async () => {
  mocks.member = false;
  await expect(
    startUpload(P, { name: "a.pdf", size: 10, type: "application/pdf" }),
  ).rejects.toThrow("NOT_FOUND");
  await expect(
    completeUpload(P, `projects/${P}/x/a.pdf`, "u", [
      { partNumber: 1, etag: "e" },
    ]),
  ).rejects.toThrow("NOT_FOUND");
  await expect(abortUpload(P, `projects/${P}/x/a.pdf`, "u")).rejects.toThrow(
    "NOT_FOUND",
  );
});

test("start gives one link per 16 MB part and a key inside the project", async () => {
  const started = await startUpload(P, {
    name: "Bản vẽ.dwg",
    size: 40 * 1024 * 1024,
    type: "",
  });
  expect(started.partUrls).toHaveLength(3);
  expect(started.key.startsWith(`projects/${P}/`)).toBe(true);
  expect(started.key.endsWith("/Bản vẽ.dwg")).toBe(true);
});

test("empty, negative, fractional and over-5-GB sizes are refused", async () => {
  for (const size of [0, -1, 1.5, 5 * 1024 ** 3 + 1]) {
    await expect(
      startUpload(P, { name: "a", size, type: "" }),
    ).rejects.toThrow();
  }
});

test("complete and abort refuse a key from another project", async () => {
  const other = "projects/22222222-2222-4222-8222-222222222222/x/a.pdf";
  await expect(
    completeUpload(P, other, "u", [{ partNumber: 1, etag: "e" }]),
  ).rejects.toThrow("Not found");
  await expect(abortUpload(P, other, "u")).rejects.toThrow("Not found");
  expect(mocks.complete).not.toHaveBeenCalled();
  expect(mocks.abort).not.toHaveBeenCalled();
});

test("complete refuses an empty or malformed part list and sorts a good one", async () => {
  const key = `projects/${P}/x/a.pdf`;
  await expect(completeUpload(P, key, "u", [])).rejects.toThrow(
    "Bad part list",
  );
  await expect(
    completeUpload(P, key, "u", [{ partNumber: 0, etag: "e" }]),
  ).rejects.toThrow("Bad part list");
  await completeUpload(P, key, "u", [
    { partNumber: 2, etag: "b" },
    { partNumber: 1, etag: "a" },
  ]);
  expect(mocks.complete).toHaveBeenCalledWith(key, "u", [
    { partNumber: 1, etag: "a" },
    { partNumber: 2, etag: "b" },
  ]);
});
