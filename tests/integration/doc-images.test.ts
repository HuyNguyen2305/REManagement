import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Pictures in docs against the real database (needs migration 0038). No Storage calls: signing is stubbed.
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
const removed = vi.hoisted(() => [] as string[]);
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/storage", () => ({
  signUpload: async (k: string) => `https://upload.test/${k}`,
  signPreviews: async (keys: string[]) =>
    new Map(keys.map((k) => [k, `https://signed.test/${k}`])),
  deleteObjects: async (keys: string[]) => {
    removed.push(...keys);
  },
}));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({ user: { id: actor, role: "member" } }),
}));

const d = test.skipIf(!live);
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let img: typeof import("@/server/docs/images");
let docs: typeof import("@/server/docs/actions");
let links: typeof import("@/server/docs/image-links");
let projectId = "";
let docId = "";
let otherDocId = "";

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  img = await import("@/server/docs/images");
  docs = await import("@/server/docs/actions");
  links = await import("@/server/docs/image-links");
  await db.insert(s.users).values([
    { id: ids.me, email: `di-${ids.me}@example.test`, name: "Me" },
    { id: ids.other, email: `di-${ids.other}@example.test`, name: "Other" },
  ]);
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Doc images test", createdById: ids.me })
    .returning({ id: s.projects.id });
  const [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "files", name: "Files" })
    .returning({ id: s.projectTools.id });
  const doc = (authorId: string) =>
    db
      .insert(s.documents)
      .values({ projectId, toolId, authorId, title: "T" })
      .returning({ id: s.documents.id });
  [{ id: docId }] = await doc(ids.me);
  [{ id: otherDocId }] = await doc(ids.me);
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  for (const id of [ids.me, ids.other])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d("only the right kind and size of picture gets an upload link", async () => {
  const ok = { size: 1000, type: "image/png" };
  expect(await img.startDocImage(projectId, docId, ok)).toHaveProperty("url");
  expect(
    await img.startDocImage(projectId, docId, { ...ok, type: "image/svg+xml" }),
  ).toHaveProperty("error");
  expect(
    await img.startDocImage(projectId, docId, {
      ...ok,
      size: 10 * 1024 * 1024 + 1,
    }),
  ).toHaveProperty("error");
  expect(
    await img.startDocImage(projectId, docId, { ...ok, size: 0 }),
  ).toHaveProperty("error");
  // Someone else's draft does not exist for me.
  actor = ids.other;
  expect(await img.startDocImage(projectId, docId, ok)).toHaveProperty("error");
  actor = ids.me;
});

d("a picture is recorded once, with a key of this project only", async () => {
  const key = `projects/${projectId}/${crypto.randomUUID()}`;
  expect(await img.addDocImage(projectId, docId, key, 1000)).toHaveProperty(
    "id",
  );
  expect(
    await img.addDocImage(
      projectId,
      docId,
      `projects/${crypto.randomUUID()}/x`,
      1,
    ),
  ).toHaveProperty("error"); // another project's key
  expect(await img.addDocImage(projectId, docId, key, 1000)).toHaveProperty(
    "error",
  ); // the same key twice
});

d("the page links only the pictures of its own doc", async () => {
  const [mine] = await db
    .insert(s.documentImages)
    .values({
      documentId: docId,
      projectId,
      storageKey: `projects/${projectId}/${crypto.randomUUID()}`,
      size: 1,
    })
    .returning();
  const [theirs] = await db
    .insert(s.documentImages)
    .values({
      documentId: otherDocId,
      projectId,
      storageKey: `projects/${projectId}/${crypto.randomUUID()}`,
      size: 1,
    })
    .returning();
  const body = `<p>a</p><img data-image="${mine.id}" /><img data-image="${theirs.id}" />`;
  const out = await links.withImageLinks(docId, body);
  expect(out).toContain(`src="https://signed.test/${mine.storageKey}"`);
  expect(out).not.toContain(theirs.storageKey); // another doc's picture is not linked
  expect(out).toContain(`<img data-image="${theirs.id}" />`);
});

d("a key that a file already uses can't become a picture", async () => {
  const [{ id: toolId }] = await db
    .select({ id: s.projectTools.id })
    .from(s.projectTools)
    .where(eq(s.projectTools.projectId, projectId));
  const key = `projects/${projectId}/${crypto.randomUUID()}`;
  await db.insert(s.files).values({
    projectId,
    toolId,
    name: "a.pdf",
    size: 1,
    mimeType: "application/pdf",
    storageKey: key,
    uploadedById: ids.me,
  });
  expect(await img.addDocImage(projectId, docId, key, 1)).toHaveProperty(
    "error",
  );
});

d(
  "deleting a draft removes its pictures and asks Storage to delete them",
  async () => {
    const [{ id: draft }] = await db
      .insert(s.documents)
      .values({
        projectId,
        toolId: await toolOf(),
        authorId: ids.me,
        title: "x",
      })
      .returning({ id: s.documents.id });
    const key = `projects/${projectId}/${crypto.randomUUID()}`;
    const added = await img.addDocImage(projectId, draft, key, 1);
    expect(added).toHaveProperty("id");
    removed.length = 0;
    await docs.deleteDraft(projectId, draft);
    expect(removed).toEqual([key]);
    const left = await db
      .select()
      .from(s.documentImages)
      .where(eq(s.documentImages.storageKey, key));
    expect(left).toHaveLength(0);
  },
);

const toolOf = async () =>
  (
    await db
      .select({ id: s.projectTools.id })
      .from(s.projectTools)
      .where(eq(s.projectTools.projectId, projectId))
  )[0].id;
