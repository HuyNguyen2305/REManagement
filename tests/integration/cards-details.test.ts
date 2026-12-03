import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Card Table against the real test database (needs migrations 0024 and 0025). Read .env.local directly: a blank .env would otherwise win.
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
  await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "cards", name: "Cards" });
  await db.insert(s.memberships).values([
    { projectId, userId: ids.an },
    { projectId, userId: ids.binh },
  ]);
  const { DEFAULT_COLUMNS } = await import("@/lib/cards");
  await db
    .insert(s.cardColumns)
    .values(DEFAULT_COLUMNS.map((c) => ({ ...c, projectId, toolId })));
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  for (const id of [ids.an, ids.binh, ids.stranger])
    await db.delete(s.users).where(eq(s.users.id, id));
});

const mkCard = async (title: string, column: string) => {
  await cards.createCard(projectId, toolId, {}, form({ title, column }));
  const board = await q.getBoard(toolId);
  return board.flatMap((c) => c.cards).find((c) => c.title === title)!;
};

const board = () => q.getBoard(toolId);

d(
  "a card form sets people, due day and cleaned notes; strangers and bad data are refused",
  async () => {
    as(ids.an);
    const [triage] = await board();
    const card = await mkCard("Thiết kế đèn", triage.id);
    const ok = form({
      title: "Thiết kế đèn sảnh",
      dueOn: "2026-12-24",
      notes: "<p>Xin chào <script>alert(1)</script><strong>cả nhà</strong></p>",
    });
    ok.append("assignee", ids.an);
    ok.append("assignee", ids.binh);
    expect(await cards.updateCard(projectId, card.id, {}, ok)).toEqual({
      ok: true,
    });

    const got = await q.getCard(projectId, card.id);
    expect(got?.title).toBe("Thiết kế đèn sảnh");
    expect(got?.dueOn).toBe("2026-12-24");
    expect(got?.notes).not.toContain("script");
    expect(got?.notes).toContain("<strong>cả nhà</strong>");
    expect(got?.assignees.map((a) => a.name).sort()).toEqual(["An", "Bình"]);

    const withStranger = form({ title: "x" });
    withStranger.append("assignee", ids.stranger); // not a member of the project
    expect(
      await cards.updateCard(projectId, card.id, {}, withStranger),
    ).toHaveProperty("error");
    expect(
      await cards.updateCard(
        projectId,
        card.id,
        {},
        form({ title: "x", dueOn: "2026-02-31" }),
      ),
    ).toHaveProperty("error");
    expect(
      await cards.updateCard(otherProjectId, card.id, {}, form({ title: "x" })),
    ).toHaveProperty("error");

    // an empty form clears people, due day and notes
    expect(
      await cards.updateCard(
        projectId,
        card.id,
        {},
        form({ title: "Thiết kế đèn sảnh" }),
      ),
    ).toEqual({ ok: true });
    const cleared = await q.getCard(projectId, card.id);
    expect(cleared?.assignees).toEqual([]);
    expect(cleared?.dueOn).toBeNull();
  },
);

d(
  "comments are saved, counted on the tile, and refused for another project",
  async () => {
    as(ids.binh);
    const [triage] = await board();
    const card = await mkCard("Có bình luận", triage.id);
    expect(
      await cards.addCardComment(
        projectId,
        card.id,
        {},
        form({ body: "Ổn rồi" }),
      ),
    ).toMatchObject({ posted: 1 });
    expect(
      await cards.addCardComment(projectId, card.id, {}, form({ body: " " })),
    ).toHaveProperty("error");
    expect(
      await cards.addCardComment(
        otherProjectId,
        card.id,
        {},
        form({ body: "x" }),
      ),
    ).toHaveProperty("error");
    const tile = (await board())
      .flatMap((c) => c.cards)
      .find((c) => c.id === card.id);
    expect(tile?.comments).toBe(1);
    expect((await q.getCard(projectId, card.id))?.comments[0].authorName).toBe(
      "Bình",
    );
    as(ids.an);
  },
);

d(
  "subtasks: add, edit, tick, count, delete; people must be members",
  async () => {
    as(ids.an);
    const [triage] = await board();
    const card = await mkCard("Có việc con", triage.id);
    const add = (title: string, extra: Record<string, string> = {}) =>
      cards.addStep(projectId, card.id, {}, form({ title, ...extra }));
    expect(
      await add("Đo mặt bằng", { assignee: ids.binh, dueOn: "2026-12-20" }),
    ).toEqual({ ok: true });
    expect(await add("Chọn đèn")).toEqual({ ok: true });
    expect(await add(" ")).toHaveProperty("error");
    expect(await add("x", { assignee: ids.stranger })).toHaveProperty("error");

    const steps = (await q.getCard(projectId, card.id))!.steps;
    expect(steps.map((x) => x.title)).toEqual(["Đo mặt bằng", "Chọn đèn"]);
    expect(steps[0].assigneeName).toBe("Bình");

    expect(await cards.setStepDone(projectId, steps[0].id, true)).toEqual({
      ok: true,
    });
    let tile = (await board())
      .flatMap((c) => c.cards)
      .find((c) => c.id === card.id);
    expect([tile?.stepsDone, tile?.stepsTotal]).toEqual([1, 2]);
    // A second tick (another tab, a double click) changes nothing and logs nothing more.
    const stamp = async () =>
      (
        await db.query.cardSteps.findFirst({
          where: eq(s.cardSteps.id, steps[0].id),
        })
      )?.completedAt?.getTime();
    const first = await stamp();
    expect(await cards.setStepDone(projectId, steps[0].id, true)).toEqual({
      ok: true,
    });
    expect(await stamp()).toBe(first);
    expect(
      (
        await db.query.activity.findMany({
          where: eq(s.activity.projectId, projectId),
        })
      ).filter((a) => a.subjectType === "card_step" && a.verb === "completed"),
    ).toHaveLength(1);
    expect(await cards.setStepDone(projectId, steps[0].id, false)).toEqual({
      ok: true,
    });

    expect(
      await cards.updateStep(
        projectId,
        steps[1].id,
        {},
        form({ title: "Chọn đèn tường", dueOn: "2026-12-21" }),
      ),
    ).toEqual({ ok: true });
    expect(
      await cards.updateStep(
        otherProjectId,
        steps[1].id,
        {},
        form({ title: "x" }),
      ),
    ).toHaveProperty("error");
    expect(
      await cards.setStepDone(otherProjectId, steps[1].id, true),
    ).toHaveProperty("error");
    expect(await cards.deleteStep(otherProjectId, steps[1].id)).toHaveProperty(
      "error",
    );
    expect(await cards.deleteStep(projectId, steps[1].id)).toEqual({
      ok: true,
    });
    tile = (await board())
      .flatMap((c) => c.cards)
      .find((c) => c.id === card.id);
    expect(tile?.stepsTotal).toBe(1);

    const acts = await db.query.activity.findMany({
      where: eq(s.activity.projectId, projectId),
    });
    expect(
      acts.some((a) => a.subjectType === "card_step" && a.verb === "completed"),
    ).toBe(true);
  },
);

d(
  "On hold: needs the column switch, holds last, resets on a move, off releases",
  async () => {
    as(ids.an);
    const [triage, , , notNow] = await board();
    const [a, b] = [
      await mkCard("Một", triage.id),
      await mkCard("Hai", triage.id),
    ];
    expect(await cards.setCardHold(projectId, a.id, true)).toHaveProperty(
      "error",
    ); // switch is off
    expect(await cards.setColumnHold(projectId, triage.id, true)).toEqual({
      ok: true,
    });
    expect(await cards.setCardHold(projectId, a.id, true)).toEqual({
      ok: true,
    });
    const order = (await board())[0].cards.map((c) => c.title);
    expect(order.indexOf("Hai")).toBeLessThan(order.indexOf("Một")); // held card is last

    await cards.moveCard(projectId, a.id, notNow.id, 0); // another column: hold is reset
    expect((await q.getCard(projectId, a.id))?.onHold).toBe(false);

    await cards.setCardHold(projectId, b.id, true);
    expect(await cards.setColumnHold(projectId, triage.id, false)).toEqual({
      ok: true,
    });
    expect((await q.getCard(projectId, b.id))?.onHold).toBe(false);
  },
);

d(
  "the Not now and Done pages list a column by the day cards were moved; other columns are not rails",
  async () => {
    as(ids.an);
    const cols = await board();
    const notNow = cols.find((c) => c.kind === "not_now")!;
    const rail = await q.getRail(projectId, notNow.id);
    expect(rail?.cards.length).toBeGreaterThan(0);
    expect(rail?.column.kind).toBe("not_now");
    expect(rail?.cards[0].movedAt).toBeInstanceOf(Date);
    expect(await q.getRail(otherProjectId, notNow.id)).toBeNull();
    expect(await q.getRail(projectId, "not-a-uuid")).toBeNull();
  },
);

d(
  "a column with a card cannot be deleted, and a deleted column takes no new card",
  async () => {
    as(ids.an);
    await cards.createColumn(projectId, toolId, {}, form({ name: "Tạm" }));
    const tam = (await board()).find((c) => c.name === "Tạm")!;
    const card = await mkCard("Ở cột tạm", tam.id);
    expect(await cards.deleteColumn(projectId, tam.id)).toHaveProperty("error");
    expect((await q.getCard(projectId, card.id))?.title).toBe("Ở cột tạm"); // still there

    expect(await cards.deleteCard(projectId, card.id)).toEqual({ ok: true });
    expect(await cards.deleteColumn(projectId, tam.id)).toEqual({ ok: true });
    expect(
      await cards.createCard(
        projectId,
        toolId,
        {},
        form({ title: "Muộn", column: tam.id }),
      ),
    ).toHaveProperty("error");
    expect(
      (await board()).flatMap((c) => c.cards).some((c) => c.title === "Muộn"),
    ).toBe(false);
  },
);
