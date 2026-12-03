import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Roadmap against the real test database (needs migration 0026). Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  an: crypto.randomUUID(),
  binh: crypto.randomUUID(),
  stranger: crypto.randomUUID(),
}));
// Who is asking, and as what: An and Bình are members of the project, the stranger is not.
const who = { id: ids.an, role: "member" as "member" | "admin" };
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const member = async () => {
    if (who.id === ids.stranger) throw new Error("NOT_FOUND");
    return { user: { ...who }, project: {} };
  };
  return {
    requireMember: member,
    toolGate: async (projectId: string, toolId: string, kind: "roadmap") => {
      const { user } = await member();
      const tool = await findTool(projectId, toolId, kind);
      return tool ? { user, tool } : null;
    },
  };
});

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
let toolId = "";
let otherToolId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let r: typeof import("@/server/roadmap/actions");
let q: typeof import("@/server/roadmap/queries");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const as = (id: string, role: "member" | "admin" = "member") => {
  who.id = id;
  who.role = role;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  r = await import("@/server/roadmap/actions");
  q = await import("@/server/roadmap/queries");
  await db.insert(s.users).values([
    { id: ids.an, email: `cards-${ids.an}@example.test`, name: "An" },
    { id: ids.binh, email: `cards-${ids.binh}@example.test`, name: "Bình" },
    {
      id: ids.stranger,
      email: `cards-${ids.stranger}@example.test`,
      name: "Other",
    },
  ]);
  [{ id: projectId }, { id: otherProjectId }] = await db
    .insert(s.projects)
    .values([
      { name: "Cards test", createdById: ids.an },
      { name: "Cards test other", createdById: ids.an },
    ])
    .returning({ id: s.projects.id });
  await db.insert(s.memberships).values([
    { projectId, userId: ids.an },
    { projectId, userId: ids.binh },
  ]);
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "roadmap", name: "Roadmap" })
    .returning({ id: s.projectTools.id });
  [{ id: otherToolId }] = await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "roadmap", name: "Roadmap" })
    .returning({ id: s.projectTools.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  for (const id of [ids.an, ids.binh, ids.stranger])
    await db.delete(s.users).where(eq(s.users.id, id));
});

const acts = async () =>
  db.query.activity.findMany({ where: eq(s.activity.projectId, projectId) });

d(
  "objectives and key results: members only, same tool and project, logged",
  async () => {
    as(ids.an);
    expect(
      await r.createObjective(
        projectId,
        toolId,
        {},
        form({ title: "Ra mắt đèn", owner: ids.binh }),
      ),
    ).toEqual({ ok: true });
    expect(
      await r.createObjective(
        projectId,
        toolId,
        {},
        form({ title: "x", owner: ids.stranger }),
      ),
    ).toHaveProperty("error");
    expect(
      await r.createObjective(projectId, otherToolId, {}, form({ title: "x" })),
    ).toHaveProperty("error"); // another project's tool
    await r.createObjective(
      projectId,
      toolId,
      {},
      form({ title: "Mở showroom" }),
    );
    const [first, second] = await q.listObjectives(toolId);
    expect([first.title, first.ownerName, second.title]).toEqual([
      "Ra mắt đèn",
      "Bình",
      "Mở showroom",
    ]);

    expect(
      await r.createKeyResult(
        projectId,
        first.id,
        {},
        form({ title: "Đủ mẫu", effort: "M" }),
      ),
    ).toEqual({ ok: true });
    await r.createKeyResult(projectId, first.id, {}, form({ title: "Có giá" }));
    expect(
      await r.createKeyResult(
        otherProjectId,
        first.id,
        {},
        form({ title: "x" }),
      ),
    ).toHaveProperty("error");
    expect(
      await r.createKeyResult(
        projectId,
        first.id,
        {},
        form({ title: "x", owner: ids.stranger }),
      ),
    ).toHaveProperty("error");
    let [obj] = await q.listObjectives(toolId);
    const [k1, k2] = obj.keyResults;
    expect([k1.title, k1.effort, k2.title]).toEqual(["Đủ mẫu", "M", "Có giá"]);

    // Done is logged once, however it is reached
    expect(await r.setKeyResultStatus(projectId, k1.id, "late")).toHaveProperty(
      "error",
    );
    await r.setKeyResultStatus(projectId, k1.id, "done");
    await r.setKeyResultStatus(projectId, k1.id, "done");
    await r.updateKeyResult(
      projectId,
      k1.id,
      {},
      form({ title: "Đủ mẫu", status: "done" }),
    );
    expect(
      (await acts()).filter(
        (a) => a.subjectType === "key_result" && a.verb === "completed",
      ),
    ).toHaveLength(1);
    expect(
      await r.setKeyResultStatus(otherProjectId, k2.id, "done"),
    ).toHaveProperty("error");

    // order
    await r.moveKeyResult(projectId, k2.id, "up");
    await r.moveObjective(projectId, second.id, "up");
    await r.moveObjective(projectId, second.id, "up"); // already first: stays
    [obj] = await q.listObjectives(toolId);
    expect(obj.id).toBe(second.id);
    const [again] = (await q.listObjectives(toolId)).filter(
      (o) => o.id === first.id,
    );
    expect(again.keyResults.map((k) => k.title)).toEqual(["Có giá", "Đủ mẫu"]);

    // edit and delete respect the project
    expect(
      await r.updateObjective(
        projectId,
        first.id,
        {},
        form({ title: "Ra mắt đèn LED", status: "on_track" }),
      ),
    ).toEqual({ ok: true });
    expect(
      await r.updateObjective(
        otherProjectId,
        first.id,
        {},
        form({ title: "x" }),
      ),
    ).toHaveProperty("error");
    expect(await r.deleteKeyResult(otherProjectId, k2.id)).toHaveProperty(
      "error",
    );
    expect(await r.deleteObjective(otherProjectId, first.id)).toHaveProperty(
      "error",
    );
    expect(await r.deleteKeyResult(projectId, k2.id)).toEqual({ ok: true });
    expect(await r.deleteObjective(projectId, first.id)).toEqual({ ok: true });
    expect(
      await db
        .select()
        .from(s.keyResults)
        .where(eq(s.keyResults.toolId, toolId)),
    ).toHaveLength(0); // went with the objective
    const verbs = (await acts()).map((a) => `${a.subjectType}:${a.verb}`);
    expect(verbs.filter((v) => v === "objective:added")).toHaveLength(2);
    expect(verbs).toContain("objective:deleted");
    expect(verbs).toContain("key_result:deleted");

    // a stranger and a removed tool are turned away
    as(ids.stranger);
    await expect(
      r.createObjective(projectId, toolId, {}, form({ title: "x" })),
    ).rejects.toThrow("NOT_FOUND");
    as(ids.an);
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolId));
    expect(
      await r.createObjective(projectId, toolId, {}, form({ title: "x" })),
    ).toHaveProperty("error");
    const [left] = await q.listObjectives(toolId);
    expect(
      await r.updateObjective(projectId, left.id, {}, form({ title: "y" })),
    ).toHaveProperty("error");
  },
);
