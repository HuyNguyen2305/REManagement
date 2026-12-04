import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// The sweep against the real database. Nothing here keeps a delete: the dry run rolls back, and the real deletes run in
// a transaction the test rolls back, so production data is safe. Needs .env.local.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({ me: crypto.randomUUID() }));
let admin = true;
vi.mock("server-only", () => ({}));
vi.mock("@/server/access", () => ({
  requireAdmin: async () => {
    if (!admin) throw new Error("NOT_FOUND");
    return { id: ids.me, role: "admin" };
  },
}));

const d = test.skipIf(!live);
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let sweep: typeof import("@/server/sweep");
let core: typeof import("@/server/sweep-core");
let projectId = "";
let fileId = "";
let toolId = "";
let folderId = "";
let draftId = "";
let pictureKey = "";
let blankKey = "";

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  sweep = await import("@/server/sweep");
  core = await import("@/server/sweep-core");
  await db
    .insert(s.users)
    .values({ id: ids.me, email: `sw-${ids.me}@example.test`, name: "Me" });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Sweep test", createdById: ids.me })
    .returning({ id: s.projects.id });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "files", name: "Files" })
    .returning({ id: s.projectTools.id });
  const old = new Date(Date.now() - 31 * 864e5);
  [{ id: fileId }] = await db
    .insert(s.files)
    .values({
      projectId,
      toolId,
      name: "old.pdf",
      size: 1,
      mimeType: "application/pdf",
      storageKey: `sw-${crypto.randomUUID()}`,
      uploadedById: ids.me,
      deletedAt: old,
    })
    .returning({ id: s.files.id });
  [{ id: folderId }] = await db
    .insert(s.folders)
    .values({
      projectId,
      toolId,
      name: "Old",
      createdById: ids.me,
      deletedAt: old,
    })
    .returning({ id: s.folders.id });
  [{ id: draftId }] = await db
    .insert(s.documents)
    .values({ projectId, toolId, folderId, title: "", authorId: ids.me })
    .returning({ id: s.documents.id });
  const [{ id: blankId }] = await db
    .insert(s.documents)
    .values({ projectId, toolId, title: "", authorId: ids.me, createdAt: old })
    .returning({ id: s.documents.id }); // a left-over "Start a new doc"
  blankKey = `sw-blank-${crypto.randomUUID()}`;
  await db
    .insert(s.documentImages)
    .values({ documentId: blankId, projectId, storageKey: blankKey, size: 1 });
  pictureKey = `sw-pic-${crypto.randomUUID()}`;
  await db.insert(s.documentImages).values({
    documentId: draftId,
    projectId,
    storageKey: pictureKey,
    size: 1,
    createdAt: old, // older than the one-day grace, and the draft's body does not use it
  });
  await db.insert(s.reactions).values({
    projectId,
    subjectType: "todo",
    subjectId: crypto.randomUUID(), // no such to-do
    userId: ids.me,
    emoji: "👍",
  });
  await db.insert(s.bookmarks).values({
    userId: ids.me,
    projectId,
    kind: "event",
    itemId: crypto.randomUUID(), // no such event
  });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.users).where(eq(s.users.id, ids.me));
});

d("the dry run counts old trash and orphans, and deletes nothing", async () => {
  const r = await sweep.runSweep(false);
  expect(r.applied).toBe(false);
  expect(r.files).toBeGreaterThanOrEqual(1);
  expect(r.boosts).toBeGreaterThanOrEqual(1);
  expect(r.bookmarks).toBeGreaterThanOrEqual(1);
  const [still] = await db.select().from(s.files).where(eq(s.files.id, fileId));
  expect(still).toBeTruthy();
});

d("only an Admin can run it", async () => {
  admin = false;
  await expect(sweep.runSweep(false)).rejects.toThrow();
  admin = true;
});

class Undo extends Error {}

d(
  "the real deletes keep a draft from a purged folder, and list the file keys",
  async () => {
    let seen:
      | {
          files: number;
          folders: number;
          pictures: number;
          drafts: number;
          keys: string[];
          draft?: string | null;
        }
      | undefined;
    await db
      .transaction(async (tx) => {
        const { counts, keys } = await core.purge(tx);
        const [draft] = await tx
          .select({ folderId: s.documents.folderId })
          .from(s.documents)
          .where(eq(s.documents.id, draftId));
        seen = { ...counts, keys, draft: draft ? draft.folderId : undefined };
        throw new Undo(); // rolled back: nothing stays deleted
      })
      .catch((e) => {
        if (!(e instanceof Undo)) throw e;
      });
    expect(seen!.files).toBeGreaterThanOrEqual(1);
    expect(seen!.folders).toBeGreaterThanOrEqual(1);
    expect(seen!.draft).toBeNull(); // still there, moved to the top level
    expect(seen!.keys.length).toBeGreaterThanOrEqual(1);
    expect(seen!.keys).toContain(pictureKey);
    expect(seen!.keys).toContain(blankKey); // the blank draft's picture goes with it
    expect(seen!.drafts).toBeGreaterThanOrEqual(1);
    expect(seen!.pictures).toBeGreaterThanOrEqual(1);
  },
);
