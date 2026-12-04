import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Chat against the real test database (needs migration 0023). Read .env.local directly: a blank .env would otherwise win.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  an: crypto.randomUUID(),
  binh: crypto.randomUUID(),
  stranger: crypto.randomUUID(),
}));
// Who is asking, and as what: An and Bình are members of the project, the stranger is not.
const who = { id: ids.an, role: "member" as "member" | "admin" };
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const member = async () => {
    if (who.id === ids.stranger) throw new Error("NOT_FOUND");
    return { user: { ...who }, project: {} };
  };
  return {
    requireMember: member,
    toolGate: async (projectId: string, toolId: string, kind: "chat") => {
      const { user } = await member();
      const tool = await findTool(projectId, toolId, kind);
      return tool ? { user, tool } : null;
    },
  };
});

const d = test.skipIf(!live);
let projectId = "";
let otherProjectId = "";
let toolId = "";
let otherToolId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let chat: typeof import("@/server/chat/actions");
let q: typeof import("@/server/chat/queries");

const body = (text: string) => {
  const f = new FormData();
  f.set("body", text);
  return f;
};
const as = (id: string, role: "member" | "admin" = "member") => {
  who.id = id;
  who.role = role;
};

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  chat = await import("@/server/chat/actions");
  q = await import("@/server/chat/queries");
  await db.insert(s.users).values([
    { id: ids.an, email: `chat-${ids.an}@example.test`, name: "An" },
    { id: ids.binh, email: `chat-${ids.binh}@example.test`, name: "Bình" },
    {
      id: ids.stranger,
      email: `chat-${ids.stranger}@example.test`,
      name: "Other",
    },
  ]);
  [{ id: projectId }, { id: otherProjectId }] = await db
    .insert(s.projects)
    .values([
      { name: "Chat test", createdById: ids.an },
      { name: "Chat test other", createdById: ids.an },
    ])
    .returning({ id: s.projects.id });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "chat", name: "Chat" })
    .returning({ id: s.projectTools.id });
  [{ id: otherToolId }] = await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "chat", name: "Chat" })
    .returning({ id: s.projectTools.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  for (const id of [ids.an, ids.binh, ids.stranger])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d(
  "sending stores the message, lists it oldest first with paging, and writes Activity",
  async () => {
    as(ids.an);
    for (const t of ["one", "two", "three"])
      expect(await chat.sendChat(projectId, toolId, {}, body(t))).toEqual({
        ok: true,
      });
    expect(
      await chat.sendChat(projectId, toolId, {}, body("  ")),
    ).toHaveProperty("error");

    const all = await q.listChat(toolId, 50);
    expect(all.lines.map((l) => l.body)).toEqual(["one", "two", "three"]);
    expect(all.hasMore).toBe(false);
    const last2 = await q.listChat(toolId, 2);
    expect(last2.lines.map((l) => l.body)).toEqual(["two", "three"]);
    expect(last2.hasMore).toBe(true);

    const acts = await db.query.activity.findMany({
      where: eq(s.activity.projectId, projectId),
    });
    expect(
      acts.filter(
        (a) => a.subjectType === "chat_message" && a.verb === "chatted",
      ),
    ).toHaveLength(3);
    // The feed never holds the message text: it would outlive a deleted message.
    const said = acts
      .filter((a) => a.verb === "chatted")
      .map((a) => a.summary)
      .join("|");
    for (const t of ["one", "two", "three"]) expect(said).not.toContain(t);
  },
);

d(
  "only the author edits a message; the text rules apply and it is marked edited",
  async () => {
    as(ids.an);
    await chat.sendChat(projectId, toolId, {}, body("sai chính tả"));
    const id = (await q.listChat(toolId, 50)).lines.find(
      (l) => l.body === "sai chính tả",
    )!.id;
    const edit = (text: string) => {
      const f = new FormData();
      f.set("body", text);
      return chat.editChat(projectId, id, {}, f);
    };
    expect(await edit("  đúng chính tả ")).toEqual({ ok: true });
    const line = (await q.listChat(toolId, 50)).lines.find((l) => l.id === id)!;
    expect(line.body).toBe("đúng chính tả");
    expect(line.editedAt).not.toBeNull();
    expect(await edit("đúng chính tả")).toEqual({ ok: true }); // the same text again
    expect(
      (await q.listChat(toolId, 50)).lines.find((l) => l.id === id)?.editedAt,
    ).toEqual(line.editedAt); // and it is not marked edited again
    expect(await edit("   ")).toHaveProperty("error"); // nothing to say and no files
    as(ids.binh, "admin");
    expect(await edit("của tôi")).toHaveProperty("error"); // not even an Admin
    as(ids.an);
    expect(
      (await q.listChat(toolId, 50)).lines.find((l) => l.id === id)?.body,
    ).toBe("đúng chính tả");
    await db.delete(s.chatMessages).where(eq(s.chatMessages.id, id)); // the other tests count messages and Activity
  },
);

d(
  "a reply quotes a copy of the line it answers; a line outside the room is ignored",
  async () => {
    as(ids.an);
    await chat.sendChat(projectId, toolId, {}, body("gốc " + "x".repeat(300)));
    const orig = (await q.listChat(toolId, 50)).lines.find((l) =>
      l.body.startsWith("gốc"),
    )!;
    const reply = (text: string, replyTo: string) => {
      const f = body(text);
      f.set("replyTo", replyTo);
      return chat.sendChat(projectId, toolId, {}, f);
    };
    as(ids.binh);
    await reply("trả lời", orig.id);
    await reply("không có gì để trích", crypto.randomUUID());
    as(ids.an);
    const lines = (await q.listChat(toolId, 50)).lines;
    const r = lines.find((l) => l.body === "trả lời")!;
    expect(r.replyName).toBe(orig.authorName);
    expect(r.replyText).toHaveLength(200);
    expect(
      lines.find((l) => l.body === "không có gì để trích")?.replyName,
    ).toBeNull();
    // The quote is a copy: it outlives the line it quoted.
    await db.delete(s.chatMessages).where(eq(s.chatMessages.id, orig.id));
    const after = (await q.listChat(toolId, 50)).lines.find(
      (l) => l.id === r.id,
    )!;
    expect(after.replyText).toHaveLength(200);
    for (const l of lines.filter(
      (x) => x.body === "trả lời" || x.body === "không có gì để trích",
    ))
      await db.delete(s.chatMessages).where(eq(s.chatMessages.id, l.id)); // the other tests count the room's messages
  },
);

d("a room that is not this project's, or a stranger, cannot send", async () => {
  as(ids.an);
  expect(
    await chat.sendChat(projectId, otherToolId, {}, body("x")),
  ).toHaveProperty("error");
  expect(
    await chat.sendChat(projectId, crypto.randomUUID(), {}, body("x")),
  ).toHaveProperty("error");
  as(ids.stranger);
  await expect(chat.sendChat(projectId, toolId, {}, body("x"))).rejects.toThrow(
    "NOT_FOUND",
  );
  as(ids.an);
  expect((await q.listChat(toolId)).lines).toHaveLength(3);
});

d(
  "only the author or an Admin deletes a message, and only in this project",
  async () => {
    as(ids.binh);
    await chat.sendChat(projectId, toolId, {}, body("from Bình"));
    const [mine] = (await q.listChat(toolId)).lines.filter(
      (l) => l.authorId === ids.binh,
    );
    const [theirs] = (await q.listChat(toolId)).lines.filter(
      (l) => l.authorId === ids.an,
    );

    // Bình cannot delete An's message; An's message from another project's id cannot be reached either.
    expect(await chat.deleteChat(projectId, theirs.id)).toHaveProperty("error");
    expect(await chat.deleteChat(otherProjectId, theirs.id)).toHaveProperty(
      "error",
    );
    expect(await chat.deleteChat(projectId, mine.id)).toEqual({ ok: true });
    expect(await chat.deleteChat(projectId, mine.id)).toHaveProperty("error"); // already gone

    as(ids.an, "admin");
    expect(await chat.deleteChat(projectId, theirs.id)).toEqual({ ok: true });
    as(ids.an);
    expect((await q.listChat(toolId)).lines.map((l) => l.body)).toEqual([
      "two",
      "three",
    ]);

    const verbs = (
      await db.query.activity.findMany({
        where: eq(s.activity.projectId, projectId),
      })
    )
      .filter((a) => a.verb === "deleted")
      .map((a) => a.summary);
    expect(verbs).toEqual(["deleted a chat message", "deleted a chat message"]);
  },
);
