import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Message board against the real test database. Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  author: crypto.randomUUID(),
  other: crypto.randomUUID(),
  admin: crypto.randomUUID(),
  as: "" as string, // who is "signed in"
  tools: ["messages"] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", () => ({
  requireMember: async () => ({
    user: { id: ids.as, role: ids.as === ids.admin ? "admin" : "member" },
    project: { tools: ids.tools },
  }),
}));

const d = test.skipIf(!live);
let projectId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let actions: typeof import("@/server/messages/actions");
let q: typeof import("@/server/messages/queries");

const form = (title: string, body: string) => {
  const f = new FormData();
  f.set("title", title);
  f.set("body", body);
  return f;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  actions = await import("@/server/messages/actions");
  q = await import("@/server/messages/queries");
  for (const [id, name] of [
    [ids.author, "Author"],
    [ids.other, "Other"],
    [ids.admin, "Admin"],
  ] as const)
    await db
      .insert(s.users)
      .values({ id, email: `msg-${id}@example.test`, name });
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({
      name: "Message test",
      createdById: ids.author,
      tools: ["messages"],
    })
    .returning({ id: s.projects.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  for (const id of [ids.author, ids.other, ids.admin])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d(
  "a post is saved cleaned, logged once, and only its author or an Admin edits it",
  async () => {
    ids.as = ids.author;
    const made = await actions.createMessage(
      projectId,
      {},
      form("Chào cả nhà", "<p>Xin chào<script>x()</script></p>"),
    );
    expect(made.ok).toBe(true);
    const id = made.id!;

    const post = await q.getMessage(projectId, id);
    expect(post).toMatchObject({
      title: "Chào cả nhà",
      body: "<p>Xin chào</p>",
    });
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, id));
    expect(rows).toHaveLength(1);

    ids.as = ids.other;
    expect(
      await actions.updateMessage(
        projectId,
        id,
        {},
        form("Hacked", "<p>x</p>"),
      ),
    ).toHaveProperty("error");
    expect((await q.getMessage(projectId, id))?.title).toBe("Chào cả nhà");

    ids.as = ids.author;
    expect(
      await actions.updateMessage(projectId, id, {}, form("Mới", "<p>y</p>")),
    ).toMatchObject({ ok: true });
    ids.as = ids.admin;
    expect(
      await actions.updateMessage(projectId, id, {}, form("Admin", "<p>z</p>")),
    ).toMatchObject({ ok: true });
    expect((await q.getMessage(projectId, id))?.title).toBe("Admin");
  },
);

d("a post from another project is not found; tool off is refused", async () => {
  ids.as = ids.author;
  const [other] = await db
    .insert(s.projects)
    .values({ name: "Other", createdById: ids.author, tools: ["messages"] })
    .returning({ id: s.projects.id });
  try {
    const made = await actions.createMessage(
      other.id,
      {},
      form("t", "<p>x</p>"),
    );
    expect(await q.getMessage(projectId, made.id!)).toBeNull();
    ids.tools = [];
    expect(
      await actions.createMessage(projectId, {}, form("t", "<p>x</p>")),
    ).toHaveProperty("error");
  } finally {
    ids.tools = ["messages"];
    await db.delete(s.projects).where(eq(s.projects.id, other.id));
  }
});

d(
  "a comment is saved, counted and logged; wrong project or tool off is refused",
  async () => {
    ids.as = ids.other;
    const made = await actions.createMessage(
      projectId,
      {},
      form("Hỏi", "<p>x</p>"),
    );
    const id = made.id!;
    const body = new FormData();
    body.set("body", "Đồng ý");
    expect(await actions.addMessageComment(projectId, id, {}, body)).toEqual({
      posted: 1,
    });
    const post = await q.getMessage(projectId, id);
    expect(post?.comments.map((c) => c.body)).toEqual(["Đồng ý"]);
    expect(
      (await q.listMessages(projectId)).all.find((m) => m.id === id)
        ?.commentCount,
    ).toBe(1);
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, id));
    expect(rows.map((r) => r.verb).sort()).toEqual(["added", "commented"]);

    const empty = new FormData();
    empty.set("body", " ");
    expect(
      await actions.addMessageComment(projectId, id, {}, empty),
    ).toHaveProperty("error");
    expect(
      await actions.addMessageComment(crypto.randomUUID(), id, {}, body),
    ).toHaveProperty("error");
    ids.tools = [];
    try {
      expect(
        await actions.addMessageComment(projectId, id, {}, body),
      ).toHaveProperty("error");
    } finally {
      ids.tools = ["messages"];
    }
  },
);

d(
  "categories: a post can be labelled, a foreign category is refused, delete keeps the post; pinning goes first",
  async () => {
    ids.as = ids.author;
    const mk = async (name: string) => {
      const r = await actions.createCategory(
        projectId,
        {},
        (() => {
          const f = new FormData();
          f.set("emoji", "📌");
          f.set("name", name);
          return f;
        })(),
      );
      expect(r).toEqual({ ok: true });
    };
    await mk("Mine");
    const cats = await q.listCategories(projectId);
    const mine = cats.find((c) => c.name === "Mine")!;

    const withCat = (title: string, category: string) => {
      const f = form(title, "<p>x</p>");
      f.set("category", category);
      return f;
    };
    const a = await actions.createMessage(
      projectId,
      {},
      withCat("Có nhãn", mine.id),
    );
    const b = await actions.createMessage(
      projectId,
      {},
      form("Không nhãn", "<p>y</p>"),
    );
    expect(
      await actions.createMessage(
        projectId,
        {},
        withCat("Sai", crypto.randomUUID()),
      ),
    ).toHaveProperty("error");

    const byCat = await q.listMessages(projectId, { categoryId: mine.id });
    expect(byCat.all.map((m) => m.id)).toEqual([a.id]);
    expect(byCat.all[0].categoryName).toBe("Mine");

    await actions.setPinned(projectId, b.id!, true);
    const listed = await q.listMessages(projectId);
    expect(listed.pinned.map((m) => m.id)).toEqual([b.id]);
    expect(listed.all[0].id).toBe(b.id);

    await actions.deleteCategory(projectId, mine.id);
    expect((await q.getMessage(projectId, a.id!))?.categoryId).toBeNull();
  },
);
