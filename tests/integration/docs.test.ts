import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Docs in Docs & Files against the real test database (needs migration 0031). Read .env.local directly: a blank .env would otherwise win.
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
vi.mock("next/navigation", () => ({
  redirect: () => {
    throw new Error("REDIRECT");
  },
}));
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const member = async () => ({ user: { id: actor, role: "member" } });
  return {
    requireMember: member,
    toolGate: async (projectId: string, toolId: string, kind: "files") => {
      const { user } = await member();
      const tool = await findTool(projectId, toolId, kind);
      return tool ? { user, tool } : null;
    },
  };
});

const d = test.skipIf(!live);
let projectId = "";
let toolId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let docs: typeof import("@/server/docs/actions");
let tools: typeof import("@/server/projects/tools");
let trash: typeof import("@/server/files/trash");
let q: typeof import("@/server/files/queries");

const form = (intent: string, title: string, body: string) => {
  const f = new FormData();
  f.set("intent", intent);
  f.set("title", title);
  f.set("body", body);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  docs = await import("@/server/docs/actions");
  tools = await import("@/server/projects/tools");
  trash = await import("@/server/files/trash");
  q = await import("@/server/files/queries");
  await db.insert(s.users).values([
    { id: ids.me, email: `doc-${ids.me}@example.test`, name: "Me" },
    { id: ids.other, email: `doc-${ids.other}@example.test`, name: "Other" },
  ]);
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Docs test", createdById: ids.me })
    .returning({ id: s.projects.id });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "files", name: "Files" })
    .returning({ id: s.projectTools.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.users).where(eq(s.users.id, ids.me));
  await db.delete(s.users).where(eq(s.users.id, ids.other));
});

const startedDraft = async () => {
  await expect(docs.startDoc(projectId, toolId, null)).rejects.toThrow(
    "REDIRECT",
  );
  const rows = await db
    .select()
    .from(s.documents)
    .where(eq(s.documents.projectId, projectId));
  return rows.filter((r) => !r.postedAt && !r.title && !r.body).at(-1)!;
};

d(
  "a blank draft is hidden from lists and 'Never mind' removes it",
  async () => {
    const blank = await startedDraft();
    const view = await q.getFolderView(toolId, null, { viewerId: ids.me });
    expect(view!.docs.some((x) => x.id === blank.id)).toBe(false);
    await docs.discardDraft(projectId, blank.id);
    expect(await q.getDoc(projectId, blank.id, ids.me)).toBeNull();
  },
);

d(
  "'Never mind' keeps a draft with saved work; Delete draft removes it; a posted doc is never removed by either",
  async () => {
    const draft = await startedDraft();
    await docs.saveDoc(
      projectId,
      draft.id,
      {},
      form("draft", "Work", "<p>a</p>"),
    );
    const listed = await q.getFolderView(toolId, null, { viewerId: ids.me });
    expect(listed!.docs.some((x) => x.id === draft.id)).toBe(true);
    await docs.discardDraft(projectId, draft.id);
    expect(await q.getDoc(projectId, draft.id, ids.me)).not.toBeNull();
    actor = ids.other;
    await docs.deleteDraft(projectId, draft.id); // someone else cannot
    actor = ids.me;
    expect(await q.getDoc(projectId, draft.id, ids.me)).not.toBeNull();
    await docs.deleteDraft(projectId, draft.id);
    expect(await q.getDoc(projectId, draft.id, ids.me)).toBeNull();

    const own = await startedDraft();
    await docs.saveDoc(
      projectId,
      own.id,
      {},
      form("post", "Posted", "<p>p</p>"),
    );
    const posted = { id: own.id };
    await docs.discardDraft(projectId, posted.id);
    await docs.deleteDraft(projectId, posted.id);
    expect(await q.getDoc(projectId, posted.id, ids.me)).not.toBeNull();
  },
);

d("the card limit applies to docs too", async () => {
  const view = await q.getFolderView(toolId, null, {
    viewerId: ids.me,
    fileLimit: 1,
  });
  expect(view!.docs.length).toBeLessThanOrEqual(1);
});
d(
  "a draft is private, posting logs Activity once, comments and the trash work",
  async () => {
    const draft = await startedDraft();
    // Blank, so not listed; once it has a title it is.
    await docs.saveDoc(
      projectId,
      draft.id,
      {},
      form("draft", "Brief", "<p>x</p>"),
    );
    const view = await q.getFolderView(toolId, null, { viewerId: ids.me });
    expect(view!.docs.find((x) => x.id === draft.id)?.postedAt).toBeNull();

    // Someone else cannot see, save or comment on it.
    expect(await q.getDoc(projectId, draft.id, ids.other)).toBeNull();
    expect(
      (await q.getFolderView(toolId, null, { viewerId: ids.other }))!.docs.some(
        (x) => x.id === draft.id,
      ),
    ).toBe(false);
    actor = ids.other;
    expect(
      await docs.saveDoc(
        projectId,
        draft.id,
        {},
        form("post", "X", "<p>x</p>"),
      ),
    ).toHaveProperty("error");
    actor = ids.me;

    // A draft saves empty; posting needs a title and text.
    expect(
      await docs.saveDoc(projectId, draft.id, {}, form("draft", "", "")),
    ).toMatchObject({ ok: true });
    expect(
      await docs.saveDoc(projectId, draft.id, {}, form("post", "", "<p>x</p>")),
    ).toHaveProperty("error");
    expect(
      await docs.saveDoc(
        projectId,
        draft.id,
        {},
        form("post", "Lighting brief", "<p>Đèn</p>"),
      ),
    ).toMatchObject({ ok: true });
    // Saving again does not post twice.
    await docs.saveDoc(
      projectId,
      draft.id,
      {},
      form("post", "Lighting brief", "<p>Đèn 2</p>"),
    );
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, draft.id));
    expect(rows.filter((r) => r.verb === "added")).toHaveLength(1);

    // Everyone sees it now, and can comment.
    expect((await q.getDoc(projectId, draft.id, ids.other))?.title).toBe(
      "Lighting brief",
    );
    expect(
      await docs.addDocComment(
        projectId,
        draft.id,
        {},
        (() => {
          const f = new FormData();
          f.set("body", "Looks good");
          return f;
        })(),
      ),
    ).toMatchObject({ posted: 1 });

    await trash.trashItem(projectId, "doc", draft.id);
    expect(await q.getDoc(projectId, draft.id, ids.me)).toBeNull();
    expect((await q.listTrash(projectId)).map((i) => i.kind)).toContain("doc");
    await trash.restoreItem(projectId, "doc", draft.id);
    expect(await q.getDoc(projectId, draft.id, ids.me)).not.toBeNull();
  },
);

d(
  "the Grid/List switch is saved on the tool; a bad value changes nothing",
  async () => {
    const view = async () =>
      (
        await db
          .select({ v: s.projectTools.view })
          .from(s.projectTools)
          .where(eq(s.projectTools.id, toolId))
      )[0].v;
    expect(await view()).toBe("grid");
    await tools.setFilesView(projectId, toolId, "list");
    expect(await view()).toBe("list");
    await tools.setFilesView(projectId, toolId, "wall");
    expect(await view()).toBe("list");
    await tools.setFilesView(crypto.randomUUID(), toolId, "grid"); // another project cannot change it
    expect(await view()).toBe("list");
    await tools.setFilesView(projectId, toolId, "grid");
    expect(await view()).toBe("grid");
  },
);

d("My Drafts lists my own saved drafts only, in my open projects", async () => {
  await db.insert(s.memberships).values({ projectId, userId: ids.me });
  const me = { id: ids.me, role: "member" as const };
  const mine = async () =>
    (await q.listMyDrafts(me)).filter((x) => x.projectId === projectId);

  const blank = await startedDraft();
  const saved = await startedDraft();
  await docs.saveDoc(
    projectId,
    saved.id,
    {},
    form("draft", "Saved", "<p>a</p>"),
  );
  const posted = await startedDraft();
  await docs.saveDoc(
    projectId,
    posted.id,
    {},
    form("post", "Posted", "<p>b</p>"),
  );
  const titles = async () => (await mine()).map((x) => x.title);
  expect(await titles()).toEqual(["Saved"]); // not the blank one, not the posted one

  // Not someone else's drafts, and not when I am no longer in the project.
  expect(await q.listMyDrafts({ id: ids.other, role: "member" })).toEqual([]);
  await db.delete(s.memberships).where(eq(s.memberships.userId, ids.me));
  expect(await titles()).toEqual([]);
  await db.insert(s.memberships).values({ projectId, userId: ids.me });

  // A switched-off Docs tool hides its drafts.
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
  await docs.discardDraft(projectId, blank.id);
});
