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
    const [first, second] = await q.listObjectives(projectId, toolId);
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
    let [obj] = await q.listObjectives(projectId, toolId);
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
    [obj] = await q.listObjectives(projectId, toolId);
    expect(obj.id).toBe(second.id);
    const [again] = (await q.listObjectives(projectId, toolId)).filter(
      (o) => o.id === first.id,
    );
    expect(again.keyResults.map((k) => k.title)).toEqual(["Có giá", "Đủ mẫu"]);

    // dragging: straight to a place (and back, so what follows is unchanged)
    await r.moveObjective(projectId, second.id, 1);
    expect(
      (await q.listObjectives(projectId, toolId)).map((o) => o.id)[1],
    ).toBe(second.id);
    await r.moveObjective(projectId, second.id, 0);
    expect((await q.listObjectives(projectId, toolId))[0].id).toBe(second.id);
    await r.moveKeyResult(projectId, k2.id, 1);
    const dragged = (await q.listObjectives(projectId, toolId)).find(
      (o) => o.id === first.id,
    );
    expect(dragged?.keyResults.map((k) => k.title)).toEqual([
      "Đủ mẫu",
      "Có giá",
    ]);
    await r.moveKeyResult(projectId, k2.id, 0);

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
    const [left] = await q.listObjectives(projectId, toolId);
    expect(
      await r.updateObjective(projectId, left.id, {}, form({ title: "y" })),
    ).toHaveProperty("error");
  },
);

d(
  "links: to-dos, cards and events of this project only, once each, cascade, one Activity row",
  async () => {
    as(ids.an);
    const [{ id: rmId }] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "roadmap", name: "Roadmap links" })
      .returning({ id: s.projectTools.id });
    const [todoTool, cardTool, eventTool] = await db
      .insert(s.projectTools)
      .values([
        { projectId, kind: "todos", name: "To-dos" },
        { projectId, kind: "cards", name: "Card Table" },
        { projectId, kind: "schedule", name: "Calendar" },
      ])
      .returning({ id: s.projectTools.id });
    const [otherTodoTool] = await db
      .insert(s.projectTools)
      .values({ projectId: otherProjectId, kind: "todos", name: "To-dos" })
      .returning({ id: s.projectTools.id });
    const mk = async (pid: string, tid: string) => {
      const [list] = await db
        .insert(s.todoLists)
        .values({ projectId: pid, toolId: tid, name: "L", createdById: ids.an })
        .returning({ id: s.todoLists.id });
      const [todo] = await db
        .insert(s.todos)
        .values({
          listId: list.id,
          projectId: pid,
          title: "Lắp đèn",
          createdById: ids.an,
        })
        .returning({ id: s.todos.id });
      return todo.id;
    };
    const todoId = await mk(projectId, todoTool.id);
    const foreignTodo = await mk(otherProjectId, otherTodoTool.id);
    const [open, done] = await db
      .insert(s.cardColumns)
      .values([
        { projectId, toolId: cardTool.id, name: "Doing", kind: "column" },
        { projectId, toolId: cardTool.id, name: "Done", kind: "done" },
      ])
      .returning({ id: s.cardColumns.id });
    const [card, doneCard] = await db
      .insert(s.cards)
      .values([
        {
          projectId,
          toolId: cardTool.id,
          columnId: open.id,
          title: "Chọn đèn",
          createdById: ids.an,
        },
        {
          projectId,
          toolId: cardTool.id,
          columnId: done.id,
          title: "Đã xong",
          createdById: ids.an,
        },
      ])
      .returning({ id: s.cards.id });
    const [pastEvent] = await db
      .insert(s.events)
      .values({
        projectId,
        toolId: eventTool.id,
        title: "Họp cũ",
        startOn: "2020-01-01",
        endOn: "2020-01-02",
        createdById: ids.an,
      })
      .returning({ id: s.events.id });

    await r.createObjective(projectId, rmId, {}, form({ title: "Mục tiêu" }));
    const [obj] = await q.listObjectives(projectId, rmId);
    await r.createKeyResult(projectId, obj.id, {}, form({ title: "Kết quả" }));
    const kr = (await q.listObjectives(projectId, rmId))[0].keyResults[0];

    expect(await r.addLink(projectId, kr.id, "todo", todoId)).toEqual({
      ok: true,
    });
    expect(await r.addLink(projectId, kr.id, "todo", todoId)).toEqual({
      error: "That is already linked.",
    });
    expect(
      await r.addLink(projectId, kr.id, "todo", foreignTodo),
    ).toHaveProperty("error"); // another project's to-do
    expect(
      await r.addLink(otherProjectId, kr.id, "todo", todoId),
    ).toHaveProperty("error"); // wrong project for the key result
    expect(await r.addLink(projectId, kr.id, "task", todoId)).toHaveProperty(
      "error",
    ); // unknown kind
    expect(await r.addLink(projectId, kr.id, "card", todoId)).toHaveProperty(
      "error",
    ); // a to-do id is not a card
    expect(await r.addLink(projectId, kr.id, "card", card.id)).toEqual({
      ok: true,
    });
    await r.addLink(projectId, kr.id, "card", doneCard.id);
    await r.addLink(projectId, kr.id, "event", pastEvent.id);

    const links = (await q.listObjectives(projectId, rmId))[0].keyResults[0]
      .links;
    expect(links.map((l) => [l.kind, l.title, l.done])).toEqual([
      ["todo", "Lắp đèn", false],
      ["card", "Chọn đèn", false],
      ["card", "Đã xong", true], // a card in the Done column
      ["event", "Họp cũ", true], // an event in the past
    ]);
    expect(links[0].href).toBe(
      `/projects/${projectId}/todos/${todoTool.id}/${todoId}`,
    );

    // search finds this project's items, accents ignored, and not the other project's
    expect(
      (await r.searchLinkTargets(projectId, "todo", "lap den")).map(
        (x) => x.id,
      ),
    ).toEqual([todoId]);
    expect(await r.searchLinkTargets(projectId, "task", "x")).toEqual([]);

    const verbs = (await acts()).filter((a) => a.verb === "linked");
    expect(verbs).toHaveLength(4); // the refused ones wrote nothing

    // finishing the to-do changes the link's state; deleting an item removes its link
    await db
      .update(s.todos)
      .set({ completedAt: new Date() })
      .where(eq(s.todos.id, todoId));
    expect(
      (await q.listObjectives(projectId, rmId))[0].keyResults[0].links[0].done,
    ).toBe(true);
    await db.delete(s.cards).where(eq(s.cards.id, card.id));
    expect(
      (await q.listObjectives(projectId, rmId))[0].keyResults[0].links,
    ).toHaveLength(3);

    // remove: another project cannot, the project can, nothing is logged
    const [first] = (await q.listObjectives(projectId, rmId))[0].keyResults[0]
      .links;
    expect(await r.removeLink(otherProjectId, first.id)).toHaveProperty(
      "error",
    );
    expect(await r.removeLink(projectId, first.id)).toEqual({ ok: true });
    expect((await acts()).filter((a) => a.verb === "linked")).toHaveLength(4);

    // a stranger is turned away; a removed Roadmap tool is read-only
    as(ids.stranger);
    await expect(
      r.addLink(projectId, kr.id, "event", pastEvent.id),
    ).rejects.toThrow("NOT_FOUND");
    as(ids.an);
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, rmId));
    expect(
      await r.addLink(projectId, kr.id, "event", pastEvent.id),
    ).toHaveProperty("error");
    const [rest] = (await q.listObjectives(projectId, rmId))[0].keyResults[0]
      .links;
    expect(await r.removeLink(projectId, rest.id)).toHaveProperty("error");
  },
);

d(
  "objective comments: any member comments (logged), blank and other project refused, counted, gone with the objective",
  async () => {
    as(ids.an);
    const [{ id: toolId }] = await db // its own tool: an earlier test leaves the shared one switched off
      .insert(s.projectTools)
      .values({ projectId, kind: "roadmap", name: "Comments" })
      .returning({ id: s.projectTools.id });
    const [o] = await db
      .insert(s.objectives)
      .values({ projectId, toolId, title: "Bình luận", createdById: ids.an })
      .returning({ id: s.objectives.id });
    const say = (body: string) => form({ body });
    as(ids.binh);
    expect(await r.addObjectiveComment(projectId, o.id, {}, say("Ổn"))).toEqual(
      { posted: 1 },
    );
    expect(
      await r.addObjectiveComment(projectId, o.id, {}, say("  ")),
    ).toHaveProperty("error");
    expect(
      await r.addObjectiveComment(otherProjectId, o.id, {}, say("x")),
    ).toHaveProperty("error");
    expect(
      (await acts()).filter(
        (a) => a.subjectId === o.id && a.verb === "commented",
      ),
    ).toHaveLength(1);

    const page = await q.getObjective(projectId, toolId, o.id);
    expect(page?.comments.map((c) => [c.authorName, c.body])).toEqual([
      ["Bình", "Ổn"],
    ]);
    expect(await q.getObjective(otherProjectId, otherToolId, o.id)).toBeNull();
    expect(await q.getObjective(projectId, otherToolId, o.id)).toBeNull();
    const list = await q.listObjectives(projectId, toolId);
    expect(list.find((x) => x.id === o.id)?.comments).toBe(1);

    as(ids.stranger);
    await expect(
      r.addObjectiveComment(projectId, o.id, {}, say("x")),
    ).rejects.toThrow("NOT_FOUND");

    await db.delete(s.objectives).where(eq(s.objectives.id, o.id));
    expect(
      await db
        .select()
        .from(s.objectiveComments)
        .where(eq(s.objectiveComments.objectiveId, o.id)),
    ).toHaveLength(0);
  },
);

d(
  "roadmap chips: an item shows the key results it is linked to, not those of another item, project or a switched-off roadmap",
  async () => {
    as(ids.an);
    const [rm] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "roadmap", name: "Chips" })
      .returning({ id: s.projectTools.id });
    const [todoTool] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "todos", name: "To-dos chips" })
      .returning({ id: s.projectTools.id });
    const [list] = await db
      .insert(s.todoLists)
      .values({
        projectId,
        toolId: todoTool.id,
        name: "L",
        createdById: ids.an,
      })
      .returning({ id: s.todoLists.id });
    const [linked, other] = await db
      .insert(s.todos)
      .values(
        ["Có liên kết", "Không"].map((title) => ({
          listId: list.id,
          projectId,
          title,
          createdById: ids.an,
        })),
      )
      .returning({ id: s.todos.id });
    const [o] = await db
      .insert(s.objectives)
      .values({
        projectId,
        toolId: rm.id,
        title: "Mục tiêu",
        createdById: ids.an,
      })
      .returning({ id: s.objectives.id });
    const [k] = await db
      .insert(s.keyResults)
      .values({
        projectId,
        toolId: rm.id,
        objectiveId: o.id,
        title: "Kết quả",
      })
      .returning({ id: s.keyResults.id });
    await db.insert(s.roadmapLinks).values({
      projectId,
      toolId: rm.id,
      keyResultId: k.id,
      todoId: linked.id,
      createdById: ids.an,
    });
    expect(await q.listRoadmapOf(projectId, "todo", linked.id)).toEqual([
      {
        key: `${o.id}:Kết quả`,
        objective: "Mục tiêu",
        keyResult: "Kết quả",
        href: `/projects/${projectId}/roadmap/${rm.id}/o/${o.id}`,
      },
    ]);
    expect(await q.listRoadmapOf(projectId, "todo", other.id)).toEqual([]);
    expect(await q.listRoadmapOf(projectId, "card", linked.id)).toEqual([]);
    expect(await q.listRoadmapOf(otherProjectId, "todo", linked.id)).toEqual(
      [],
    );
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, rm.id));
    expect(await q.listRoadmapOf(projectId, "todo", linked.id)).toEqual([]);
  },
);
