import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Move, Copy and Close comments of a card against the real test database. Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  an: crypto.randomUUID(),
  binh: crypto.randomUUID(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", async () => {
  const requireMember = async () => ({
    user: { id: ids.an, role: "member" },
    project: {},
  });
  return { requireMember, toolGate: async () => null };
});

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let cards: typeof import("@/server/cards/actions");
let q: typeof import("@/server/cards/queries");
const t = { a: "", b: "", other: "" }; // two tables of the project, one of another project
const col = { a1: "", a2: "", b1: "", other: "" };

const makeTable = async (project: string, name: string, columns: string[]) => {
  const [tool] = await db
    .insert(s.projectTools)
    .values({ projectId: project, kind: "cards", name })
    .returning({ id: s.projectTools.id });
  const rows = await db
    .insert(s.cardColumns)
    .values(
      columns.map((c, i) => ({
        projectId: project,
        toolId: tool.id,
        name: c,
        position: i,
      })),
    )
    .returning({ id: s.cardColumns.id });
  return { tool: tool.id, columns: rows.map((r) => r.id) };
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  cards = await import("@/server/cards/actions");
  q = await import("@/server/cards/queries");
  await db.insert(s.users).values([
    { id: ids.an, email: `xfer-${ids.an}@example.test`, name: "An" },
    { id: ids.binh, email: `xfer-${ids.binh}@example.test`, name: "Bình" },
  ]);
  [{ id: projectId }, { id: otherProjectId }] = await db
    .insert(s.projects)
    .values([
      { name: "Transfer test", createdById: ids.an },
      { name: "Transfer test other", createdById: ids.an },
    ])
    .returning({ id: s.projects.id });
  const a = await makeTable(projectId, "Ideas", ["Triage", "Doing"]);
  const b = await makeTable(projectId, "Episodes", ["Planned"]);
  const o = await makeTable(otherProjectId, "Elsewhere", ["Inbox"]);
  t.a = a.tool;
  t.b = b.tool;
  t.other = o.tool;
  [col.a1, col.a2] = a.columns;
  col.b1 = b.columns[0];
  col.other = o.columns[0];
});

afterAll(async () => {
  if (!live) return;
  for (const p of [projectId, otherProjectId])
    await db.delete(s.projects).where(eq(s.projects.id, p));
  for (const u of [ids.an, ids.binh])
    await db.delete(s.users).where(eq(s.users.id, u));
});

d(
  "Move takes the card, its steps and people to another table of the project; Copy makes a fresh one; another project is refused",
  async () => {
    const [card] = await db
      .insert(s.cards)
      .values({
        projectId,
        toolId: t.a,
        columnId: col.a1,
        title: "Gốc",
        notes: "<p>ghi chú</p>",
        dueOn: "2026-12-20",
        createdById: ids.binh,
      })
      .returning({ id: s.cards.id });
    await db
      .insert(s.cardAssignees)
      .values({ cardId: card.id, userId: ids.binh });
    await db.insert(s.cardSteps).values([
      {
        cardId: card.id,
        projectId,
        title: "bước 1",
        position: 0,
        completedAt: new Date(),
      },
      { cardId: card.id, projectId, title: "bước 2", position: 1 },
    ]);
    await db
      .insert(s.cardComments)
      .values({ cardId: card.id, authorId: ids.binh, body: "cũ" });

    // The targets list shows both tables of this project and no other project's.
    const targets = await q.listCardTargets(projectId);
    expect(targets.map((x) => x.name)).toEqual(
      expect.arrayContaining(["Ideas", "Episodes"]),
    );
    expect(targets.flatMap((x) => x.columns.map((c) => c.id))).not.toContain(
      col.other,
    );

    // Copy: same content, steps all open, no comments, "added by" the copier, the original stays.
    const copied = await cards.copyCard(projectId, card.id, col.b1);
    expect(copied.ok).toBe(true);
    const copy = (await q.getBoard(t.b))[0].cards[0];
    const got = (await q.getCard(projectId, copy.id))!;
    expect(got).toMatchObject({
      title: "Gốc",
      notes: "<p>ghi chú</p>",
      dueOn: "2026-12-20",
      authorName: "An",
    });
    expect(got.assignees.map((p) => p.name)).toEqual(["Bình"]);
    expect(got.steps.map((x) => [x.title, x.completedAt])).toEqual([
      ["bước 1", null],
      ["bước 2", null],
    ]);
    expect(got.comments).toEqual([]);
    expect((await q.getCard(projectId, card.id))?.toolId).toBe(t.a);

    // Move: the same card (comments and steps come along) now sits in the other table.
    const moved = await cards.moveCardToTable(projectId, card.id, col.b1);
    expect(moved).toEqual({
      ok: true,
      href: `/projects/${projectId}/cards/${t.b}/c/${card.id}`,
    });
    const after = (await q.getCard(projectId, card.id))!;
    expect(after.toolId).toBe(t.b);
    expect(after.columnId).toBe(col.b1);
    expect(after.comments).toHaveLength(1);
    expect(after.steps).toHaveLength(2);

    // Another project's column, or a bad id, is refused.
    expect(
      await cards.moveCardToTable(projectId, card.id, col.other),
    ).toHaveProperty("error");
    expect(await cards.copyCard(projectId, card.id, col.other)).toHaveProperty(
      "error",
    );
    expect(
      await cards.moveCardToTable(projectId, card.id, "nope"),
    ).toHaveProperty("error");

    const acts = await db.query.activity.findMany({
      where: eq(s.activity.projectId, projectId),
    });
    expect(
      acts.some((a) => a.verb === "moved" && a.summary.includes("Episodes")),
    ).toBe(true);
    expect(
      acts.some(
        (a) => a.verb === "added" && a.summary.startsWith("copied the card"),
      ),
    ).toBe(true);
  },
);

d(
  "a card with closed comments refuses new ones until it is opened again",
  async () => {
    const [card] = await db
      .insert(s.cards)
      .values({
        projectId,
        toolId: t.a,
        columnId: col.a2,
        title: "Đóng",
        createdById: ids.an,
      })
      .returning({ id: s.cards.id });
    const comment = () => {
      const f = new FormData();
      f.set("body", "xin chào");
      return cards.addCardComment(projectId, card.id, {}, f);
    };
    expect(await comment()).toHaveProperty("posted");
    expect(await cards.setCommentsClosed(projectId, card.id, true)).toEqual({
      ok: true,
    });
    expect(await comment()).toHaveProperty("error");
    expect((await q.getCard(projectId, card.id))?.comments).toHaveLength(1); // the old one stays
    await cards.setCommentsClosed(projectId, card.id, false);
    expect(await comment()).toHaveProperty("posted");
  },
);
