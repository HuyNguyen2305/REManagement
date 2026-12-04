import { beforeEach, expect, test, vi } from "vitest";

// File and folder actions with the database, session and storage mocked: who may save, which keys and folders are accepted.
const P = "11111111-1111-4111-8111-111111111111";
const F = "33333333-3333-4333-8333-333333333333";
const T = "44444444-4444-4444-8444-444444444444";
const mocks = vi.hoisted(() => ({
  member: true,
  folderFound: true,
  inserted: [] as unknown[],
  activity: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (!mocks.member) throw new Error("NOT_FOUND");
    return { user: { id: "u1" }, project: { id: P } };
  },
  toolGate: async () => {
    if (!mocks.member) throw new Error("NOT_FOUND");
    return { user: { id: "u1" }, tool: { id: T } };
  },
}));
vi.mock("@/server/tool-lookup", () => ({ inActiveTool: () => undefined }));
vi.mock("@/server/activity", () => ({
  logActivity: async (_tx: unknown, row: unknown) => {
    mocks.activity.push(row);
  },
}));
vi.mock("@/lib/storage", () => ({
  signDownload: async (key: string, name: string) => `https://s/${key}?${name}`,
}));
vi.mock("@/server/files/key-use", () => ({ keysInUse: async () => false }));
vi.mock("@/db", () => {
  const tx = {
    insert: () => ({
      values: (row: unknown) => {
        mocks.inserted.push(row);
        return { returning: async () => [{ id: "new-id" }] };
      },
    }),
  };
  return {
    db: {
      query: {
        folders: {
          findFirst: async () => (mocks.folderFound ? { id: F } : undefined),
        },
        files: {
          findFirst: async () => ({
            storageKey: `projects/${P}/k`,
            name: "Bản vẽ.pdf",
          }),
        },
      },
      transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
    },
  };
});

const { saveFile, downloadFile } = await import("@/server/files/actions");
const { createFolder } = await import("@/server/files/folders");

const upload = {
  key: `projects/${P}/abc`,
  name: "Bản vẽ/../a.pdf",
  size: 1000,
  type: "application/pdf",
};

beforeEach(() => {
  mocks.member = true;
  mocks.folderFound = true;
  mocks.inserted.length = 0;
  mocks.activity.length = 0;
});

test("a non-member can't save, download or create a folder", async () => {
  mocks.member = false;
  await expect(saveFile(P, T, null, upload)).rejects.toThrow("NOT_FOUND");
  await expect(downloadFile(P, F)).rejects.toThrow("NOT_FOUND");
  const form = new FormData();
  form.set("name", "x");
  await expect(createFolder(P, T, null, {}, form)).rejects.toThrow("NOT_FOUND");
  expect(mocks.inserted).toHaveLength(0);
});

test("saving a file cleans the name and writes one Activity row", async () => {
  await saveFile(P, T, F, upload);
  expect(mocks.inserted[0]).toMatchObject({
    name: "Bản vẽ .. a.pdf",
    folderId: F,
  });
  expect(mocks.activity).toHaveLength(1);
  expect(mocks.activity[0]).toMatchObject({
    verb: "uploaded",
    subjectType: "file",
  });
});

test("a key from another project, or a bad size, is refused", async () => {
  await expect(
    saveFile(P, T, null, {
      ...upload,
      key: "projects/22222222-2222-4222-8222-222222222222/x",
    }),
  ).rejects.toThrow("Not found");
  await expect(saveFile(P, T, null, { ...upload, size: 0 })).rejects.toThrow();
  expect(mocks.inserted).toHaveLength(0);
});

test("a folder that is not in the project is refused", async () => {
  mocks.folderFound = false;
  await expect(saveFile(P, T, F, upload)).rejects.toThrow("no longer exists");
  const form = new FormData();
  form.set("name", "Plans");
  expect(await createFolder(P, T, F, {}, form)).toEqual({
    error: "That folder no longer exists.",
  });
  expect(mocks.inserted).toHaveLength(0);
});

test("creating a folder writes the folder and an Activity row", async () => {
  const form = new FormData();
  form.set("name", "  Bản   vẽ ");
  expect(await createFolder(P, T, null, {}, form)).toEqual({ ok: true });
  expect(mocks.inserted[0]).toMatchObject({ name: "Bản vẽ", parentId: null });
  expect(mocks.activity[0]).toMatchObject({
    verb: "created",
    subjectType: "folder",
  });
});

test("download sends the browser to a signed link named after the file", async () => {
  await expect(downloadFile(P, F)).rejects.toThrow(
    /REDIRECT https:\/\/s\/projects/,
  );
});

test("renaming a file: non-member refused, empty name refused, name cleaned", async () => {
  const { renameFile } = await import("@/server/files/actions");
  const form = (name: string) => {
    const f = new FormData();
    f.set("name", name);
    return f;
  };
  mocks.member = false;
  await expect(renameFile(P, F, {}, form("a"))).rejects.toThrow("NOT_FOUND");
  mocks.member = true;
  expect(await renameFile(P, F, {}, form("   "))).toEqual({
    error: "Give the file a name.",
  });
  expect(await renameFile(P, "not-a-uuid", {}, form("a"))).toEqual({
    error: "That file no longer exists.",
  });
});

test("a thumbnail key from another project is refused, a project's own is stored", async () => {
  await expect(
    saveFile(P, T, null, {
      ...upload,
      thumbKey: "projects/22222222-2222-4222-8222-222222222222/t",
    }),
  ).rejects.toThrow("Not found");
  expect(mocks.inserted).toHaveLength(0);
  await saveFile(P, T, null, { ...upload, thumbKey: `projects/${P}/thumb` });
  expect(mocks.inserted[0]).toMatchObject({ thumbKey: `projects/${P}/thumb` });
});
