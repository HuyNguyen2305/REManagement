import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Card Table against the real test database (needs migration 0024). Read .env.local directly: a blank .env would otherwise win.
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
    toolGate: async (projectId: string, toolId: string, kind: "cards") => {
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
let cards: typeof import("@/server/cards/actions");
let q: typeof import("@/server/cards/queries");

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
  cards = await import("@/server/cards/actions");
  q = await import("@/server/cards/queries");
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
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "cards", name: "Chat" })
    .returning({ id: s.projectTools.id });
  [{ id: otherToolId }] = await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "cards", name: "Chat" })
    .returning({ id: s.projectTools.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  for (const id of [ids.an, ids.binh, ids.stranger])
    await db.delete(s.users).where(eq(s.users.id, id));
});

const titles = async () =>
  (await q.getBoard(toolId)).map((c) => [c.name, c.cards.map((x) => x.title)]);

d(
  "a new tool gets the default columns; cards are added, moved and ordered",
  async () => {
    as(ids.an);
    await db.insert(s.cardColumns).values(
      ["Triage", "Doing"].map((name, i) => ({
        projectId,
        toolId,
        name,
        kind: i === 0 ? "triage" : "column",
      })),
    );
    const cols = await q.getBoard(toolId);
    const [triage, doing] = cols.map((c) => c.id);
    for (const t of ["a", "b", "c"])
      expect(
        await cards.createCard(
          projectId,
          toolId,
          {},
          form({ title: t, column: triage }),
        ),
      ).toEqual({ ok: true });
    expect(await titles()).toEqual([
      ["Triage", ["a", "b", "c"]],
      ["Doing", []],
    ]);

    const [a, , c] = (await q.getBoard(toolId))[0].cards;
    await cards.moveCard(projectId, c.id, triage, 0); // within the column
    await cards.moveCard(projectId, a.id, doing, 99); // to another column, clamped to the end
    expect(await titles()).toEqual([
      ["Triage", ["c", "b"]],
      ["Doing", ["a"]],
    ]);

    const acts = await db.query.activity.findMany({
      where: eq(s.activity.projectId, projectId),
    });
    expect(acts.filter((x) => x.verb === "moved")).toHaveLength(1); // only the move to another column
    expect(acts.filter((x) => x.verb === "added")).toHaveLength(3);
  },
);

d(
  "a column of another tool, a stranger, or a bad title is refused",
  async () => {
    as(ids.an);
    const [other] = await db
      .insert(s.cardColumns)
      .values({ projectId: otherProjectId, toolId: otherToolId, name: "X" })
      .returning({ id: s.cardColumns.id });
    const [mine] = (await q.getBoard(toolId))[0].cards;
    expect(
      await cards.moveCard(projectId, mine.id, other.id, 0),
    ).toHaveProperty("error");
    expect(
      await cards.createCard(
        projectId,
        toolId,
        {},
        form({ title: "x", column: other.id }),
      ),
    ).toHaveProperty("error");
    expect(
      await cards.createCard(
        projectId,
        toolId,
        {},
        form({ title: " ", column: other.id }),
      ),
    ).toHaveProperty("error");
    expect(
      await cards.moveCard(otherProjectId, mine.id, other.id, 0),
    ).toHaveProperty("error");
    as(ids.stranger);
    await expect(cards.deleteCard(projectId, mine.id)).rejects.toThrow(
      "NOT_FOUND",
    );
    as(ids.an);
  },
);

d(
  "columns: add, reorder, only an empty added column can be deleted",
  async () => {
    as(ids.an);
    await cards.createColumn(projectId, toolId, {}, form({ name: "Review" }));
    await cards.createColumn(projectId, toolId, {}, form({ name: "Ship" }));
    const board = await q.getBoard(toolId);
    const names = board.map((c) => c.name);
    expect(names).toEqual(["Triage", "Doing", "Review", "Ship"]);
    const ship = board.find((c) => c.name === "Ship")!;
    await cards.moveColumn(projectId, ship.id, 0);
    expect((await q.getBoard(toolId)).map((c) => c.name)).toEqual([
      "Triage",
      "Ship",
      "Doing",
      "Review",
    ]);
    const triage = board[0];
    expect(await cards.moveColumn(projectId, triage.id, 1)).toHaveProperty(
      "error",
    );
    expect(await cards.deleteColumn(projectId, triage.id)).toHaveProperty(
      "error",
    );
    const doing = board.find((c) => c.name === "Doing")!;
    expect(await cards.deleteColumn(projectId, doing.id)).toHaveProperty(
      "error",
    ); // has a card
    expect(await cards.deleteColumn(projectId, ship.id)).toEqual({ ok: true });
    expect(
      await cards.renameColumn(
        projectId,
        doing.id,
        {},
        form({ name: "Đang làm" }),
      ),
    ).toEqual({ ok: true });
    expect(
      await cards.setColumnColor(projectId, doing.id, "teal"),
    ).toHaveProperty("error");
    expect(await cards.setColumnColor(projectId, doing.id, "green")).toEqual({
      ok: true,
    });
  },
);

d("deleting a card removes it and writes Activity", async () => {
  as(ids.an);
  const [first] = (await q.getBoard(toolId))[0].cards;
  expect(await cards.deleteCard(projectId, first.id)).toEqual({ ok: true });
  expect(await cards.deleteCard(projectId, first.id)).toHaveProperty("error");
  const acts = await db.query.activity.findMany({
    where: eq(s.activity.projectId, projectId),
  });
  expect(
    acts.some((a) => a.subjectType === "card" && a.verb === "deleted"),
  ).toBe(true);
});
