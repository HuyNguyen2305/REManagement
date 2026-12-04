import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// My Notes and the Activity feed filter against the real test database (needs migration 0036). Read .env.local directly.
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
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => ({ id: ids.an }) }));

const d = test.skipIf(!live);
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let notes: typeof import("@/server/users/notes");
let q: typeof import("@/server/projects/queries");
let projectId = "";

const body = async (id: string) =>
  (await db.select().from(s.userNotes).where(eq(s.userNotes.userId, id)))[0]
    ?.body;

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  notes = await import("@/server/users/notes");
  q = await import("@/server/projects/queries");
  for (const [id, name] of [
    [ids.an, "An"],
    [ids.binh, "Binh"],
  ] as const)
    await db
      .insert(s.users)
      .values({ id, email: `notes-${id}@example.test`, name });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Notes test", createdById: ids.an })
    .returning({ id: s.projects.id });
  await db.insert(s.memberships).values({ projectId, userId: ids.an });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  for (const id of [ids.an, ids.binh])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d(
  "My Notes saves my own note, cleaned, and never touches another person's",
  async () => {
    await db
      .insert(s.userNotes)
      .values({ userId: ids.binh, body: "<p>Binh</p>" });
    expect(await notes.saveMyNotes("<p>Ghi chú</p><script>x</script>")).toEqual(
      {},
    );
    expect(await body(ids.an)).toBe("<p>Ghi chú</p>");
    expect(await notes.saveMyNotes("<p>Lần hai</p>")).toEqual({}); // saving again replaces
    expect(await body(ids.an)).toBe("<p>Lần hai</p>");
    expect(await notes.saveMyNotes("<p> </p>")).toEqual({});
    expect(await body(ids.an)).toBe("");
    expect(
      await notes.saveMyNotes("<p>" + "a".repeat(60_000) + "</p>"),
    ).toHaveProperty("error");
    expect(await body(ids.an)).toBe(""); // a refused save changes nothing
    expect(await body(ids.binh)).toBe("<p>Binh</p>");
  },
);

d(
  "the Activity feed hides old 'moved the tool' rows but keeps card moves",
  async () => {
    const row = (verb: string, subjectType: string, summary: string) => ({
      projectId,
      actorId: ids.an,
      verb,
      subjectType,
      subjectId: crypto.randomUUID(),
      summary,
    });
    await db
      .insert(s.activity)
      .values([
        row("moved", "tool", "moved the tool Chat"),
        row("moved", "card", "moved the card X to Done"),
      ]);
    const me = { id: ids.an, role: "member" as const };
    const mine = (await q.listActivity(me, { projectId })).map(
      (a) => a.summary,
    );
    expect(mine).toEqual(["moved the card X to Done"]);
    const home = (await q.listActivity(me)).map((a) => a.summary);
    expect(home).not.toContain("moved the tool Chat");
  },
);
