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
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const requireMember = async () => ({
    user: { id: ids.as, role: ids.as === ids.admin ? "admin" : "member" },
    project: {},
  });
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
let toolId = ""; // the project's first Message board
let board2 = ""; // a second Message board in the same project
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
const makeTool = async (project: string, kind: string, name: string) => {
  const [t] = await db
    .insert(s.projectTools)
    .values({ projectId: project, kind, name })
    .returning({ id: s.projectTools.id });
  return t.id;
};
const setRemoved = (tool: string, at: Date | null) =>
  db
    .update(s.projectTools)
    .set({ removedAt: at })
    .where(eq(s.projectTools.id, tool));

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
    .values({ name: "Message test", createdById: ids.author })
    .returning({ id: s.projects.id });
  toolId = await makeTool(projectId, "messages", "Message board");
  board2 = await makeTool(projectId, "messages", "Announcements");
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
      toolId,
      {},
      form("Chào cả nhà", "<p>Xin chào<script>x()</script></p>"),
    );
    expect(made.ok).toBe(true);
    const id = made.id!;

    const post = await q.getMessage(projectId, id, ids.as);
    expect(post).toMatchObject({
      title: "Chào cả nhà",
      body: "<p>Xin chào</p>",
      toolId,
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
    expect((await q.getMessage(projectId, id, ids.as))?.title).toBe(
      "Chào cả nhà",
    );

    ids.as = ids.author;
    expect(
      await actions.updateMessage(projectId, id, {}, form("Mới", "<p>y</p>")),
    ).toMatchObject({ ok: true });
    ids.as = ids.admin;
    expect(
      await actions.updateMessage(projectId, id, {}, form("Admin", "<p>z</p>")),
    ).toMatchObject({ ok: true });
    expect((await q.getMessage(projectId, id, ids.as))?.title).toBe("Admin");
  },
);

d(
  "a scheduled post is seen only by its author until its time; its Activity row waits too",
  async () => {
    ids.as = ids.author;
    const f = form("Hẹn giờ", "<p>Sau</p>");
    f.set(
      "postAt",
      new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 16),
    );
    const made = await actions.createMessage(projectId, toolId, {}, f);
    expect(made.ok).toBe(true);
    const id = made.id!;

    expect((await q.getMessage(projectId, id, ids.author))?.scheduled).toBe(
      true,
    );
    expect(await q.getMessage(projectId, id, ids.other)).toBeNull();
    const titles = async (who: string) =>
      (await q.listMessages(toolId, who)).all.map((m) => m.title);
    expect(await titles(ids.author)).toContain("Hẹn giờ");
    expect(await titles(ids.other)).not.toContain("Hẹn giờ");
    ids.as = ids.other;
    expect(
      await actions.addMessageComment(projectId, id, {}, form("", "x")),
    ).toHaveProperty("error"); // nobody else can comment yet
    const { listActivity } = await import("@/server/projects/queries");
    const feed = await listActivity({ id: ids.admin, role: "admin" } as never, {
      projectId,
    });
    expect(feed.map((a) => a.summary)).not.toContain(
      "posted a message: Hẹn giờ",
    );

    // The author's own comment on it waits for the post's time too.
    ids.as = ids.author;
    expect(
      await actions.addMessageComment(projectId, id, {}, form("", "tôi")),
    ).toMatchObject({ posted: 1 });
    const seen = async () =>
      (
        await listActivity({ id: ids.admin, role: "admin" } as never, {
          projectId,
        })
      ).map((a) => a.summary);
    expect(await seen()).not.toContain("commented on Hẹn giờ");

    // Posting now (an empty time) makes it visible to everyone.
    ids.as = ids.author;
    expect(
      await actions.updateMessage(
        projectId,
        id,
        {},
        form("Hẹn giờ", "<p>Sau</p>"),
      ),
    ).toMatchObject({ ok: true });
    expect(await q.getMessage(projectId, id, ids.other)).not.toBeNull();
    expect(await seen()).toEqual(
      expect.arrayContaining([
        "posted a message: Hẹn giờ",
        "commented on Hẹn giờ",
      ]),
    ); // the author's comment came out with the post
    await actions.deleteMessage(projectId, id);
  },
);

d(
  "deleting a scheduled post leaves nothing in the feed: no waiting rows, no 'deleted' line",
  async () => {
    ids.as = ids.author;
    const f = form("Sẽ xoá", "<p>x</p>");
    f.set(
      "postAt",
      new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 16),
    );
    const id = (await actions.createMessage(projectId, toolId, {}, f)).id!;
    await actions.addMessageComment(projectId, id, {}, form("", "bình luận"));
    expect(await actions.deleteMessage(projectId, id)).toEqual({ ok: true });
    const rows = await db
      .select({ summary: s.activity.summary })
      .from(s.activity)
      .where(eq(s.activity.subjectId, id));
    expect(rows).toEqual([]);
  },
);

d(
  "two Message boards in one project keep their posts apart; a foreign project or a tool of another kind is refused",
  async () => {
    ids.as = ids.author;
    await actions.createMessage(
      projectId,
      toolId,
      {},
      form("In first", "<p>a</p>"),
    );
    await actions.createMessage(
      projectId,
      board2,
      {},
      form("In second", "<p>b</p>"),
    );
    const first = (await q.listMessages(toolId, ids.as)).all.map(
      (m) => m.title,
    );
    const second = (await q.listMessages(board2, ids.as)).all.map(
      (m) => m.title,
    );
    expect(first).toContain("In first");
    expect(first).not.toContain("In second");
    expect(second).toEqual(["In second"]);
    // the home card of a board shows only its own posts
    expect(
      (await q.listLatestMessages(board2, 3, ids.as)).map((m) => m.title),
    ).toEqual(["In second"]);

    const [other] = await db
      .insert(s.projects)
      .values({ name: "Other", createdById: ids.author })
      .returning({ id: s.projects.id });
    try {
      // a tool id of another project, or of the wrong kind, is "not there"
      expect(
        await actions.createMessage(
          other.id,
          toolId,
          {},
          form("t", "<p>x</p>"),
        ),
      ).toHaveProperty("error");
      const todos = await makeTool(projectId, "todos", "To-dos");
      expect(
        await actions.createMessage(
          projectId,
          todos,
          {},
          form("t", "<p>x</p>"),
        ),
      ).toHaveProperty("error");
    } finally {
      await db.delete(s.projects).where(eq(s.projects.id, other.id));
    }
  },
);

d(
  "a removed Message board refuses new posts, comments and pins; turning it back on restores them",
  async () => {
    ids.as = ids.other;
    const made = await actions.createMessage(
      projectId,
      toolId,
      {},
      form("Hỏi", "<p>x</p>"),
    );
    const id = made.id!;
    const body = new FormData();
    body.set("body", "Đồng ý");
    expect(await actions.addMessageComment(projectId, id, {}, body)).toEqual({
      posted: 1,
    });
    const post = await q.getMessage(projectId, id, ids.as);
    expect(post?.comments.map((c) => c.body)).toEqual(["Đồng ý"]);
    expect(
      (await q.listMessages(toolId, ids.as)).all.find((m) => m.id === id)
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

    await setRemoved(toolId, new Date());
    try {
      expect(
        await actions.createMessage(
          projectId,
          toolId,
          {},
          form("t", "<p>x</p>"),
        ),
      ).toHaveProperty("error");
      expect(
        await actions.addMessageComment(projectId, id, {}, body),
      ).toHaveProperty("error");
      await actions.setPinned(projectId, id, true);
      expect((await q.getMessage(projectId, id, ids.as))?.pinnedAt).toBeNull();
    } finally {
      await setRemoved(toolId, null);
    }
    expect(await actions.addMessageComment(projectId, id, {}, body)).toEqual({
      posted: 1,
    });
  },
);

d(
  "categories: a post can be labelled, a category of another board is refused, delete keeps the post; pinning goes first",
  async () => {
    ids.as = ids.author;
    const category = (name: string) => {
      const f = new FormData();
      f.set("emoji", "📌");
      f.set("name", name);
      return f;
    };
    expect(
      await actions.createCategory(projectId, toolId, {}, category("Mine")),
    ).toEqual({ ok: true });
    await actions.createCategory(projectId, board2, {}, category("Elsewhere"));
    const mine = (await q.listCategories(toolId)).find(
      (c) => c.name === "Mine",
    )!;
    const elsewhere = (await q.listCategories(board2)).find(
      (c) => c.name === "Elsewhere",
    )!;
    expect((await q.listCategories(toolId)).map((c) => c.name)).not.toContain(
      "Elsewhere",
    );

    const withCat = (title: string, categoryId: string) => {
      const f = form(title, "<p>x</p>");
      f.set("category", categoryId);
      return f;
    };
    const a = await actions.createMessage(
      projectId,
      toolId,
      {},
      withCat("Có nhãn", mine.id),
    );
    const b = await actions.createMessage(
      projectId,
      toolId,
      {},
      form("Không nhãn", "<p>y</p>"),
    );
    expect(
      await actions.createMessage(
        projectId,
        toolId,
        {},
        withCat("Sai", crypto.randomUUID()),
      ),
    ).toHaveProperty("error");
    expect(
      await actions.createMessage(
        projectId,
        toolId,
        {},
        withCat("Sai bảng", elsewhere.id),
      ),
    ).toHaveProperty("error");

    const byCat = await q.listMessages(toolId, ids.as, { categoryId: mine.id });
    expect(byCat.all.map((m) => m.id)).toEqual([a.id]);
    expect(byCat.all[0].categoryName).toBe("Mine");

    await actions.setPinned(projectId, b.id!, true);
    const listed = await q.listMessages(toolId, ids.as);
    expect(listed.pinned.map((m) => m.id)).toEqual([b.id]);
    expect(listed.all[0].id).toBe(b.id);

    await actions.deleteCategory(projectId, mine.id);
    expect(
      (await q.getMessage(projectId, a.id!, ids.as))?.categoryId,
    ).toBeNull();
  },
);

d(
  "only the author or an Admin deletes a message; its comments go and one Activity row is written; a removed board refuses",
  async () => {
    ids.as = ids.author;
    const mine = await actions.createMessage(
      projectId,
      toolId,
      {},
      form("Xoá tôi", "<p>x</p>"),
    );
    const c = new FormData();
    c.set("body", "Bình luận");
    await actions.addMessageComment(projectId, mine.id!, {}, c);

    ids.as = ids.other; // a member, but not the author
    expect(await actions.deleteMessage(projectId, mine.id!)).toEqual({
      error: "You can only delete your own messages.",
    });
    expect(await q.getMessage(projectId, mine.id!, ids.as)).not.toBeNull();

    await setRemoved(toolId, new Date());
    ids.as = ids.author;
    try {
      expect(await actions.deleteMessage(projectId, mine.id!)).toEqual({
        error: "That message no longer exists.", // its board is off
      });
    } finally {
      await setRemoved(toolId, null);
    }

    expect(await actions.deleteMessage(projectId, mine.id!)).toEqual({
      ok: true,
    });
    expect(await q.getMessage(projectId, mine.id!, ids.as)).toBeNull();
    // a second delete (a double click, another tab) says so, not "only your own"
    expect(await actions.deleteMessage(projectId, mine.id!)).toEqual({
      error: "That message no longer exists.",
    });
    const left = await db
      .select()
      .from(s.messageComments)
      .where(eq(s.messageComments.messageId, mine.id!));
    expect(left).toHaveLength(0);
    const rows = await db
      .select()
      .from(s.activity)
      .where(eq(s.activity.subjectId, mine.id!));
    expect(rows.filter((r) => r.verb === "deleted")).toHaveLength(1);

    // an Admin may delete anyone's
    ids.as = ids.other;
    const theirs = await actions.createMessage(
      projectId,
      toolId,
      {},
      form("Của người khác", "<p>y</p>"),
    );
    ids.as = ids.admin;
    expect(await actions.deleteMessage(projectId, theirs.id!)).toEqual({
      ok: true,
    });
    expect(await actions.deleteMessage(projectId, crypto.randomUUID())).toEqual(
      { error: "That message no longer exists." },
    );
  },
);
