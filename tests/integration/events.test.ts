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
  tools: ["schedule"] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({
    user: { id: ids.me },
    project: { tools: ids.tools },
  }),
}));

const d = test.skipIf(!live);
let projectId = "";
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
    .values({ name: "Event test", createdById: ids.me, tools: ["schedule"] })
    .returning({ id: s.projects.id });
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

d(
  "an event is saved with people, listed by range, edited, logged and deleted",
  async () => {
    const made = await actions.createEvent(
      projectId,
      {},
      form({ ...base, participant: [ids.me, ids.friend] }),
    );
    expect(made.ok).toBe(true);
    const id = made.id!;

    const inRange = await q.listEvents(projectId, "2026-12-01", "2026-12-31");
    expect(inRange.map((e) => e.id)).toContain(id);
    expect(
      inRange.find((e) => e.id === id)?.participants.map((p) => p.name),
    ).toEqual(["Friend", "Me"]);
    expect(await q.listEvents(projectId, "2027-01-01", "2027-01-31")).toEqual(
      [],
    );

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
        {},
        form({ ...base, participant: [ids.outsider] }),
      ),
    ).toHaveProperty("error");
    const made = await actions.createEvent(projectId, {}, form(base));
    expect(await q.getEvent(crypto.randomUUID(), made.id!)).toBeNull();
    expect(
      await actions.deleteEvent(crypto.randomUUID(), made.id!),
    ).toHaveProperty("error");
    ids.tools = [];
    try {
      expect(
        await actions.createEvent(projectId, {}, form(base)),
      ).toHaveProperty("error");
    } finally {
      ids.tools = ["schedule"];
    }
  },
);
