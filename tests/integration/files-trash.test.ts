import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Trash, restore and versions against the real test database: the SQL the unit tests mock away.
// Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({ user: crypto.randomUUID() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({ user: { id: ids.user } }),
}));

const d = test.skipIf(!live);
let projectId = "";
let toolId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let q: typeof import("@/server/files/queries");
let trash: typeof import("@/server/files/trash");
let acts: typeof import("@/server/files/actions");
let folderA = "";
let folderB = "";
let fileInA = "";
let fileInB = "";
let looseFile = "";

const file = (folderId: string | null, name: string) =>
  db
    .insert(s.files)
    .values({
      projectId,
      toolId,
      folderId,
      name,
      size: 1,
      mimeType: "text/plain",
      storageKey: `projects/${projectId}/${crypto.randomUUID()}`,
      uploadedById: ids.user,
    })
    .returning({ id: s.files.id })
    .then((r) => r[0].id);

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  q = await import("@/server/files/queries");
  trash = await import("@/server/files/trash");
  acts = await import("@/server/files/actions");

  await db.insert(s.users).values({
    id: ids.user,
    email: `trash-test-${ids.user}@example.test`,
    name: "Trash Test",
  });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Trash test", createdById: ids.user })
    .returning({ id: s.projects.id });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "files", name: "Files" })
    .returning({ id: s.projectTools.id });
  const folder = (name: string, parentId: string | null) =>
    db
      .insert(s.folders)
      .values({ projectId, toolId, parentId, name, createdById: ids.user })
      .returning({ id: s.folders.id })
      .then((r) => r[0].id);
  folderA = await folder("A", null);
  folderB = await folder("B", folderA); // B sits inside A
  fileInA = await file(folderA, "in-a.txt");
  fileInB = await file(folderB, "in-b.txt");
  looseFile = await file(null, "loose.txt");
});

afterAll(async () => {
  if (!live) return;
  // The project's rows go with it (cascade); the user last, since files and activity point at it.
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.users).where(eq(s.users.id, ids.user));
});

d(
  "trashing a folder hides its whole tree and restoring brings back exactly it",
  async () => {
    // A file trashed on its own first: it must stay trashed when the folder comes back.
    await trash.trashItem(projectId, "file", fileInB);
    await trash.trashItem(projectId, "folder", folderA);

    const root = await q.getFolderView(toolId, null);
    expect(root?.subfolders).toHaveLength(0);
    expect(root?.files.map((f) => f.name)).toEqual(["loose.txt"]);
    expect(await q.getFolderView(toolId, folderA)).toBeNull();

    // Only the top item is listed: folder B and in-a.txt come back with A, in-b.txt is hidden behind it.
    const listed = await q.listTrash(projectId);
    expect(listed.map((i) => i.name)).toEqual(["A"]);

    await trash.restoreItem(projectId, "folder", folderA);
    const a = await q.getFolderView(toolId, folderA);
    expect(a?.files.map((f) => f.name)).toEqual(["in-a.txt"]);
    expect(a?.subfolders.map((f) => f.name)).toEqual(["B"]);
    // in-b.txt was trashed before A, so it is still in the trash, now listed on its own.
    expect((await q.getFolderView(toolId, folderB))?.files).toHaveLength(0);
    expect((await q.listTrash(projectId)).map((i) => i.name)).toEqual([
      "in-b.txt",
    ]);
    await trash.restoreItem(projectId, "file", fileInB);
    expect((await q.getFolderView(toolId, folderB))?.files).toHaveLength(1);
  },
);

d(
  "a file can't be restored while its folder is trashed, or renamed while trashed",
  async () => {
    await trash.trashItem(projectId, "folder", folderA);
    await expect(trash.restoreItem(projectId, "file", fileInA)).rejects.toThrow(
      "Restore the folder first",
    );
    const form = new FormData();
    form.set("name", "new.txt");
    expect(await acts.renameFile(projectId, fileInA, {}, form)).toEqual({
      error: "That file no longer exists.",
    });
    await trash.restoreItem(projectId, "folder", folderA);
  },
);

d(
  "trashing the same file twice is refused, and Activity rows are written",
  async () => {
    await trash.trashItem(projectId, "file", looseFile);
    await expect(trash.trashItem(projectId, "file", looseFile)).rejects.toThrow(
      "Not found",
    );
    await trash.restoreItem(projectId, "file", looseFile);
    const rows = await db
      .select({ verb: s.activity.verb })
      .from(s.activity)
      .where(eq(s.activity.projectId, projectId));
    expect(rows.map((r) => r.verb)).toContain("trashed");
    expect(rows.map((r) => r.verb)).toContain("restored");
  },
);

d(
  "a new version becomes the newest one and old versions stay listed",
  async () => {
    const before = await q.getFile(projectId, looseFile);
    expect(before?.versions).toHaveLength(0); // seeded straight into `files`, so no version row yet
    await acts.replaceFile(projectId, looseFile, {
      key: `projects/${projectId}/${crypto.randomUUID()}`,
      size: 5,
      type: "text/plain",
    });
    await acts.replaceFile(projectId, looseFile, {
      key: `projects/${projectId}/${crypto.randomUUID()}`,
      size: 7,
      type: "text/plain",
    });
    const after = await q.getFile(projectId, looseFile);
    expect(after?.versions.map((v) => v.size)).toEqual([7, 5]);
    expect(after?.size).toBe(7);
  },
);
