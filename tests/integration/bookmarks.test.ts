import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// My Bookmarks against the real test database (needs migration 0037). Read .env.local directly.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  me: crypto.randomUUID(),
  other: crypto.randomUUID(),
}));
const actor = ids.me;
let member = true; // is the actor a member of the test project?
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (!member) throw new Error("NOT_FOUND");
    return { user: { id: actor, role: "member" } };
  },
}));

const d = test.skipIf(!live);
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let act: typeof import("@/server/bookmarks/actions");
let q: typeof import("@/server/bookmarks/queries");
let projectId = "";
let toolId = "";
let eventId = "";
let todoId = "";

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  act = await import("@/server/bookmarks/actions");
  q = await import("@/server/bookmarks/queries");
  await db.insert(s.users).values([
    { id: ids.me, email: `bm-${ids.me}@example.test`, name: "Me" },
    { id: ids.other, email: `bm-${ids.other}@example.test`, name: "Other" },
  ]);
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Bookmark test", createdById: ids.me })
    .returning({ id: s.projects.id });
  await db.insert(s.memberships).values({ projectId, userId: ids.me });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "schedule", name: "Calendar" })
    .returning({ id: s.projectTools.id });
  [{ id: eventId }] = await db
    .insert(s.events)
    .values({
      projectId,
      toolId,
      title: "Họp",
      startOn: "2026-12-10",
      endOn: "2026-12-10",
      createdById: ids.me,
    })
    .returning({ id: s.events.id });
  const [list] = await db
    .insert(s.todoLists)
    .values({ projectId, toolId, name: "L", createdById: ids.me })
    .returning({ id: s.todoLists.id });
  [{ id: todoId }] = await db
    .insert(s.todos)
    .values({ listId: list.id, projectId, title: "Việc", createdById: ids.me })
    .returning({ id: s.todos.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  for (const id of [ids.me, ids.other])
    await db.delete(s.users).where(eq(s.users.id, id));
});

const mine = async (v = { id: ids.me, role: "member" as const }) =>
  (await q.listMyBookmarks(v)).map((b) => b.title);

d(
  "a page is saved once, listed with its live title, and removed again",
  async () => {
    expect(await act.setBookmark(projectId, "event", eventId, true)).toEqual(
      {},
    );
    expect(await act.setBookmark(projectId, "event", eventId, true)).toEqual(
      {},
    ); // double click
    expect(await act.setBookmark(projectId, "tool", toolId, true)).toEqual({});
    expect(await act.setBookmark(projectId, "todo", todoId, true)).toEqual({});
    const rows = await q.listMyBookmarks({ id: ids.me, role: "member" });
    expect(rows).toHaveLength(3);
    expect(await q.isBookmarked(ids.me, "event", eventId)).toBe(true);
    expect(rows.find((r) => r.kind === "event")?.href).toBe(
      `/projects/${projectId}/schedule/${toolId}/${eventId}`,
    );
    expect(rows.find((r) => r.kind === "todo")?.href).toBe(
      `/projects/${projectId}/todos/${toolId}/${todoId}`,
    );
    await db
      .update(s.events)
      .set({ title: "Họp lại" })
      .where(eq(s.events.id, eventId));
    expect(await mine()).toContain("Họp lại");
    expect(await act.setBookmark(projectId, "event", eventId, false)).toEqual(
      {},
    );
    expect(await q.isBookmarked(ids.me, "event", eventId)).toBe(false);
  },
);

d(
  "only mine, only real pages of this project, only while I am a member",
  async () => {
    // Somebody else sees none of mine.
    expect(await mine({ id: ids.other, role: "member" })).toEqual([]);
    // A kind that is not allowed, a page that does not exist, a page of another project.
    expect(
      await act.setBookmark(projectId, "file", eventId, true),
    ).toHaveProperty("error");
    expect(
      await act.setBookmark(projectId, "event", crypto.randomUUID(), true),
    ).toHaveProperty("error");
    expect(
      await act.setBookmark(projectId, "event", toolId, true),
    ).toHaveProperty("error"); // a tool id is not an event id
    // Not a member: refused.
    member = false;
    await expect(
      act.setBookmark(projectId, "event", eventId, true),
    ).rejects.toThrow();
    member = true;
    // After I leave the project my bookmarks are not listed (and come back if I rejoin).
    await db.delete(s.memberships).where(eq(s.memberships.userId, ids.me));
    expect(await mine()).toEqual([]);
    await db.insert(s.memberships).values({ projectId, userId: ids.me });
    expect((await mine()).length).toBeGreaterThan(0);
  },
);

d(
  "a gone, trashed or switched-off item is hidden but its bookmark stays",
  async () => {
    const before = (await mine()).length;
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolId));
    try {
      expect(await mine()).toEqual([]); // the Calendar and its to-do list tool are off
    } finally {
      await db
        .update(s.projectTools)
        .set({ removedAt: null })
        .where(eq(s.projectTools.id, toolId));
    }
    expect(await mine()).toHaveLength(before);
    await db.delete(s.todos).where(eq(s.todos.id, todoId));
    expect(await mine()).toHaveLength(before - 1);
  },
);

d(
  "a file and a Google link can be saved; trashed ones are hidden",
  async () => {
    const [{ id: filesTool }] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "files", name: "Docs & Files" })
      .returning({ id: s.projectTools.id });
    const [{ id: fileId }] = await db
      .insert(s.files)
      .values({
        projectId,
        toolId: filesTool,
        name: "plan.pdf",
        size: 1,
        mimeType: "application/pdf",
        storageKey: `bm-${crypto.randomUUID()}`,
        uploadedById: ids.me,
      })
      .returning({ id: s.files.id });
    const [{ id: linkId }] = await db
      .insert(s.driveLinks)
      .values({
        projectId,
        toolId: filesTool,
        kind: "doc",
        title: "Sheet",
        url: "https://docs.google.com/x",
        createdById: ids.me,
      })
      .returning({ id: s.driveLinks.id });
    expect(await act.setBookmark(projectId, "file", fileId, true)).toEqual({});
    expect(await act.setBookmark(projectId, "link", linkId, true)).toEqual({});
    const rows = await q.listMyBookmarks({ id: ids.me, role: "member" });
    expect(rows.find((r) => r.kind === "file")?.href).toBe(
      `/projects/${projectId}/files/${filesTool}/f/${fileId}`,
    );
    expect(rows.find((r) => r.kind === "link")?.href).toBe(
      `/projects/${projectId}/files/${filesTool}/l/${linkId}`,
    );
    await db
      .update(s.files)
      .set({ deletedAt: new Date() })
      .where(eq(s.files.id, fileId));
    expect(await mine()).not.toContain("plan.pdf");
    expect(await mine()).toContain("Sheet");
    // A trashed file can't be newly saved.
    expect(
      await act.setBookmark(projectId, "file", fileId, true),
    ).toHaveProperty("error");
  },
);
