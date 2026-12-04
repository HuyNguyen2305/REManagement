import { beforeEach, expect, test, vi } from "vitest";

// Versions and trash with the database and session mocked: who may do it, what gets written.
const P = "11111111-1111-4111-8111-111111111111";
const F = "33333333-3333-4333-8333-333333333333";
const mocks = vi.hoisted(() => ({
  member: true,
  found: true,
  folderTrashed: false,
  inserted: [] as unknown[],
  activity: [] as { verb: string; summary: string }[],
  executed: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({ redirect: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (!mocks.member) throw new Error("NOT_FOUND");
    return { user: { id: "u1" }, project: { id: P } };
  },
}));
vi.mock("@/server/activity", () => ({
  logActivity: async (_tx: unknown, row: { verb: string; summary: string }) => {
    mocks.activity.push(row);
  },
}));
vi.mock("@/lib/storage", () => ({ signDownload: async () => "https://s/x" }));
vi.mock("@/server/files/key-use", () => ({ keysInUse: async () => false }));
vi.mock("@/db", () => {
  // One chainable stub: update/select resolve to the found row (or none), insert records its values.
  const rows = () =>
    mocks.found ? [{ name: "Plan.pdf", at: new Date() }] : [];
  const chain = {
    set: () => chain,
    from: () => chain,
    where: () => chain,
    returning: async () => rows(),
    innerJoin: () => ({
      where: async () => (mocks.folderTrashed ? [{ id: "f" }] : []),
    }),
    then: (resolve: (r: unknown[]) => void) => resolve(rows()),
  };
  const tx = {
    update: () => chain,
    select: () => chain,
    insert: () => ({
      values: (row: unknown) => {
        mocks.inserted.push(row);
        return { returning: async () => [{ id: "new-id" }] };
      },
    }),
    execute: async () => {
      mocks.executed++;
    },
  };
  return {
    db: {
      query: { files: { findFirst: async () => undefined } },
      transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
    },
  };
});

const { replaceFile } = await import("@/server/files/actions");
const { trashItem, restoreItem } = await import("@/server/files/trash");

const upload = { key: `projects/${P}/new`, size: 10, type: "application/pdf" };

beforeEach(() => {
  mocks.member = true;
  mocks.found = true;
  mocks.folderTrashed = false;
  mocks.inserted.length = 0;
  mocks.activity.length = 0;
  mocks.executed = 0;
});

test("a non-member can't replace, trash or restore", async () => {
  mocks.member = false;
  await expect(replaceFile(P, F, upload)).rejects.toThrow("NOT_FOUND");
  await expect(trashItem(P, "file", F)).rejects.toThrow("NOT_FOUND");
  await expect(restoreItem(P, "folder", F)).rejects.toThrow("NOT_FOUND");
  expect(mocks.activity).toHaveLength(0);
});

test("a new version is recorded with its own Activity row", async () => {
  await replaceFile(P, F, upload);
  expect(mocks.inserted[0]).toMatchObject({
    fileId: F,
    storageKey: upload.key,
  });
  expect(mocks.activity[0].summary).toBe("uploaded a new version of Plan.pdf");
});

test("a new version with a foreign key, a bad size or a missing file is refused", async () => {
  await expect(
    replaceFile(P, F, { ...upload, key: "projects/other/x" }),
  ).rejects.toThrow("Not found");
  await expect(replaceFile(P, F, { ...upload, size: 0 })).rejects.toThrow();
  await expect(replaceFile(P, "nope", upload)).rejects.toThrow("no longer");
  mocks.found = false;
  await expect(replaceFile(P, F, upload)).rejects.toThrow("no longer");
  expect(mocks.inserted).toHaveLength(0);
});

test("trashing a file writes one Activity row; a bad id or missing file is refused", async () => {
  await trashItem(P, "file", F);
  expect(mocks.activity).toEqual(
    [{ verb: "trashed", subjectType: "file", summary: expect.any(String) }].map(
      (a) => expect.objectContaining({ verb: a.verb }),
    ),
  );
  await expect(trashItem(P, "file", "nope")).rejects.toThrow("Not found");
  mocks.found = false;
  await expect(trashItem(P, "file", F)).rejects.toThrow("Not found");
});

test("trashing and restoring a folder moves its whole tree (folders, then files, then Google links, then docs)", async () => {
  await trashItem(P, "folder", F);
  expect(mocks.executed).toBe(4);
  await restoreItem(P, "folder", F);
  expect(mocks.executed).toBe(8);
  expect(mocks.activity.map((a) => a.verb)).toEqual(["trashed", "restored"]);
});

test("a file whose folder is still trashed can't be restored on its own", async () => {
  mocks.folderTrashed = true;
  await expect(restoreItem(P, "file", F)).rejects.toThrow("Restore the folder");
  mocks.folderTrashed = false;
  await restoreItem(P, "file", F);
  expect(mocks.activity.map((a) => a.verb)).toEqual(["restored"]);
});
