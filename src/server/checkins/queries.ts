import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  checkinAnswerHides,
  checkinAnswerReplies,
  checkinAnswers,
  checkinAskees,
  checkinQuestions,
  users,
} from "@/db/schema";
import { addDays } from "@/lib/calendar";
import { latestAsking } from "@/lib/checkins";
import { zoneParts } from "@/lib/format";
import { isUuid } from "@/lib/uuid";

type Person = { id: string; name: string };
export type QuestionRow = {
  id: string;
  text: string;
  frequency: string;
  weekdays: number[];
  atTime: string;
  paused: boolean;
  asked: Person[];
  latest: string | null; // the day of the asking people can answer now
  answered: number; // how many of those asked answered it
  open: boolean; // the viewer is asked, has not answered it, and the question is not paused
};

type Row = typeof checkinQuestions.$inferSelect;
const askingOf = (q: Row) =>
  latestAsking(q, zoneParts(new Date()), zoneParts(q.resumedAt ?? q.createdAt));

// A Check-ins tool's questions, oldest first, with who is asked, the latest asking and who answered it.
// Call only after requireMember.
export async function listQuestions(
  toolId: string,
  viewerId: string,
): Promise<QuestionRow[]> {
  const rows = await db
    .select()
    .from(checkinQuestions)
    .where(eq(checkinQuestions.toolId, toolId))
    .orderBy(asc(checkinQuestions.createdAt));
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const [people, answers] = await Promise.all([
    db
      .select({
        questionId: checkinAskees.questionId,
        id: users.id,
        name: users.name,
      })
      .from(checkinAskees)
      .innerJoin(users, eq(users.id, checkinAskees.userId))
      .where(
        and(
          inArray(checkinAskees.questionId, ids),
          isNull(users.deactivatedAt),
        ),
      )
      .orderBy(asc(users.name)),
    // Only the recent askings matter here (the latest one is at most a month and a half back).
    db
      .select({
        questionId: checkinAnswers.questionId,
        userId: checkinAnswers.userId,
        forDate: checkinAnswers.forDate,
      })
      .from(checkinAnswers)
      .where(
        and(
          inArray(checkinAnswers.questionId, ids),
          gte(checkinAnswers.forDate, addDays(zoneParts(new Date()).day, -46)),
        ),
      ),
  ]);
  return rows.map((r) => {
    const asked = people
      .filter((p) => p.questionId === r.id)
      .map(({ id, name }) => ({ id, name }));
    const latest = askingOf(r);
    const done = new Set(
      answers
        .filter((a) => a.questionId === r.id && a.forDate === latest)
        .map((a) => a.userId),
    );
    return {
      id: r.id,
      text: r.text,
      frequency: r.frequency,
      weekdays: r.weekdays,
      atTime: r.atTime,
      paused: !!r.pausedAt,
      asked,
      latest,
      answered: asked.filter((p) => done.has(p.id)).length,
      open:
        !r.pausedAt &&
        !!latest &&
        asked.some((p) => p.id === viewerId) &&
        !done.has(viewerId),
    };
  });
}

export type AnswerRow = {
  id: string;
  userId: string;
  name: string;
  body: string;
  createdAt: Date;
  edited: boolean;
  replies: {
    id: string;
    authorId: string;
    name: string;
    body: string;
    createdAt: Date;
  }[];
};

// One question with every answer grouped by the day it was asked (newest day first), and who has not answered the latest asking.
// Null when missing or in another project.
export async function getQuestion(
  projectId: string,
  questionId: string,
  viewerId: string,
) {
  if (!isUuid(questionId)) return null;
  const [q] = await db
    .select()
    .from(checkinQuestions)
    .where(
      and(
        eq(checkinQuestions.id, questionId),
        eq(checkinQuestions.projectId, projectId),
      ),
    );
  if (!q) return null;
  const [asked, answers] = await Promise.all([
    db
      .select({ id: users.id, name: users.name })
      .from(checkinAskees)
      .innerJoin(users, eq(users.id, checkinAskees.userId))
      .where(
        and(eq(checkinAskees.questionId, q.id), isNull(users.deactivatedAt)),
      )
      .orderBy(asc(users.name)),
    db
      .select({
        id: checkinAnswers.id,
        userId: checkinAnswers.userId,
        name: users.name,
        body: checkinAnswers.body,
        createdAt: checkinAnswers.createdAt,
        editedAt: checkinAnswers.editedAt,
        forDate: checkinAnswers.forDate,
      })
      .from(checkinAnswers)
      .innerJoin(users, eq(users.id, checkinAnswers.userId))
      .where(eq(checkinAnswers.questionId, q.id))
      .orderBy(desc(checkinAnswers.forDate), asc(checkinAnswers.createdAt))
      .limit(500),
  ]);
  const hidden = new Set(
    answers.length
      ? (
          await db
            .select({ id: checkinAnswerHides.answerId })
            .from(checkinAnswerHides)
            .where(
              and(
                eq(checkinAnswerHides.userId, viewerId),
                inArray(
                  checkinAnswerHides.answerId,
                  answers.map((a) => a.id),
                ),
              ),
            )
        ).map((h) => h.id)
      : [],
  );
  const replies = answers.length
    ? await db
        .select({
          id: checkinAnswerReplies.id,
          answerId: checkinAnswerReplies.answerId,
          authorId: checkinAnswerReplies.authorId,
          name: users.name,
          body: checkinAnswerReplies.body,
          createdAt: checkinAnswerReplies.createdAt,
        })
        .from(checkinAnswerReplies)
        .innerJoin(users, eq(users.id, checkinAnswerReplies.authorId))
        .where(
          inArray(
            checkinAnswerReplies.answerId,
            answers.map((a) => a.id),
          ),
        )
        .orderBy(asc(checkinAnswerReplies.createdAt))
    : [];
  const latest = askingOf(q);
  const days: { day: string; answers: AnswerRow[] }[] = [];
  for (const a of answers) {
    if (hidden.has(a.id)) continue;
    let group = days.find((d) => d.day === a.forDate);
    if (!group) days.push((group = { day: a.forDate, answers: [] }));
    group.answers.push({
      id: a.id,
      userId: a.userId,
      name: a.name,
      body: a.body,
      createdAt: a.createdAt,
      edited: !!a.editedAt,
      replies: replies.filter((r) => r.answerId === a.id),
    });
  }
  const answeredLatest = new Set(
    answers.filter((a) => a.forDate === latest).map((a) => a.userId),
  );
  return {
    id: q.id,
    toolId: q.toolId,
    text: q.text,
    frequency: q.frequency,
    weekdays: q.weekdays,
    atTime: q.atTime,
    paused: !!q.pausedAt,
    asked,
    latest,
    waiting: asked.filter((p) => !answeredLatest.has(p.id)),
    open:
      !q.pausedAt &&
      !!latest &&
      asked.some((p) => p.id === viewerId) &&
      !answeredLatest.has(viewerId),
    days,
  };
}
