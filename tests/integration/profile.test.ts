import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// My Profile against the real test database (needs migration 0035). Read .env.local directly: a blank .env would otherwise win.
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
vi.mock("@/lib/auth", () => ({
  getCurrentUser: async () => ({ id: ids.an }),
}));

const d = test.skipIf(!live);
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let profile: typeof import("@/server/users/profile");

const form = (name: string, jobTitle: string) => {
  const f = new FormData();
  f.set("name", name);
  f.set("jobTitle", jobTitle);
  return f;
};
const row = async (id: string) =>
  (await db.select().from(s.users).where(eq(s.users.id, id)))[0];

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  profile = await import("@/server/users/profile");
  await db.insert(s.users).values([
    { id: ids.an, email: `pf-${ids.an}@example.test`, name: "An" },
    { id: ids.binh, email: `pf-${ids.binh}@example.test`, name: "Bình" },
  ]);
});

afterAll(async () => {
  if (!live) return;
  for (const id of [ids.an, ids.binh])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d(
  "a profile edit changes only my own row; the job title can be cleared",
  async () => {
    expect(
      await profile.updateProfile({}, form("  Nguyễn  An ", "Designer")),
    ).toEqual({ ok: true });
    expect(await row(ids.an)).toMatchObject({
      name: "Nguyễn An",
      jobTitle: "Designer",
    });
    expect(await row(ids.binh)).toMatchObject({ name: "Bình", jobTitle: null });
    await profile.updateProfile({}, form("Nguyễn An", ""));
    expect((await row(ids.an)).jobTitle).toBeNull();
  },
);

d("a blank or over-long name changes nothing", async () => {
  for (const bad of [
    form("", "x"),
    form("x".repeat(101), ""),
    form("An", "y".repeat(81)),
  ])
    expect(await profile.updateProfile({}, bad)).toHaveProperty("error");
  expect((await row(ids.an)).name).toBe("Nguyễn An");
});
