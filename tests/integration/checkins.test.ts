import { existsSync, readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

// Check-ins against the real test database (needs migration 0028). Read .env.local directly: a blank .env would otherwise win.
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
    toolGate: async (projectId: string, toolId: string, kind: "checkins") => {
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
let c: typeof import("@/server/checkins/actions");
let q: typeof import("@/server/checkins/queries");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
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
  c = await import("@/server/checkins/actions");
  q = await import("@/server/checkins/queries");
  await db.insert(s.users).values([
    { id: ids.an, email: `cards-${ids.an}@example.test`, name: "An" },
    { id: ids.binh, email: `cards-${ids.binh}@example.test`, name: "Bình" },
    {
      id: ids.stranger,
      email: `cards-${ids.stranger}@example.test`,
      name: "Other",
    },
  ]);
  [{ id: projectId }, { id: otherProjectId }] = await db
    .insert(s.projects)
    .values([
      { name: "Cards test", createdById: ids.an },
      { name: "Cards test other", createdById: ids.an },
    ])
    .returning({ id: s.projects.id });
  await db.insert(s.memberships).values([
    { projectId, userId: ids.an },
    { projectId, userId: ids.binh },
  ]);
  [{ id: toolId }] = await db
    .insert(s.projectTools)
    .values({ projectId, kind: "checkins", name: "Check-ins" })
    .returning({ id: s.projectTools.id });
  [{ id: otherToolId }] = await db
    .insert(s.projectTools)
    .values({ projectId: otherProjectId, kind: "checkins", name: "Check-ins" })
    .returning({ id: s.projectTools.id });
});

afterAll(async () => {
  if (!live) return;
  await db.delete(s.projects).where(eq(s.projects.id, projectId));
  await db.delete(s.projects).where(eq(s.projects.id, otherProjectId));
  for (const id of [ids.an, ids.binh, ids.stranger])
    await db.delete(s.users).where(eq(s.users.id, id));
});

const acts = async () =>
  db.query.activity.findMany({ where: eq(s.activity.projectId, projectId) });
const ask = (o: Record<string, string> = {}, asked = [ids.binh]) => {
  const f = form({
    text: "Hôm nay bạn làm gì?",
    frequency: "daily",
    when: "morning",
    ...o,
  });
  f.append("day", "1");
  f.append("day", "2");
  for (const a of asked) f.append("asked", a);
  return f;
};

d(
  "questions: members only, asked people must be members, edit, pause, delete, logged",
  async () => {
    as(ids.an);
    expect(await c.createQuestion(projectId, toolId, {}, ask())).toEqual({
      ok: true,
    });
    expect(
      await c.createQuestion(projectId, toolId, {}, ask({}, [ids.stranger])),
    ).toHaveProperty("error"); // not on the project
    expect(
      await c.createQuestion(projectId, otherToolId, {}, ask()),
    ).toHaveProperty("error"); // another project's tool
    expect(
      await c.createQuestion(projectId, toolId, {}, ask({ text: " " })),
    ).toHaveProperty("error");
    const [first] = await q.listQuestions(toolId, ids.an);
    expect(first).toMatchObject({
      text: "Hôm nay bạn làm gì?",
      frequency: "daily",
      weekdays: [1, 2],
      atTime: "09:00",
      paused: false,
    });
    expect(first.asked.map((p) => p.name)).toEqual(["Bình"]);

    expect(
      await c.updateQuestion(
        projectId,
        first.id,
        {},
        ask(
          {
            text: "Tuần này có gì khó?",
            frequency: "weekly",
            weekday: "5",
            when: "evening",
          },
          [ids.an, ids.binh],
        ),
      ),
    ).toEqual({ ok: true });
    expect(
      await c.updateQuestion(otherProjectId, first.id, {}, ask()),
    ).toHaveProperty("error"); // wrong project
    const [edited] = await q.listQuestions(toolId, ids.an);
    expect(edited).toMatchObject({
      text: "Tuần này có gì khó?",
      frequency: "weekly",
      weekdays: [5],
      atTime: "16:30",
    });
    expect(edited.asked).toHaveLength(2);

    // a new "how often" restarts the every-other-week anchor at today; the people asked are replaced
    expect(
      await c.updateQuestion(
        projectId,
        first.id,
        {},
        ask({ frequency: "biweekly", weekday: "5" }, [ids.an]),
      ),
    ).toEqual({ ok: true });
    const [row] = await db
      .select()
      .from(s.checkinQuestions)
      .where(eq(s.checkinQuestions.id, first.id));
    expect(row.startOn).toBe((await import("@/lib/format")).todayDay());
    expect((await q.listQuestions(toolId, ids.an))[0].asked).toHaveLength(1);

    expect(
      await c.setQuestionPaused(otherProjectId, first.id, true),
    ).toHaveProperty("error");
    expect(await c.setQuestionPaused(projectId, first.id, true)).toEqual({
      ok: true,
    });
    expect((await q.listQuestions(toolId, ids.an))[0].paused).toBe(true);
    expect(await c.setQuestionPaused(projectId, first.id, false)).toEqual({
      ok: true,
    });

    expect(await c.deleteQuestion(otherProjectId, first.id)).toHaveProperty(
      "error",
    );
    expect(await c.deleteQuestion(projectId, first.id)).toEqual({ ok: true });
    expect(await c.deleteQuestion(projectId, first.id)).toHaveProperty("error"); // already gone
    expect(await q.listQuestions(toolId, ids.an)).toHaveLength(0);
    expect(await db.select().from(s.checkinAskees)).not.toContainEqual(
      expect.objectContaining({ questionId: first.id }),
    );
    const verbs = (await acts()).map((a) => `${a.subjectType}:${a.verb}`);
    expect(verbs.filter((v) => v === "checkin_question:added")).toHaveLength(1); // the refused ones wrote nothing
    expect(verbs).toContain("checkin_question:deleted");

    // a stranger is turned away; a removed tool is read-only
    as(ids.stranger);
    await expect(
      c.createQuestion(projectId, toolId, {}, ask()),
    ).rejects.toThrow("NOT_FOUND");
    as(ids.an);
    await c.createQuestion(projectId, toolId, {}, ask());
    const [left] = await q.listQuestions(toolId, ids.an);
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, toolId));
    expect(await c.createQuestion(projectId, toolId, {}, ask())).toHaveProperty(
      "error",
    );
    expect(
      await c.updateQuestion(projectId, left.id, {}, ask()),
    ).toHaveProperty("error");
    expect(await c.deleteQuestion(projectId, left.id)).toHaveProperty("error");
  },
);

d(
  "answers: only the people asked, once per asking, only when one is due, logged, grouped by day",
  async () => {
    const { zoneParts } = await import("@/lib/format");
    as(ids.an);
    const [tool] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "checkins", name: "Check-ins answers" })
      .returning({ id: s.projectTools.id });
    const old = new Date(Date.now() - 5 * 86_400_000);
    const make = async (
      text: string,
      o: Record<string, unknown>,
      asked: string[],
    ) => {
      const [row] = await db
        .insert(s.checkinQuestions)
        .values({
          projectId,
          toolId: tool.id,
          text,
          frequency: "daily",
          weekdays: [0, 1, 2, 3, 4, 5, 6],
          atTime: "00:00", // every day's time has passed, so the latest asking is today
          startOn: "2020-01-01",
          createdById: ids.an,
          createdAt: old,
          ...o,
        })
        .returning({ id: s.checkinQuestions.id });
      await db
        .insert(s.checkinAskees)
        .values(asked.map((userId) => ({ questionId: row.id, userId })));
      return row.id;
    };
    const both = await make("Hôm nay bạn làm gì?", {}, [ids.an, ids.binh]);
    const onlyAn = await make("Chỉ An", {}, [ids.an]);
    const paused = await make("Tạm dừng", { pausedAt: new Date() }, [ids.an]);
    const notYet = await make(
      "Chưa đến giờ",
      { atTime: "23:59", createdAt: new Date() },
      [ids.an],
    );
    const today = zoneParts(new Date()).day;
    const say = (body: string) => form({ body });

    let list = await q.listQuestions(tool.id, ids.an);
    expect(list.find((x) => x.id === both)).toMatchObject({
      latest: today,
      open: true,
      answered: 0,
    });
    expect(list.find((x) => x.id === paused)).toMatchObject({ open: false });
    expect(list.find((x) => x.id === notYet)).toMatchObject({
      latest: null,
      open: false,
    });

    expect(
      await c.answerQuestion(projectId, both, {}, say("Lắp đèn")),
    ).toMatchObject({ posted: 1 });
    expect(await c.answerQuestion(projectId, both, {}, say("Lần nữa"))).toEqual(
      { error: "You already answered this one." },
    );
    expect(
      await c.answerQuestion(projectId, both, {}, say("  ")),
    ).toHaveProperty("error");
    expect(
      await c.answerQuestion(otherProjectId, both, {}, say("x")),
    ).toHaveProperty("error"); // wrong project
    expect(await c.answerQuestion(projectId, paused, {}, say("x"))).toEqual({
      error: "There is nothing to answer right now.",
    });
    expect(await c.answerQuestion(projectId, notYet, {}, say("x"))).toEqual({
      error: "There is nothing to answer right now.",
    });

    as(ids.binh); // a member who was not asked this one
    expect(await c.answerQuestion(projectId, onlyAn, {}, say("x"))).toEqual({
      error: "This question wasn't asked of you.",
    });
    expect(
      await c.answerQuestion(projectId, both, {}, say("Đo mặt bằng")),
    ).toMatchObject({ posted: 1 });
    as(ids.an);

    list = await q.listQuestions(tool.id, ids.an);
    expect(list.find((x) => x.id === both)).toMatchObject({
      answered: 2,
      open: false,
    });
    // a deactivated person is no longer counted or waited on
    await db
      .update(s.users)
      .set({ deactivatedAt: new Date() })
      .where(eq(s.users.id, ids.binh));
    list = await q.listQuestions(tool.id, ids.an);
    expect(list.find((x) => x.id === both)).toMatchObject({ answered: 1 });
    expect(list.find((x) => x.id === both)?.asked).toHaveLength(1);
    await db
      .update(s.users)
      .set({ deactivatedAt: null })
      .where(eq(s.users.id, ids.binh));

    // pause then resume: the missed askings do not come back, only the next one counts
    const gap = await make("Nghỉ rồi tiếp", {}, [ids.an]);
    await c.setQuestionPaused(projectId, gap, true);
    await c.setQuestionPaused(projectId, gap, false);
    expect(
      (await q.listQuestions(tool.id, ids.an)).find((x) => x.id === gap),
    ).toMatchObject({ latest: null, open: false });
    expect(await c.answerQuestion(projectId, gap, {}, say("x"))).toEqual({
      error: "There is nothing to answer right now.",
    });

    const page = await q.getQuestion(projectId, both, ids.binh);
    expect(page?.days).toHaveLength(1);
    expect(page?.days[0].day).toBe(today);
    expect(page?.days[0].answers.map((a) => [a.name, a.body])).toEqual([
      ["An", "Lắp đèn"],
      ["Bình", "Đo mặt bằng"],
    ]);
    expect(page?.waiting).toEqual([]);
    expect(await q.getQuestion(otherProjectId, both, ids.an)).toBeNull();

    expect((await acts()).filter((a) => a.verb === "answered")).toHaveLength(2); // the refused ones wrote nothing

    // a stranger is turned away; a removed tool is read-only; deleting the question deletes its answers
    as(ids.stranger);
    await expect(
      c.answerQuestion(projectId, onlyAn, {}, say("x")),
    ).rejects.toThrow("NOT_FOUND");
    as(ids.an);
    expect(
      await c.answerQuestion(projectId, onlyAn, {}, say("Của An")),
    ).toMatchObject({ posted: 1 });
    const fresh = await make("Mới", {}, [ids.an]);
    await db
      .update(s.projectTools)
      .set({ removedAt: new Date() })
      .where(eq(s.projectTools.id, tool.id));
    expect(await c.answerQuestion(projectId, fresh, {}, say("x"))).toEqual({
      error: "That question no longer exists.",
    });
    await db
      .update(s.projectTools)
      .set({ removedAt: null })
      .where(eq(s.projectTools.id, tool.id));
    await db.delete(s.checkinQuestions).where(eq(s.checkinQuestions.id, both));
    expect(
      await db
        .select()
        .from(s.checkinAnswers)
        .where(eq(s.checkinAnswers.questionId, both)),
    ).toHaveLength(0);
  },
);

d(
  "answers: only the author edits (same text is not an edit); the author deletes for everyone; anyone else only hides it from their own view",
  async () => {
    as(ids.an);
    const [tool] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "checkins", name: "Check-ins edit" })
      .returning({ id: s.projectTools.id });
    const [row] = await db
      .insert(s.checkinQuestions)
      .values({
        projectId,
        toolId: tool.id,
        text: "Sửa và xoá",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        atTime: "00:00",
        startOn: "2020-01-01",
        createdById: ids.an,
        createdAt: new Date(Date.now() - 5 * 86_400_000),
      })
      .returning({ id: s.checkinQuestions.id });
    await db.insert(s.checkinAskees).values([
      { questionId: row.id, userId: ids.an },
      { questionId: row.id, userId: ids.binh },
    ]);
    const say = (body: string) => form({ body });
    await c.answerQuestion(projectId, row.id, {}, say("Của An"));
    as(ids.binh);
    await c.answerQuestion(projectId, row.id, {}, say("Của Bình"));
    const rows = await db
      .select()
      .from(s.checkinAnswers)
      .where(eq(s.checkinAnswers.questionId, row.id));
    const mine = rows.find((r) => r.userId === ids.binh)!;
    const hers = rows.find((r) => r.userId === ids.an)!;

    // only the author edits; the same text is not an edit
    expect(await c.editAnswer(projectId, hers.id, {}, say("Hack"))).toEqual({
      error: "You can only edit your own answers.",
    });
    expect(await c.editAnswer(projectId, mine.id, {}, say("Của Bình"))).toEqual(
      { posted: 1 },
    );
    expect(
      await c.editAnswer(projectId, mine.id, {}, say("  ")),
    ).toHaveProperty("error");
    expect(
      await c.editAnswer(otherProjectId, mine.id, {}, say("x")),
    ).toHaveProperty("error");
    let page = await q.getQuestion(projectId, row.id, ids.binh);
    expect(page?.days[0].answers.map((a) => a.edited)).toEqual([false, false]);
    await c.editAnswer(projectId, mine.id, {}, say("Bình sửa"));
    page = await q.getQuestion(projectId, row.id, ids.binh);
    expect(page?.days[0].answers.map((a) => [a.body, a.edited]).sort()).toEqual(
      [
        ["Bình sửa", true],
        ["Của An", false],
      ],
    );

    // someone else's answer is only hidden from me; it still counts as answered and An still sees it
    expect(await c.removeAnswer(projectId, hers.id)).toEqual({ ok: true });
    page = await q.getQuestion(projectId, row.id, ids.binh);
    expect(page?.days[0].answers.map((a) => a.body)).toEqual(["Bình sửa"]);
    expect(page?.waiting).toEqual([]);
    expect(
      await db
        .select()
        .from(s.checkinAnswers)
        .where(eq(s.checkinAnswers.id, hers.id)),
    ).toHaveLength(1);
    as(ids.an);
    page = await q.getQuestion(projectId, row.id, ids.an);
    expect(page?.days[0].answers).toHaveLength(2);

    // my own answer goes for everyone, and the question is open for me again
    expect(await c.removeAnswer(projectId, hers.id)).toEqual({ ok: true });
    page = await q.getQuestion(projectId, row.id, ids.an);
    expect(page?.days[0].answers.map((a) => a.body)).toEqual(["Bình sửa"]);
    expect(page?.open).toBe(true);
    expect(await c.removeAnswer(projectId, hers.id)).toEqual({
      error: "That answer no longer exists.",
    });
    as(ids.stranger);
    await expect(c.removeAnswer(projectId, mine.id)).rejects.toThrow(
      "NOT_FOUND",
    );
    await db.delete(s.projectTools).where(eq(s.projectTools.id, tool.id));
  },
);

d(
  "replies: any member replies (logged), blank refused, only the author deletes, they go with the answer",
  async () => {
    as(ids.an);
    const [tool] = await db
      .insert(s.projectTools)
      .values({ projectId, kind: "checkins", name: "Check-ins replies" })
      .returning({ id: s.projectTools.id });
    const [row] = await db
      .insert(s.checkinQuestions)
      .values({
        projectId,
        toolId: tool.id,
        text: "Trả lời",
        frequency: "daily",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        atTime: "00:00",
        startOn: "2020-01-01",
        createdById: ids.an,
        createdAt: new Date(Date.now() - 5 * 86_400_000),
      })
      .returning({ id: s.checkinQuestions.id });
    await db
      .insert(s.checkinAskees)
      .values([{ questionId: row.id, userId: ids.an }]);
    await c.answerQuestion(projectId, row.id, {}, form({ body: "Xong" }));
    const [ans] = await db
      .select()
      .from(s.checkinAnswers)
      .where(eq(s.checkinAnswers.questionId, row.id));
    const say = (body: string) => form({ body });

    as(ids.binh); // not asked, still a member
    expect(await c.replyToAnswer(projectId, ans.id, {}, say("Tốt"))).toEqual({
      posted: 1,
    });
    expect(
      await c.replyToAnswer(projectId, ans.id, {}, say("  ")),
    ).toHaveProperty("error");
    expect(await c.replyToAnswer(otherProjectId, ans.id, {}, say("x"))).toEqual(
      { error: "That answer no longer exists." },
    );
    expect((await acts()).filter((a) => a.verb === "replied")).toHaveLength(1);
    const page = await q.getQuestion(projectId, row.id, ids.an);
    const reply = page!.days[0].answers[0].replies;
    expect(reply.map((r) => [r.name, r.body])).toEqual([["Bình", "Tốt"]]);

    // boosts: any member on an answer and on a reply; a stranger and another project are refused
    const { toggleReaction } = await import("@/server/reactions/actions");
    const rid = (await q.getQuestion(projectId, row.id, ids.an))!.days[0]
      .answers[0].replies[0].id;
    expect(
      await toggleReaction(projectId, "checkin_answer", ans.id, "👍"),
    ).toEqual({});
    expect(
      await toggleReaction(projectId, "checkin_answer_reply", rid, "🚀"),
    ).toEqual({});
    expect(
      await toggleReaction(otherProjectId, "checkin_answer", ans.id, "👍"),
    ).toEqual({ error: "That no longer exists." });
    const { listReactions } = await import("@/server/reactions/queries");
    expect(
      [...(await listReactions("checkin_answer", [ans.id])).get(ans.id)!].map(
        (b) => b.emoji,
      ),
    ).toEqual(["👍"]);
    expect(
      (await listReactions("checkin_answer_reply", [rid])).get(rid)!,
    ).toHaveLength(1);
    expect(
      await toggleReaction(projectId, "checkin_answer", ans.id, "👍"),
    ).toEqual({}); // taken back
    expect(
      (await listReactions("checkin_answer", [ans.id])).get(ans.id),
    ).toBeUndefined();

    // only the author deletes: the answer's author and an Admin are refused
    as(ids.an, "admin");
    expect(await c.deleteReply(projectId, reply[0].id)).toEqual({
      error: "That reply no longer exists.",
    });
    as(ids.binh);
    expect(await c.deleteReply(otherProjectId, reply[0].id)).toEqual({
      error: "That reply no longer exists.",
    });
    expect(await c.deleteReply(projectId, reply[0].id)).toEqual({ ok: true });

    // deleting the answer takes its replies along
    await c.replyToAnswer(projectId, ans.id, {}, say("Lại"));
    as(ids.stranger);
    await expect(
      c.replyToAnswer(projectId, ans.id, {}, say("x")),
    ).rejects.toThrow("NOT_FOUND");
    await db.delete(s.reactions).where(eq(s.reactions.subjectId, rid)); // boosts are not tied to what they are on
    await db.delete(s.checkinAnswers).where(eq(s.checkinAnswers.id, ans.id));
    expect(
      await db
        .select()
        .from(s.checkinAnswerReplies)
        .where(eq(s.checkinAnswerReplies.answerId, ans.id)),
    ).toHaveLength(0);
    await db.delete(s.projectTools).where(eq(s.projectTools.id, tool.id));
  },
);
