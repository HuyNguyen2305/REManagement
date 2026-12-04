import { beforeEach, expect, test, vi } from "vitest";

// The upload actions with storage and the session mocked: who may upload, which keys are accepted.
const P = "11111111-1111-4111-8111-111111111111";
const mocks = vi.hoisted(() => ({
  member: true,
  inUse: false,
  remove: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (!mocks.member) throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/db", () => ({
  db: {
    query: {
      fileVersions: {
        findFirst: async () => (mocks.inUse ? { id: "v" } : undefined),
      },
      chatAttachments: { findFirst: async () => undefined },
    },
  },
}));
vi.mock("@/lib/storage", () => ({
  signUpload: async (key: string) => `https://storage.example/${key}`,
  deleteObject: mocks.remove,
}));

const { startUpload, abortUpload } = await import("@/server/files/uploads");

beforeEach(() => {
  mocks.member = true;
  mocks.inUse = false;
  mocks.remove.mockClear();
});

test("a non-member can't start or abort an upload", async () => {
  mocks.member = false;
  await expect(startUpload(P, { size: 10 })).rejects.toThrow("NOT_FOUND");
  await expect(abortUpload(P, `projects/${P}/x`)).rejects.toThrow("NOT_FOUND");
  expect(mocks.remove).not.toHaveBeenCalled();
});

test("start gives a link and a key inside the project", async () => {
  const started = await startUpload(P, { size: 1000 });
  expect(started.key.startsWith(`projects/${P}/`)).toBe(true);
  expect(started.url).toContain(started.key);
});

test("empty, negative, fractional and over-50-MB sizes are refused", async () => {
  for (const size of [0, -1, 1.5, 50 * 1024 * 1024 + 1]) {
    await expect(startUpload(P, { size })).rejects.toThrow();
  }
});

test("abort deletes the file, but refuses a key from another project", async () => {
  const mine = `projects/${P}/x`;
  await abortUpload(P, mine);
  expect(mocks.remove).toHaveBeenCalledWith(mine);
  mocks.remove.mockClear();
  await expect(
    abortUpload(P, "projects/22222222-2222-4222-8222-222222222222/x"),
  ).rejects.toThrow("Not found");
  expect(mocks.remove).not.toHaveBeenCalled();
});

test("abort never deletes a key that a file version already uses", async () => {
  mocks.inUse = true;
  await abortUpload(P, `projects/${P}/live`);
  expect(mocks.remove).not.toHaveBeenCalled();
  mocks.inUse = false;
  await abortUpload(P, `projects/${P}/half-sent`);
  expect(mocks.remove).toHaveBeenCalledWith(`projects/${P}/half-sent`);
});
