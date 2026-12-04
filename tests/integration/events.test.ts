import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Calendar events against the real test database. Read .env.local directly: a blank .env would otherwise win.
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
      return tool ? { user: (await requireMember()).user, tool } : null;
    },
  };
});

const d = test.skipIf(!live);
let projectId = "";
let toolId = "";
let board2 = ""; // a second Calendar in the same project
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let actions: typeof import("@/server/events/actions");
let q: typeof import("@/server/events/queries");

const form = (o: Record<string, string | string[]>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o))
    for (const x of Array.isArray(v) ? v : [v]) f.append(k, x);
  return f;
};
const base = {
  title: "Họp",
  startOn: "2026-12-10",
  endOn: "2026-12-10",
  startTime: "09:00",
  endTime: "10:00",
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  actions = await import("@/server/events/actions");
  q = await import("@/server/events/queries");
  for (const [id, name] of [
    [ids.me, "Me"],
    [ids.friend, "Friend"],
    [ids.outsider, "Outsider"],
  ] as const)
    await db
      .insert(s.users)
      .values({ id, email: `ev-${id}@example.test`, name });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Event test", createdById: ids.me })
    .returning({ id: s.projects.id });
  const tool = (name: string) =>
    db
      .insert(s.projectTools)
      .values({ projectId, kind: "schedule", name })
      .returning({ id: s.projectTools.id })
      .then((r) => r[0].id);
  toolId = await tool("Calendar");
  board2 = await tool("Site visits");
  await db.insert(s.memberships).values([
    { projectId, userId: ids.me },
    { projectId, userId: ids.friend },
  ]);
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  for (const id of [ids.me, ids.friend, ids.outsider])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d("a link and a circle are saved and read back", async () => {
  const made = await actions.createEvent(
    projectId,
    toolId,
    {},
    form({ ...base, link: "https://meet.google.com/abc", circled: "on" }),
  );
  expect(await q.getEvent(projectId, made.id!)).toMatchObject({
    link: "https://meet.google.com/abc",
    circled: true,
  });
  await actions.deleteEvent(projectId, made.id!);
});

d("a repeating event is one row that shows once per run in range", async () => {
  const made = await actions.createEvent(
    projectId,
    toolId,
    {},
    form({ ...base, repeat: "weekly", repeatUntil: "2026-12-24" }),
  );
  const id = made.id!;
  const list = await q.listEvents(toolId, "2026-12-01", "2027-02-28");
  expect(list.filter((e) => e.id === id).map((e) => e.startOn)).toEqual([
    "2026-12-10",
    "2026-12-17",
    "2026-12-24",
  ]);
  // A range that starts after the first run still finds it, because the row repeats into it.
  expect(
    (await q.listEvents(toolId, "2026-12-20", "2026-12-31")).map(
      (e) => e.startOn,
    ),
  ).toEqual(["2026-12-24"]);
  expect(await q.getEvent(projectId, id)).toMatchObject({
    repeat: "weekly",
    repeatUntil: "2026-12-24",
  });
  await actions.deleteEvent(projectId, id);
});

d(
  "an event is saved with people, listed by range, edited, logged and deleted",
  async () => {
    const made = await actions.createEvent(
      projectId,
      toolId,
      {},
      form({ ...base, participant: [ids.me, ids.friend] }),
    );
    expect(made.ok).toBe(true);
    const id = made.id!;

    const inRange = await q.listEvents(toolId, "2026-12-01", "2026-12-31");
    expect(inRange.map((e) => e.id)).toContain(id);
    expect(
      inRange.find((e) => e.id === id)?.participants.map((p) => p.name),
    ).toEqual(["Friend", "Me"]);
    expect(await q.listEvents(toolId, "2027-01-01", "2027-01-31")).toEqual([]);

    expect(
      await actions.updateEvent(
        projectId,
        id,
        {},
        form({
          ...base,
          title: "Họp lại",
          allDay: "on",
          endOn: "2026-12-11",
          participant: [ids.friend],
        }),
      ),
    ).toMatchObject({ ok: true });
    const got = await q.getEvent(projectId, id);
    expect(got).toMatchObject({
      title: "Họp lại",
      startTime: null,
      endOn: "2026-12-11",
    });
    expect(got?.participants.map((p) => p.name)).toEqual(["Friend"]);

    expect(await actions.deleteEvent(projectId, id)).toEqual({ ok: true });
    expect(await q.getEvent(projectId, id)).toBeNull();
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, id));
    expect(rows.map((r) => r.verb).sort()).toEqual(["added", "deleted"]);
  },
);

d(
  "a non-member participant, a foreign project and a tool that is off are refused",
  async () => {
    expect(
      await actions.createEvent(
        projectId,
        toolId,
        {},
        form({ ...base, participant: [ids.outsider] }),
      ),
    ).toHaveProperty("error");
    const made = await actions.createEvent(projectId, toolId, {}, form(base));
    expect(await q.getEvent(crypto.randomUUID(), made.id!)).toBeNull();
    expect(
      await actions.deleteEvent(crypto.randomUUID(), made.id!),
    ).toHaveProperty("error");
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolId));
    try {
      expect(
        await actions.createEvent(projectId, toolId, {}, form(base)),
      ).toHaveProperty("error");
    } finally {
      await db
        .update(s.projectTools)
        .set({ removedAt: null })
        .where(eq(s.projectTools.id, toolId));
    }
  },
);

d("two Calendars in one project keep their events apart", async () => {
  await actions.createEvent(
    projectId,
    board2,
    {},
    form({ ...base, title: "Elsewhere" }),
  );
  const titles = async (tool: string) =>
    (await q.listEvents(tool, "2026-12-01", "2026-12-31")).map((e) => e.title);
  expect(await titles(board2)).toEqual(["Elsewhere"]);
  expect(await titles(toolId)).not.toContain("Elsewhere");
});

d(
  "an event takes comments, oldest first, logged once each; a removed Calendar refuses them",
  async () => {
    const made = await actions.createEvent(projectId, toolId, {}, form(base));
    const body = (t: string) => {
      const f = new FormData();
      f.set("body", t);
      return f;
    };
    expect(
      await actions.addEventComment(projectId, made.id!, {}, body("Một")),
    ).toEqual({ posted: 1 });
    await actions.addEventComment(projectId, made.id!, {}, body("Hai"));
    const event = await q.getEvent(projectId, made.id!);
    expect(event?.comments.map((c) => c.body)).toEqual(["Một", "Hai"]);
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, made.id!));
    expect(rows.filter((r) => r.verb === "commented")).toHaveLength(2);

    expect(
      await actions.addEventComment(projectId, made.id!, {}, body(" ")),
    ).toHaveProperty("error");
    expect(
      await actions.addEventComment(
        crypto.randomUUID(),
        made.id!,
        {},
        body("x"),
      ),
    ).toHaveProperty("error");
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolId));
    try {
      expect(
        await actions.addEventComment(projectId, made.id!, {}, body("x")),
      ).toHaveProperty("error");
    } finally {
      await db
        .update(s.projectTools)
        .set({ removedAt: null })
        .where(eq(s.projectTools.id, toolId));
    }
  },
);

d("My Events lists upcoming events in my projects only", async () => {
  const me = { id: ids.me, role: "member" as const };
  const mk = (title: string, startOn: string, endOn = startOn) =>
    actions.createEvent(
      projectId,
      toolId,
      {},
      form({ ...base, title, startOn, endOn }),
    );
  await mk("Past", "2026-11-01");
  await mk("Running", "2026-12-01", "2026-12-20");
  await mk("Soon", "2026-12-12");
  const titles = async (v: { id: string; role: "member" | "admin" } = me) =>
    (await q.listMyEvents(v, "2026-12-10"))
      .map((e) => e.title)
      .filter((t) => ["Past", "Running", "Soon"].includes(t)); // other tests leave events in this project
  expect(await titles()).toEqual(["Running", "Soon"]);
  // Not a member: nothing; an Admin: everything open.
  expect(await titles({ id: ids.outsider, role: "member" })).toEqual([]);
  expect(await titles({ id: ids.outsider, role: "admin" })).toEqual([
    "Running",
    "Soon",
  ]);
  // A Calendar switched off hides its events.
  await db
    .update(s.projectTools)
    .set({ removedAt: new Date() })
    .where(eq(s.projectTools.id, toolId));
  try {
    expect(await titles()).toEqual([]);
  } finally {
    await db
      .update(s.projectTools)
      .set({ removedAt: null })
      .where(eq(s.projectTools.id, toolId));
  }
});
