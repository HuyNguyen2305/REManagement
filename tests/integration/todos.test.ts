import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// To-do lists and to-dos against the real test database. Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  me: crypto.randomUUID(),
  friend: crypto.randomUUID(),
  outsider: crypto.randomUUID(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const requireMember = async () => ({ user: { id: ids.me }, project: {} });
  return {
    requireMember,
    toolGate: async (
      p: string,
      t: string,
      k: Parameters<typeof findTool>[2],
    ) => {
      const tool = await findTool(p, t, k);
      return tool ? { user: { id: ids.me }, tool } : null;
    },
  };
});

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
const toolOf: Record<string, string> = {}; // project id -> its To-dos tool
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let actions: typeof import("@/server/todos/actions");
let q: typeof import("@/server/todos/queries");

const form = (entries: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries))
    for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  actions = await import("@/server/todos/actions");
  q = await import("@/server/todos/queries");
  for (const [id, name] of [
    [ids.me, "Me"],
    [ids.friend, "Friend"],
    [ids.outsider, "Outsider"],
  ] as const)
    await db
      .insert(s.users)
      .values({ id, email: `todo-${id}@example.test`, name });
  const project = async (name: string) => {
    const [row] = await db
      .insert(s.projects)
      .values({ name, createdById: ids.me })
      .returning({ id: s.projects.id });
    const [tool] = await db
      .insert(s.projectTools)
      .values({ projectId: row.id, kind: "todos", name: "To-dos" })
      .returning({ id: s.projectTools.id });
    toolOf[row.id] = tool.id;
    return row.id;
  };
  projectId = await project("Todo test");
  otherProjectId = await project("Other");
  await db.insert(s.memberships).values([
    { projectId, userId: ids.me },
    { projectId, userId: ids.friend },
  ]);
});

afterAll(async () => {
  if (!live) return;
  for (const id of [projectId, otherProjectId])
    await db.delete(s.projects).where(eq(s.projects.id, id));
  for (const id of [ids.me, ids.friend, ids.outsider])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d("a list and a to-do with two assignees are saved and logged", async () => {
  expect(
    await actions.createList(
      projectId,
      toolOf[projectId],
      {},
      form({ name: "Phase 1" }),
    ),
  ).toEqual({ ok: true });
  const [list] = await q.listTodoLists(toolOf[projectId]);
  expect(list.name).toBe("Phase 1");

  expect(
    await actions.createTodo(
      projectId,
      list.id,
      {},
      form({
        title: "Lắp đèn",
        notes: "tầng 2",
        dueOn: "2026-12-24",
        assignee: [ids.me, ids.friend],
      }),
    ),
  ).toEqual({ ok: true });

  const [after] = await q.listTodoLists(toolOf[projectId]);
  const todo = after.todos[0];
  expect(todo).toMatchObject({
    title: "Lắp đèn",
    dueOn: "2026-12-24",
    hasNotes: true,
  });
  expect(todo.assignees.map((a) => a.name)).toEqual(["Friend", "Me"]);

  const rows = await db
    .select()
    .from(s.activity)
    .where(eq(s.activity.projectId, projectId));
  expect(rows.map((r) => r.summary).sort()).toEqual([
    "added a to-do: Lắp đèn",
    "added the to-do list Phase 1",
  ]);
});

d("someone outside the project can't be assigned", async () => {
  const [list] = await q.listTodoLists(toolOf[projectId]);
  const result = await actions.createTodo(
    projectId,
    list.id,
    {},
    form({ title: "x", assignee: [ids.outsider] }),
  );
  expect(result).toHaveProperty("error");
  expect((await q.listTodoLists(toolOf[projectId]))[0].todos).toHaveLength(1);
});

d("editing replaces the assignees and the due date", async () => {
  const [list] = await q.listTodoLists(toolOf[projectId]);
  const id = list.todos[0].id;
  expect(
    await actions.updateTodo(
      projectId,
      id,
      {},
      form({ title: "Lắp đèn chùm", assignee: [ids.friend] }),
    ),
  ).toEqual({ ok: true });
  const todo = await q.getTodo(projectId, id);
  expect(todo).toMatchObject({
    title: "Lắp đèn chùm",
    dueOn: null,
    notes: "",
    authorName: "Me",
  });
  expect(todo?.assignees.map((a) => a.name)).toEqual(["Friend"]);
});

d("a to-do or list from another project is out of reach", async () => {
  const [list] = await q.listTodoLists(toolOf[projectId]);
  const id = list.todos[0].id;
  // Same ids through the other project: nothing found, nothing changed.
  expect(await q.getTodo(otherProjectId, id)).toBeNull();
  expect(
    await actions.updateTodo(otherProjectId, id, {}, form({ title: "hijack" })),
  ).toHaveProperty("error");
  expect(
    await actions.createTodo(otherProjectId, list.id, {}, form({ title: "x" })),
  ).toHaveProperty("error");
  expect((await q.getTodo(projectId, id))?.title).toBe("Lắp đèn chùm");
});

d("nothing can be added while the To-dos tool is off", async () => {
  const remove = (at: Date | null) =>
    db
      .update(s.projectTools)
      .set({ removedAt: at })
      .where(eq(s.projectTools.id, toolOf[projectId]));
  await remove(new Date());
  try {
    expect(
      await actions.createList(
        projectId,
        toolOf[projectId],
        {},
        form({ name: "Nope" }),
      ),
    ).toHaveProperty("error");
  } finally {
    await remove(null);
  }
  expect(await q.listTodoLists(toolOf[projectId])).toHaveLength(1);
});

d(
  "completing logs once, reopening leaves no trace, and the list folds it away",
  async () => {
    const [list] = await q.listTodoLists(toolOf[projectId]);
    const id = list.todos[0].id;
    expect(await actions.setTodoDone(projectId, id, true)).toEqual({
      ok: true,
    });
    const [done] = await q.listTodoLists(toolOf[projectId]);
    expect(done.todos).toHaveLength(0);
    expect(done.completed.map((t) => t.id)).toEqual([id]);
    expect((await q.getTodo(projectId, id))?.completedByName).toBe("Me");

    expect(await actions.setTodoDone(projectId, id, false)).toEqual({
      ok: true,
    });
    expect((await q.listTodoLists(toolOf[projectId]))[0].todos).toHaveLength(1);
    expect((await q.getTodo(projectId, id))?.completedAt).toBeNull();

    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.projectId, projectId));
    expect(rows.filter((r) => r.verb === "completed")).toHaveLength(1);
  },
);

d(
  "comments are saved, counted and logged; other projects can't reach them",
  async () => {
    const [list] = await q.listTodoLists(toolOf[projectId]);
    const id = list.todos[0].id;
    expect(
      await actions.addTodoComment(
        projectId,
        id,
        {},
        form({ body: "Xong rồi" }),
      ),
    ).toEqual({ posted: 1 });
    expect(
      await actions.addTodoComment(projectId, id, {}, form({ body: "  " })),
    ).toHaveProperty("error");
    const todo = await q.getTodo(projectId, id);
    expect(todo?.comments.map((c) => [c.authorName, c.body])).toEqual([
      ["Me", "Xong rồi"],
    ]);
    expect(
      (await q.listTodoLists(toolOf[projectId]))[0].todos[0].commentCount,
    ).toBe(1);

    expect(
      await actions.addTodoComment(otherProjectId, id, {}, form({ body: "x" })),
    ).toHaveProperty("error");
    expect(await actions.setTodoDone(otherProjectId, id, true)).toHaveProperty(
      "error",
    );
    expect((await q.getTodo(projectId, id))?.completedAt).toBeNull();
  },
);

d(
  "My Tasks lists my open to-dos by due date, and only in projects I can see",
  async () => {
    const me = { id: ids.me, role: "member" as const };
    const mine = async () =>
      (await q.listMyTodos(me)).flatMap((g) => g.todos.map((t) => t.title));
    const add = async (
      project: string,
      title: string,
      assignee: string,
      dueOn = "",
    ) => {
      await actions.createList(
        project,
        toolOf[project],
        {},
        form({ name: "Mine" }),
      );
      const list = (await q.listTodoLists(toolOf[project])).find(
        (l) => l.name === "Mine",
      )!;
      await actions.createTodo(
        project,
        list.id,
        {},
        form({ title, assignee, dueOn }),
      );
      return (await q.listTodoLists(toolOf[project]))
        .flatMap((l) => l.todos)
        .find((t) => t.title === title)!.id;
    };

    await add(projectId, "No date", ids.me);
    await add(projectId, "Due", ids.me, "2026-12-24");
    await add(projectId, "Friend's", ids.friend);
    const doneId = await add(projectId, "Done", ids.me);
    await actions.setTodoDone(projectId, doneId, true);
    expect(await mine()).toEqual(["Due", "No date"]);

    // A project I'm not in: its to-dos stay hidden (the assignee row alone is not enough).
    await db
      .insert(s.memberships)
      .values({ projectId: otherProjectId, userId: ids.friend });
    await add(otherProjectId, "Elsewhere", ids.friend);
    await db.insert(s.todoAssignees).values({
      todoId: (await q.listTodoLists(toolOf[otherProjectId]))[0].todos[0].id,
      userId: ids.me,
    });
    expect(await mine()).toEqual(["Due", "No date"]);
    // An Admin passes the membership rule, but not the tool-off rule.
    expect(
      (await q.listMyTodos({ id: ids.me, role: "admin" })).flatMap((g) =>
        g.todos.map((t) => t.title),
      ),
    ).toContain("Elsewhere");
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolOf[otherProjectId]));
    expect(
      (await q.listMyTodos({ id: ids.me, role: "admin" })).flatMap((g) =>
        g.todos.map((t) => t.title),
      ),
    ).not.toContain("Elsewhere");
  },
);

d(
  "completing twice logs once; the home preview shows two lists of open to-dos",
  async () => {
    await actions.createList(
      projectId,
      toolOf[projectId],
      {},
      form({ name: "Second" }),
    );
    await actions.createList(
      projectId,
      toolOf[projectId],
      {},
      form({ name: "Third" }),
    );
    const lists = await q.listTodoLists(toolOf[projectId]);
    const list = lists.find((l) => l.name === "Second")!;
    await actions.createTodo(projectId, list.id, {}, form({ title: "Twice" }));
    const id = (await q.listTodoLists(toolOf[projectId]))
      .flatMap((l) => l.todos)
      .find((t) => t.title === "Twice")!.id;
    await actions.setTodoDone(projectId, id, true);
    const first = (await q.getTodo(projectId, id))?.completedAt;
    expect(await actions.setTodoDone(projectId, id, true)).toEqual({
      ok: true,
    });
    expect((await q.getTodo(projectId, id))?.completedAt).toEqual(first);
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, id));
    expect(rows.filter((r) => r.verb === "completed")).toHaveLength(1);

    const preview = await q.listTodoPreview(toolOf[projectId]);
    expect(preview).toHaveLength(2);
    expect(preview.flatMap((l) => l.todos.map((t) => t.id))).not.toContain(id);
  },
);
