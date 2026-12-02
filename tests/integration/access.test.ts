import { existsSync, readFileSync } from "node:fs";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// The real access gate (requireMember, requireTool) against the real test database; only the signed-in person is faked.
// Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  member: crypto.randomUUID(),
  admin: crypto.randomUUID(),
  outsider: crypto.randomUUID(),
  as: "" as string, // who is "signed in"
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("@/lib/auth", () => ({
  getCurrentUser: async () => ({
    id: ids.as,
    role: ids.as === ids.admin ? "admin" : "member",
  }),
}));

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
let files = "";
let removed = "";
let foreign = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let access: typeof import("@/server/access");

const tool = async (project: string, kind: string, removedAt?: Date) => {
  const [t] = await db
    .insert(s.projectTools)
    .values({ projectId: project, kind, name: kind, removedAt })
    .returning({ id: s.projectTools.id });
  return t.id;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  access = await import("@/server/access");
  for (const [id, name, role] of [
    [ids.member, "Member", "member"],
    [ids.admin, "Admin", "admin"],
    [ids.outsider, "Outsider", "member"],
  ] as const)
    await db
      .insert(s.users)
      .values({ id, email: `access-${id}@example.test`, name, role });
  [{ id: projectId }, { id: otherProjectId }] = await db
    .insert(s.projects)
    .values([
      { name: "Access test", createdById: ids.member },
      { name: "Access test other", createdById: ids.member },
    ])
    .returning({ id: s.projects.id });
  await db.insert(s.memberships).values({ projectId, userId: ids.member });
  files = await tool(projectId, "files");
  removed = await tool(projectId, "todos", new Date());
  foreign = await tool(otherProjectId, "files");
});

afterAll(async () => {
  if (!live) return;
  await db
    .delete(s.projects)
    .where(inArray(s.projects.id, [projectId, otherProjectId]));
  for (const id of [ids.member, ids.admin, ids.outsider])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d(
  "a member and an Admin get in; an outsider and a bad id get Not found",
  async () => {
    ids.as = ids.member;
    await expect(access.requireMember(projectId)).resolves.toMatchObject({
      project: { id: projectId },
    });
    ids.as = ids.admin; // not a member, but an Admin
    await expect(access.requireMember(projectId)).resolves.toMatchObject({
      project: { id: projectId },
    });
    ids.as = ids.outsider;
    await expect(access.requireMember(projectId)).rejects.toThrow("NOT_FOUND");
    await expect(access.requireMember(crypto.randomUUID())).rejects.toThrow(
      "NOT_FOUND",
    );
    await expect(access.requireMember("not-a-uuid")).rejects.toThrow(
      "NOT_FOUND",
    );
  },
);

d(
  "a tool opens only for a member of its project, of the right kind, and while it is on",
  async () => {
    ids.as = ids.member;
    await expect(
      access.requireTool(projectId, files, "files"),
    ).resolves.toMatchObject({ tool: { id: files } });
    await expect(access.requireTool(projectId, files, "todos")).rejects.toThrow(
      "NOT_FOUND",
    ); // wrong kind
    await expect(
      access.requireTool(projectId, removed, "todos"),
    ).rejects.toThrow("NOT_FOUND"); // removed
    await expect(
      access.requireTool(projectId, foreign, "files"),
    ).rejects.toThrow("NOT_FOUND"); // a tool of another project
    ids.as = ids.outsider;
    await expect(access.requireTool(projectId, files, "files")).rejects.toThrow(
      "NOT_FOUND",
    );
  },
);
