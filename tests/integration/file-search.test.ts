import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Search against the real test database: the unaccent SQL the unit tests can't run.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

vi.mock("server-only", () => ({}));

const d = test.skipIf(!live);
const user = crypto.randomUUID();
let projectId = "";
let otherId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let q: typeof import("@/server/files/queries");

const file = (
  pid: string,
  folderId: string | null,
  name: string,
  deletedAt: Date | null = null,
) =>
  db.insert(s.files).values({
    projectId: pid,
    folderId,
    name,
    size: 1,
    mimeType: "text/plain",
    storageKey: `projects/${pid}/${crypto.randomUUID()}`,
    uploadedById: user,
    deletedAt,
  });

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  q = await import("@/server/files/queries");
  await db
    .insert(s.users)
    .values({ id: user, email: `search-${user}@example.test`, name: "S" });
  const project = (name: string) =>
    db
      .insert(s.projects)
      .values({ name, createdById: user, tools: ["files"] })
      .returning({ id: s.projects.id })
      .then((r) => r[0].id);
  projectId = await project("Search test");
  otherId = await project("Other");
  const folder = (name: string, deletedAt: Date | null) =>
    db
      .insert(s.folders)
      .values({ projectId, name, createdById: user, deletedAt })
      .returning({ id: s.folders.id })
      .then((r) => r[0].id);
  const plans = await folder("Bản vẽ", null);
  const bin = await folder("Thùng rác", new Date());
  await file(projectId, plans, "Đèn_chùm 100%.pdf");
  await file(projectId, null, "report.txt");
  await file(projectId, null, "gone.txt", new Date());
  await file(projectId, bin, "hidden-in-trash.txt");
  await file(otherId, null, "den-other-project.txt");
});

afterAll(async () => {
  if (!live) return;
  for (const id of [projectId, otherId])
    await db.delete(s.projects).where(eq(s.projects.id, id));
  await db.delete(s.users).where(eq(s.users.id, user));
});

const names = async (term: string) => {
  const r = await q.searchFiles(projectId, term);
  return [...r.folders.map((f) => f.name), ...r.files.map((f) => f.name)];
};

d("accents and case are ignored, both ways", async () => {
  expect(await names("den_chum")).toEqual(["Đèn_chùm 100%.pdf"]);
  expect(await names("ĐÈN")).toEqual(["Đèn_chùm 100%.pdf"]);
  expect(await names("ban ve")).toEqual(["Bản vẽ"]);
  expect(await names("báo")).toEqual([]);
  expect(await names("REPORT")).toEqual(["report.txt"]);
});

d("a hit says which folder it is in", async () => {
  const r = await q.searchFiles(projectId, "chum");
  expect(r.files[0].where).toBe("Bản vẽ");
});

d("trashed items and other projects are hidden", async () => {
  expect(await names("gone")).toEqual([]);
  expect(await names("hidden")).toEqual([]);
  expect(await names("thung")).toEqual([]);
  expect(await names("other")).toEqual([]);
});

d("% and _ match literally", async () => {
  expect(await names("100%")).toEqual(["Đèn_chùm 100%.pdf"]);
  expect(await names("n_c")).toEqual(["Đèn_chùm 100%.pdf"]);
  expect(await names("%")).toEqual(["Đèn_chùm 100%.pdf"]);
  expect(await names("x_z")).toEqual([]);
});
