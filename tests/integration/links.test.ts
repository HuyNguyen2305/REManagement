import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// External links against the real test database (needs migration 0021 applied there). Read .env.local directly: a blank .env would otherwise win.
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
// Only the project's own people get in; anyone else gets "Not found" (a throw), like the real gate.
vi.mock("@/server/access", () => ({
  requireMember: async () => {
    if (actor !== ids.me) throw new Error("NOT_FOUND");
    return { user: { id: ids.me }, project: {} };
  },
}));

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let links: typeof import("@/server/links/actions");
let q: typeof import("@/server/links/queries");

const form = (name: string, url: string) => {
  const f = new FormData();
  f.set("name", name);
  f.set("url", url);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  links = await import("@/server/links/actions");
  q = await import("@/server/links/queries");
  await db.insert(s.users).values([
    { id: ids.me, email: `links-${ids.me}@example.test`, name: "Me" },
    {
      id: ids.stranger,
      email: `links-${ids.stranger}@example.test`,
      name: "Other",
    },
  ]);
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Links test", createdById: ids.me })
    .returning({ id: s.projects.id });
  [{ id: otherProjectId }] = await db
    .insert(s.projects)
    .values({ name: "Links test other", createdById: ids.me })
    .returning({ id: s.projects.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  await db.delete(s.users).where(eq(s.users.id, ids.me));
  await db.delete(s.users).where(eq(s.users.id, ids.stranger));
});

d(
  "add, edit and delete a link; add and delete leave an Activity row",
  async () => {
    expect(
      await links.addLink(
        projectId,
        "google-sheets",
        {},
        form("Budget", "docs.google.com/spreadsheets/d/1"),
      ),
    ).toEqual({ ok: true });
    expect(
      await links.addLink(
        projectId,
        "google-sheets",
        {},
        form("Bad", "https://example.com"),
      ),
    ).toHaveProperty("error");
    const [link] = await q.listLinks(projectId);
    expect(link).toMatchObject({ service: "google-sheets", name: "Budget" });

    // Edit keeps the service, so the new address must still be a Google one.
    expect(
      await links.updateLink(
        projectId,
        link.id,
        {},
        form("Budget 2027", "https://docs.google.com/spreadsheets/d/2"),
      ),
    ).toEqual({ ok: true });
    expect(
      await links.updateLink(
        projectId,
        link.id,
        {},
        form("x", "https://example.com"),
      ),
    ).toHaveProperty("error");
    expect((await q.listLinks(projectId))[0]).toMatchObject({
      name: "Budget 2027",
      url: "https://docs.google.com/spreadsheets/d/2",
    });

    expect(await links.deleteLink(projectId, link.id)).toEqual({ ok: true });
    expect(await links.deleteLink(projectId, link.id)).toHaveProperty("error");
    expect(await q.listLinks(projectId)).toHaveLength(0);

    const rows = await db.query.activity.findMany({
      where: eq(s.activity.projectId, projectId),
    });
    expect(rows.map((r) => r.verb).sort()).toEqual(["added", "deleted"]);
  },
);

d("someone outside the project cannot add, edit or delete links", async () => {
  await links.addLink(
    projectId,
    "link",
    {},
    form("Mine", "https://example.com"),
  );
  const [link] = await q.listLinks(projectId);
  actor = ids.stranger;
  await expect(
    links.addLink(projectId, "link", {}, form("x", "https://a.com")),
  ).rejects.toThrow("NOT_FOUND");
  await expect(
    links.updateLink(projectId, link.id, {}, form("x", "https://a.com")),
  ).rejects.toThrow("NOT_FOUND");
  await expect(links.deleteLink(projectId, link.id)).rejects.toThrow(
    "NOT_FOUND",
  );
  actor = ids.me;
  expect(await q.listLinks(projectId)).toHaveLength(1);
});

d(
  "a link of another project cannot be changed or deleted by naming this project",
  async () => {
    await links.addLink(
      otherProjectId,
      "link",
      {},
      form("Theirs", "https://example.com"),
    );
    const [theirs] = await q.listLinks(otherProjectId);
    expect(
      await links.updateLink(
        projectId,
        theirs.id,
        {},
        form("Mine now", "https://example.org"),
      ),
    ).toHaveProperty("error");
    expect(await links.deleteLink(projectId, theirs.id)).toHaveProperty(
      "error",
    );
    expect(await q.listLinks(otherProjectId)).toMatchObject([
      { name: "Theirs", url: "https://example.com/" },
    ]);
  },
);
