import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Files in Chat against the real test database (needs migration 0034). Storage is mocked. Read .env.local directly.
if (existsSync(".env.local"))
  for (const line of readFileSync(".env.local", "utf8").split("\n")) {
    const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (m && m[2]) process.env[m[1]] = m[2].trim();
  }
const live = !!process.env.DATABASE_URL;

const ids = vi.hoisted(() => ({
  an: crypto.randomUUID(),
  stranger: crypto.randomUUID(),
}));
const removed = vi.hoisted(() => [] as string[]);
const who = { id: ids.an };
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));
vi.mock("@/lib/storage", () => ({
  deleteObjects: async (keys: string[]) => {
    removed.push(...keys);
  },
  signDownload: async (key: string, name: string) => `https://x/${key}/${name}`,
  signPreviews: async (keys: string[]) =>
    new Map(keys.map((k) => [k, `https://x/${k}`])),
}));
vi.mock("@/server/access", async () => {
  const { findTool } = await import("@/server/tool-lookup");
  const member = async () => {
    if (who.id === ids.stranger) throw new Error("NOT_FOUND");
    return { user: { id: who.id, role: "member" }, project: {} };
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
let toolId = "";
let db: typeof import("@/db").db;
let s: typeof import("@/db/schema");
let chat: typeof import("@/server/chat/actions");
let q: typeof import("@/server/chat/queries");

const key = () => `projects/${projectId}/${crypto.randomUUID()}`;
const send = (text: string, files: unknown[] = []) => {
  const f = new FormData();
  f.set("body", text);
  f.set("files", JSON.stringify(files));
  return chat.sendChat(projectId, toolId, {}, f);
};
const att = (over: Record<string, unknown> = {}) => ({
  key: key(),
  thumbKey: null,
  name: "a.png",
  size: 100,
  mimeType: "image/png",
  ...over,
});

beforeAll(async () => {
  if (!live) return;
  ({ db } = await import("@/db"));
  s = await import("@/db/schema");
  chat = await import("@/server/chat/actions");
  q = await import("@/server/chat/queries");
  await db.insert(s.users).values([
    { id: ids.an, email: `cf-${ids.an}@example.test`, name: "An" },
    { id: ids.stranger, email: `cf-${ids.stranger}@example.test`, name: "X" },
  ]);
  [{ id: projectId }] = await db
    .insert(s.projects)
    .values({ name: "Chat files test", createdById: ids.an })
    .returning({ id: s.projects.id });
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "chat", name: "Chat" })
    .returning({ id: s.projectTools.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  for (const id of [ids.an, ids.stranger])
    await db.delete(s.users).where(eq(s.users.id, id));
});

d("a message can be files only; the files list with it", async () => {
  const thumb = key();
  const one = att({ thumbKey: thumb });
  expect(
    await send("", [one, att({ name: "b.pdf", mimeType: "application/pdf" })]),
  ).toEqual({ ok: true });
  const [line] = (await q.listChat(toolId)).lines.slice(-1);
  expect(line.body).toBe("");
  expect(line.attachments.map((a) => a.name)).toEqual(["a.png", "b.pdf"]);
  expect(line.attachments[0].url).toContain(thumb); // the small copy
  expect(line.attachments[0].fullUrl).toContain(one.key);
  expect(line.attachments[1].url).toBeUndefined(); // not a picture
});

d(
  "bad sends change nothing: empty, too many, another project's key, a key used twice, a file of Docs and Files",
  async () => {
    const before = (await q.listChat(toolId)).lines.length;
    expect(await send("")).toHaveProperty("error");
    expect(
      await send(
        "x",
        Array.from({ length: 6 }, () => att()),
      ),
    ).toHaveProperty("error");
    expect(
      await send("x", [att({ key: `projects/${crypto.randomUUID()}/z` })]),
    ).toHaveProperty("error");
    const reused = att();
    expect(await send("one", [reused])).toEqual({ ok: true });
    expect(await send("two", [reused])).toHaveProperty("error"); // already on another message

    // another message's thumbnail key, or a new thumbnail key equal to an existing file key
    const withThumb = att({ thumbKey: key() });
    expect(await send("thumb", [withThumb])).toEqual({ ok: true });
    expect(
      await send("x", [att({ key: key(), thumbKey: withThumb.thumbKey })]),
    ).toHaveProperty("error");
    expect(
      await send("x", [att({ key: String(withThumb.thumbKey) })]),
    ).toHaveProperty("error");

    const [tool] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "files", name: "Files" })
      .returning({ id: s.projectTools.id });
    const fileKey = key();
    await db.insert(s.files).values({
      projectId,
      toolId: tool.id,
      name: "f.pdf",
      storageKey: fileKey,
      size: 1,
      mimeType: "application/pdf",
      uploadedById: ids.an,
    });
    expect(await send("x", [att({ key: fileKey })])).toHaveProperty("error");
    expect((await q.listChat(toolId)).lines.length).toBe(before + 2); // only "one" and "thumb"
  },
);

d(
  "deleting a message removes its files from storage; download works for members only",
  async () => {
    const a = att({ thumbKey: key() });
    await send("with file", [a]);
    const line = (await q.listChat(toolId)).lines.find(
      (l) => l.body === "with file",
    )!;
    const id = line.attachments[0].id;

    await expect(chat.downloadChatFile(projectId, id)).rejects.toThrow(
      `REDIRECT https://x/${a.key}/a.png`,
    );
    await expect(
      chat.downloadChatFile(projectId, crypto.randomUUID()),
    ).rejects.toThrow("Not found");
    who.id = ids.stranger;
    await expect(chat.downloadChatFile(projectId, id)).rejects.toThrow(
      "NOT_FOUND",
    );
    who.id = ids.an;

    expect(await chat.deleteChat(projectId, line.id)).toEqual({ ok: true });
    expect(removed.sort()).toEqual([a.key, a.thumbKey].sort());
    const left = await db
      .select()
      .from(s.chatAttachments)
      .where(eq(s.chatAttachments.storageKey, a.key));
    expect(left).toHaveLength(0);
  },
);
