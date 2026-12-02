import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Adding, duplicating, removing and renaming tools against the real test database. Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({ me: crypto.randomUUID() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`); // what Next does: redirect ends the action by throwing
  },
}));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({ user: { id: ids.me }, project: {} }),
}));

const d = test.skipIf(!live);
let projectId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let tools: typeof import("@/server/projects/tools");
let q: typeof import("@/server/projects/queries");

const name = (n: string) => {
  const f = new FormData();
  f.set("name", n);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  tools = await import("@/server/projects/tools");
  q = await import("@/server/projects/queries");
  await db
    .insert(s.users)
    .values({ id: ids.me, email: `tools-${ids.me}@example.test`, name: "Me" });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Tools test", createdById: ids.me })
    .returning({ id: s.projects.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.users).where(eq(s.users.id, ids.me));
});

d(
  "a project can hold several tools of one kind; a second one gets a number, then a rename",
  async () => {
    await tools.addTool(projectId, "files");
    await tools.addTool(projectId, "files");
    await tools.addTool(projectId, "todos");
    await tools.addTool(projectId, "card-table"); // not a kind (yet): ignored
    const list = await q.listTools(projectId);
    expect(list.map((t) => `${t.kind}:${t.name}`)).toEqual([
      "files:Files",
      "files:Files 2",
      "todos:To-dos",
    ]);

    const second = list[1];
    expect(
      await tools.renameTool(projectId, second.id, {}, name("  Contracts ")),
    ).toEqual({ ok: true });
    expect(
      await tools.renameTool(projectId, crypto.randomUUID(), {}, name("x")),
    ).toHaveProperty("error");
    expect(
      await tools.renameTool(projectId, "nope", {}, name("x")),
    ).toHaveProperty("error");
    expect(
      await tools.renameTool(projectId, second.id, {}, name(" ")),
    ).toHaveProperty("error");
    expect((await q.listTools(projectId))[1].name).toBe("Contracts");
  },
);

d(
  "removing a tool hides it but keeps its content; turning it on brings it back",
  async () => {
    const [files] = await q.listTools(projectId);
    const [folder] = await db
      .insert(s.folders)
      .values({
        projectId,
        toolId: files.id,
        name: "Keep me",
        createdById: ids.me,
      })
      .returning({ id: s.folders.id });

    await tools.setToolOn(projectId, files.id, false);
    const off = (await q.listTools(projectId)).find((t) => t.id === files.id);
    expect(off?.removedAt).not.toBeNull();
    expect(
      await db.query.folders.findFirst({ where: eq(s.folders.id, folder.id) }),
    ).toBeDefined();

    await tools.setToolOn(projectId, files.id, true);
    expect(
      (await q.listTools(projectId)).find((t) => t.id === files.id)?.removedAt,
    ).toBeNull();
  },
);

d(
  "a new Message board starts with the five default categories, one board's categories are its own",
  async () => {
    await tools.addTool(projectId, "messages");
    await tools.addTool(projectId, "messages");
    const boards = (await q.listTools(projectId)).filter(
      (t) => t.kind === "messages",
    );
    expect(boards.map((b) => b.name)).toEqual([
      "Message board",
      "Message board 2",
    ]);
    for (const b of boards) {
      const cats = await db.query.messageCategories.findMany({
        where: eq(s.messageCategories.toolId, b.id),
      });
      expect(cats.map((c) => c.name).sort()).toEqual([
        "Announcement",
        "FYI",
        "Heartbeat",
        "Pitch",
        "Question",
      ]);
    }
  },
);

d(
  "adding, renaming, removing and restoring a tool each write one Activity row; a tool of another project changes nothing",
  async () => {
    const [p2] = await db
      .insert(s.projects)
      .values({ name: "Tools activity test", createdById: ids.me })
      .returning({ id: s.projects.id });
    try {
      await tools.addTool(p2.id, "files");
      const [tool] = await q.listTools(p2.id);
      await tools.renameTool(p2.id, tool.id, {}, name("Drawings"));
      await tools.renameTool(p2.id, tool.id, {}, name("Drawings")); // same name: nothing to log
      await tools.setToolOn(p2.id, tool.id, false);
      await tools.setToolOn(p2.id, tool.id, true);
      await tools.setToolOn(projectId, tool.id, false); // wrong project: no change, no row
      const rows = await db
        .select()
        .from(s.activity)
        .where(eq(s.activity.subjectId, tool.id));
      expect(rows.map((r) => r.verb).sort()).toEqual([
        "added",
        "removed",
        "renamed",
        "restored",
      ]);
      expect(rows.find((r) => r.verb === "renamed")?.summary).toBe(
        "renamed the tool Files to Drawings",
      );
      expect((await q.listTools(p2.id))[0].removedAt).toBeNull();
    } finally {
      await db.delete(s.projects).where(eq(s.projects.id, p2.id));
    }
  },
);

d(
  "removing a tool from inside it hides it, writes one Activity row and sends you to the project home",
  async () => {
    const [p3] = await db
      .insert(s.projects)
      .values({ name: "Tools leave test", createdById: ids.me })
      .returning({ id: s.projects.id });
    try {
      await tools.addTool(p3.id, "todos");
      const [tool] = await q.listTools(p3.id);
      await expect(tools.removeToolAndLeave(p3.id, tool.id)).rejects.toThrow(
        `REDIRECT /projects/${p3.id}`,
      );
      expect((await q.listTools(p3.id))[0].removedAt).not.toBeNull();
      const rows = await db
        .select()
        .from(s.activity)
        .where(eq(s.activity.subjectId, tool.id));
      expect(rows.filter((r) => r.verb === "removed")).toHaveLength(1);
    } finally {
      await db.delete(s.projects).where(eq(s.projects.id, p3.id));
    }
  },
);
