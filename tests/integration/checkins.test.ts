import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Check-ins against the real test database (needs migration 0028). Read .env.local directly: a blank .env would otherwise win.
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
    toolGate: async (projectId: string, toolId: string, kind: "checkins") => {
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
let c: typeof import("@/server/checkins/actions");
let q: typeof import("@/server/checkins/queries");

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
  c = await import("@/server/checkins/actions");
  q = await import("@/server/checkins/queries");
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
    .values({ projectId, kind: "checkins", name: "Check-ins" })
    .returning({ id: s.projectTools.id });
  [{ id: otherToolId }] = await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "checkins", name: "Check-ins" })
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
const ask = (o: Record<string, string> = {}, asked = [ids.binh]) => {
  const f = form({
    text: "Hôm nay bạn làm gì?",
    frequency: "daily",
    when: "morning",
    ...o,
  });
  f.append("day", "1");
  f.append("day", "2");
  for (const a of asked) f.append("asked", a);
  return f;
};

d(
  "questions: members only, asked people must be members, edit, pause, delete, logged",
  async () => {
    as(ids.an);
    expect(await c.createQuestion(projectId, toolId, {}, ask())).toEqual({
      ok: true,
    });
    expect(
      await c.createQuestion(projectId, toolId, {}, ask({}, [ids.stranger])),
    ).toHaveProperty("error"); // not on the project
    expect(
      await c.createQuestion(projectId, otherToolId, {}, ask()),
    ).toHaveProperty("error"); // another project's tool
    expect(
      await c.createQuestion(projectId, toolId, {}, ask({ text: " " })),
    ).toHaveProperty("error");
    const [first] = await q.listQuestions(toolId);
    expect(first).toMatchObject({
      text: "Hôm nay bạn làm gì?",
      frequency: "daily",
      weekdays: [1, 2],
      atTime: "09:00",
      paused: false,
    });
    expect(first.asked.map((p) => p.name)).toEqual(["Bình"]);

    expect(
      await c.updateQuestion(
        projectId,
        first.id,
        {},
        ask(
          {
            text: "Tuần này có gì khó?",
            frequency: "weekly",
            weekday: "5",
            when: "evening",
          },
          [ids.an, ids.binh],
        ),
      ),
    ).toEqual({ ok: true });
    expect(
      await c.updateQuestion(otherProjectId, first.id, {}, ask()),
    ).toHaveProperty("error"); // wrong project
    const [edited] = await q.listQuestions(toolId);
    expect(edited).toMatchObject({
      text: "Tuần này có gì khó?",
      frequency: "weekly",
      weekdays: [5],
      atTime: "16:30",
    });
    expect(edited.asked).toHaveLength(2);

    expect(
      await c.setQuestionPaused(otherProjectId, first.id, true),
    ).toHaveProperty("error");
    expect(await c.setQuestionPaused(projectId, first.id, true)).toEqual({
      ok: true,
    });
    expect((await q.listQuestions(toolId))[0].paused).toBe(true);
    expect(await c.setQuestionPaused(projectId, first.id, false)).toEqual({
      ok: true,
    });

    expect(await c.deleteQuestion(otherProjectId, first.id)).toHaveProperty(
      "error",
    );
    expect(await c.deleteQuestion(projectId, first.id)).toEqual({ ok: true });
    expect(await c.deleteQuestion(projectId, first.id)).toHaveProperty("error"); // already gone
    expect(await q.listQuestions(toolId)).toHaveLength(0);
    expect(await db.select().from(s.checkinAskees)).not.toContainEqual(
      expect.objectContaining({ questionId: first.id }),
    );
    const verbs = (await acts()).map((a) => `${a.subjectType}:${a.verb}`);
    expect(verbs.filter((v) => v === "checkin_question:added")).toHaveLength(1); // the refused ones wrote nothing
    expect(verbs).toContain("checkin_question:deleted");

    // a stranger is turned away; a removed tool is read-only
    as(ids.stranger);
    await expect(
      c.createQuestion(projectId, toolId, {}, ask()),
    ).rejects.toThrow("NOT_FOUND");
    as(ids.an);
    await c.createQuestion(projectId, toolId, {}, ask());
    const [left] = await q.listQuestions(toolId);
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolId));
    expect(await c.createQuestion(projectId, toolId, {}, ask())).toHaveProperty(
      "error",
    );
    expect(
      await c.updateQuestion(projectId, left.id, {}, ask()),
    ).toHaveProperty("error");
    expect(await c.deleteQuestion(projectId, left.id)).toHaveProperty("error");
  },
);
