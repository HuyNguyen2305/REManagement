import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Google links in Docs & Files against the real test database (needs migration 0022). Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  me: crypto.randomUUID(),
  stranger: crypto.randomUUID(),
}));
let actor = ids.me;
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
// The real tool lookup, with the person swapped: only the project's own person gets in, anyone else gets "Not found" (a throw).
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const member = async () => {
    if (actor !== ids.me) throw new Error("NOT_FOUND");
    return { user: { id: ids.me }, project: {} };
  };
  return {
    requireMember: member,
    toolGate: async (projectId: string, toolId: string, kind: "files") => {
      const { user } = await member();
      const tool = await findTool(projectId, toolId, kind);
      return tool ? { user, tool } : null;
    },
  };
});

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
let theirLink = "";
let toolId = "";
let otherToolId = "";
let folderId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let links: typeof import("@/server/files/links");
let trash: typeof import("@/server/files/trash");
let q: typeof import("@/server/files/queries");

const form = (title: string, url: string, kind = "doc") => {
  const f = new FormData();
  f.set("title", title);
  f.set("url", url);
  f.set("kind", kind);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  links = await import("@/server/files/links");
  trash = await import("@/server/files/trash");
  q = await import("@/server/files/queries");
  await db.insert(s.users).values([
    { id: ids.me, email: `dl-${ids.me}@example.test`, name: "Me" },
    {
      id: ids.stranger,
      email: `dl-${ids.stranger}@example.test`,
      name: "Other",
    },
  ]);
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Drive links test", createdById: ids.me })
    .returning({ id: s.projects.id });
  // A second project with a link of its own, for the "wrong project id" check.
  [{ id: otherProjectId }] = await db
    .insert(s.projects)
    .values({ name: "Drive links test other", createdById: ids.me })
    .returning({ id: s.projects.id });
  const [theirTool] = await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "files", name: "Files" })
    .returning({ id: s.projectTools.id });
  [{ id: theirLink }] = await db
    .insert(s.driveLinks)
    .values({
      projectId: otherProjectId,
      toolId: theirTool.id,
      kind: "doc",
      title: "Theirs",
      url: "https://docs.google.com/document/d/9",
      createdById: ids.me,
    })
    .returning({ id: s.driveLinks.id });
  [{ id: toolId }, { id: otherToolId }] = await db
    .insert(s.projectTools)
    .values([
      { projectId, kind: "files", name: "Files" },
      { projectId, kind: "files", name: "Files 2" },
    ])
    .returning({ id: s.projectTools.id });
  [{ id: folderId }] = await db
    .insert(s.folders)
    .values({ projectId, toolId, name: "Contracts", createdById: ids.me })
    .returning({ id: s.folders.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  await db.delete(s.users).where(eq(s.users.id, ids.me));
  await db.delete(s.users).where(eq(s.users.id, ids.stranger));
});

d(
  "add a link at the top level and in a folder; wrong host, a foreign folder and a foreign tool are refused",
  async () => {
    expect(
      await links.addDriveLink(
        projectId,
        toolId,
        null,
        {},
        form("Budget", "docs.google.com/spreadsheets/d/1", "sheet"),
      ),
    ).toMatchObject({ ok: true });
    expect(
      await links.addDriveLink(
        projectId,
        toolId,
        folderId,
        {},
        form("Deal", "https://docs.google.com/document/d/2"),
      ),
    ).toMatchObject({ ok: true });
    expect(
      await links.addDriveLink(
        projectId,
        toolId,
        null,
        {},
        form("Bad", "https://example.com"),
      ),
    ).toHaveProperty("error");
    // A folder of another tool is not a place for this tool's link, and a tool that is not this project's is "gone".
    const [foreign] = await db
      .insert(s.folders)
      .values({
        projectId,
        toolId: otherToolId,
        name: "Elsewhere",
        createdById: ids.me,
      })
      .returning({ id: s.folders.id });
    expect(
      await links.addDriveLink(
        projectId,
        toolId,
        foreign.id,
        {},
        form("x", "https://docs.google.com/a"),
      ),
    ).toHaveProperty("error");
    expect(
      await links.addDriveLink(
        projectId,
        crypto.randomUUID(),
        null,
        {},
        form("x", "https://docs.google.com/a"),
      ),
    ).toHaveProperty("error");

    const root = await q.getFolderView(toolId, null);
    expect(root?.links.map((l) => l.title)).toEqual(["Budget"]);
    const inside = await q.getFolderView(toolId, folderId);
    expect(inside?.links.map((l) => l.title)).toEqual(["Deal"]);
  },
);

d(
  "edit changes title, address, kind and notes but not the folder",
  async () => {
    const [link] = (await q.getFolderView(toolId, folderId))!.links;
    const f = form("Deal v2", "https://docs.google.com/document/d/3", "slide");
    f.set("notes", "signed");
    expect(
      await links.updateDriveLink(projectId, link.id, {}, f),
    ).toMatchObject({
      ok: true,
    });
    expect(await q.getDriveLink(projectId, link.id)).toMatchObject({
      title: "Deal v2",
      kind: "slide",
      notes: "signed",
      folderId,
    });
    expect(
      await links.updateDriveLink(
        projectId,
        link.id,
        {},
        form("x", "https://example.com"),
      ),
    ).toHaveProperty("error");
  },
);

d(
  "a link is trashed and restored on its own, and with its folder; Activity records each",
  async () => {
    const [link] = (await q.getFolderView(toolId, folderId))!.links;
    await trash.trashItem(projectId, "link", link.id);
    expect((await q.getFolderView(toolId, folderId))!.links).toHaveLength(0);
    expect(
      (await q.listTrash(projectId)).map((i) => `${i.kind}:${i.name}`),
    ).toContain("link:Deal v2");
    await trash.restoreItem(projectId, "link", link.id);
    expect((await q.getFolderView(toolId, folderId))!.links).toHaveLength(1);

    // The folder takes its links with it, and brings back exactly them.
    await trash.trashItem(projectId, "folder", folderId);
    expect(await q.getDriveLink(projectId, link.id)).toBeNull();
    await expect(trash.restoreItem(projectId, "link", link.id)).rejects.toThrow(
      "Restore the folder first.",
    );
    await trash.restoreItem(projectId, "folder", folderId);
    expect(await q.getDriveLink(projectId, link.id)).not.toBeNull();

    const verbs = (
      await db.query.activity.findMany({
        where: eq(s.activity.projectId, projectId),
      })
    )
      .filter((a) => a.subjectType === "drive_link")
      .map((a) => a.verb);
    expect(verbs.filter((v) => v === "added")).toHaveLength(2);
    expect(verbs.filter((v) => v === "trashed")).toHaveLength(1);
    expect(verbs.filter((v) => v === "restored")).toHaveLength(1);
  },
);

d("someone outside the project cannot add, edit or trash links", async () => {
  const [link] = (await q.getFolderView(toolId, null))!.links;
  actor = ids.stranger;
  await expect(
    links.addDriveLink(
      projectId,
      toolId,
      null,
      {},
      form("x", "https://docs.google.com/a"),
    ),
  ).rejects.toThrow("NOT_FOUND");
  await expect(
    links.updateDriveLink(
      projectId,
      link.id,
      {},
      form("x", "https://docs.google.com/a"),
    ),
  ).rejects.toThrow("NOT_FOUND");
  await expect(trash.trashItem(projectId, "link", link.id)).rejects.toThrow(
    "NOT_FOUND",
  );
  actor = ids.me;
  expect(await q.getDriveLink(projectId, link.id)).not.toBeNull();
});

d(
  "a link of another project cannot be changed or trashed by naming this project",
  async () => {
    expect(
      await links.updateDriveLink(
        projectId,
        theirLink,
        {},
        form("Mine now", "https://docs.google.com/document/d/1"),
      ),
    ).toHaveProperty("error");
    await expect(trash.trashItem(projectId, "link", theirLink)).rejects.toThrow(
      "Not found",
    );
    expect(await q.getDriveLink(otherProjectId, theirLink)).toMatchObject({
      title: "Theirs",
    });
  },
);
