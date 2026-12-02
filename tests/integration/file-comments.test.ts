import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Comments against the real test database. Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  user: crypto.randomUUID(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({ user: { id: ids.user }, project: {} }),
}));

const d = test.skipIf(!live);
let projectId = "";
let toolId = "";
let fileId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let comments: typeof import("@/server/files/comments");
let q: typeof import("@/server/files/queries");

const form = (body: string) => {
  const f = new FormData();
  f.set("body", body);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  comments = await import("@/server/files/comments");
  q = await import("@/server/files/queries");
  await db.insert(s.users).values({
    id: ids.user,
    email: `comment-test-${ids.user}@example.test`,
    name: "Comment Test",
  });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Comment test", createdById: ids.user })
    .returning({ id: s.projects.id });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "files", name: "Files" })
    .returning({ id: s.projectTools.id });
  [{ id: fileId }] = await db
    .insert(s.files)
    .values({
      projectId,
      toolId,
      name: "bản vẽ.pdf",
      size: 1,
      mimeType: "application/pdf",
      storageKey: `projects/${projectId}/${crypto.randomUUID()}`,
      uploadedById: ids.user,
    })
    .returning({ id: s.files.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.users).where(eq(s.users.id, ids.user));
});

d(
  "a comment is saved, listed oldest first, and logged as Activity",
  async () => {
    expect(
      await comments.addComment(projectId, fileId, {}, form("Một")),
    ).toEqual({
      posted: 1,
    });
    await comments.addComment(projectId, fileId, {}, form("Hai"));

    const file = await q.getFile(projectId, fileId);
    expect(file?.comments.map((c) => c.body)).toEqual(["Một", "Hai"]);
    expect(file?.comments[0].authorName).toBe("Comment Test");

    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.projectId, projectId));
    expect(rows.filter((r) => r.verb === "commented")).toHaveLength(2);
    expect(rows[0].summary).toBe("commented on bản vẽ.pdf");
  },
);

d("empty comments, unknown files and trashed files are refused", async () => {
  expect(
    await comments.addComment(projectId, fileId, {}, form("  ")),
  ).toHaveProperty("error");
  expect(
    await comments.addComment(projectId, crypto.randomUUID(), {}, form("x")),
  ).toHaveProperty("error");

  await db
    .update(s.files)
    .set({ deletedAt: new Date() })
    .where(eq(s.files.id, fileId));
  expect(
    await comments.addComment(projectId, fileId, {}, form("x")),
  ).toHaveProperty("error");
});

d("comments are refused while the Files tool is off", async () => {
  // The file is live again here, so only the tool setting can cause the refusal.
  await db
    .update(s.files)
    .set({ deletedAt: null })
    .where(eq(s.files.id, fileId));
  expect(await comments.addComment(projectId, fileId, {}, form("ok"))).toEqual({
    posted: 1,
  });
  await db
    .update(s.projectTools)
    .set({ removedAt: new Date() })
    .where(eq(s.projectTools.id, toolId));
  try {
    expect(
      await comments.addComment(projectId, fileId, {}, form("x")),
    ).toHaveProperty("error");
  } finally {
    await db
      .update(s.projectTools)
      .set({ removedAt: null })
      .where(eq(s.projectTools.id, toolId));
  }
});
