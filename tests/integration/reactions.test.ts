import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Boosts against the real test database (needs migration 0033). Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  me: crypto.randomUUID(),
  other: crypto.randomUUID(),
}));
let actor = ids.me;
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({ user: { id: actor, role: "member" } }),
}));

const d = test.skipIf(!live);
let p1 = "";
let p2 = "";
let chatId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let act: typeof import("@/server/reactions/actions");
let q: typeof import("@/server/reactions/queries");

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  act = await import("@/server/reactions/actions");
  q = await import("@/server/reactions/queries");
  await db.insert(s.users).values([
    { id: ids.me, email: `rx-${ids.me}@example.test`, name: "Me" },
    { id: ids.other, email: `rx-${ids.other}@example.test`, name: "Other" },
  ]);
  const made = await db
    .insert(s.projects)
    .values([
      { name: "Boost test", createdById: ids.me },
      { name: "Boost test 2", createdById: ids.me },
    ])
    .returning({ id: s.projects.id });
  p1 = made[0].id;
  p2 = made[1].id;
  const [tool] = await db
    .insert(s.projectTools)
    .values({ projectId: p1, kind: "chat", name: "Chat" })
    .returning({ id: s.projectTools.id });
  [{ id: chatId }] = await db
    .insert(s.chatMessages)
    .values({ projectId: p1, toolId: tool.id, authorId: ids.me, body: "hi" })
    .returning({ id: s.chatMessages.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, p1));
  await db.delete(s.projects).where(eq(s.projects.id, p2));
  await db.delete(s.reactions).where(eq(s.reactions.userId, ids.me));
  await db.delete(s.reactions).where(eq(s.reactions.userId, ids.other));
  await db.delete(s.users).where(eq(s.users.id, ids.me));
  await db.delete(s.users).where(eq(s.users.id, ids.other));
});

const boosts = async () =>
  (await q.listReactions("chat", [chatId])).get(chatId) ?? [];

d(
  "a boost is added, shown with its name, and taken back by a second click",
  async () => {
    expect(await act.toggleReaction(p1, "chat", chatId, "👍")).toEqual({});
    expect(await boosts()).toEqual([
      { emoji: "👍", userId: ids.me, name: "Me" },
    ]);
    actor = ids.other;
    await act.toggleReaction(p1, "chat", chatId, "👍"); // another person's own boost
    await act.toggleReaction(p1, "chat", chatId, "🔥");
    actor = ids.me;
    expect(await boosts()).toHaveLength(3);
    await act.toggleReaction(p1, "chat", chatId, "👍");
    expect((await boosts()).map((b) => `${b.name}${b.emoji}`)).toEqual([
      "Other👍",
      "Other🔥",
    ]);
  },
);

d(
  "a bad emoji, kind, id, or another project's id changes nothing",
  async () => {
    const before = (await boosts()).length;
    const bad: [string, string, string, string][] = [
      [p1, "chat", chatId, "hello"],
      [p1, "users", chatId, "👍"],
      [p1, "chat", "nope", "👍"],
      [p2, "chat", chatId, "👍"], // the line is in project 1, not 2
      [p1, "chat", crypto.randomUUID(), "👍"],
    ];
    for (const [a, b, c, e] of bad)
      expect(await act.toggleReaction(a, b, c, e)).toHaveProperty("error");
    expect(await boosts()).toHaveLength(before);
    const stray = await db
      .select()
      .from(s.reactions)
      .where(eq(s.reactions.projectId, p2));
    expect(stray).toHaveLength(0);
  },
);
