import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// The sweep's dry run against the real database. Only the dry run is tested here: a real run would also purge anything
// old in the production data. Needs .env.local.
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
let projectId = "";
let fileId = "";

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  sweep = await import("@/server/sweep");
  await db
    .insert(s.users)
    .values({ id: ids.me, email: `sw-${ids.me}@example.test`, name: "Me" });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Sweep test", createdById: ids.me })
    .returning({ id: s.projects.id });
  const [{ id: toolId }] = await db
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
