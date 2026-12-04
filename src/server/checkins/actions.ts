"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  checkinAnswerHides,
  checkinAnswerReplies,
  checkinAnswers,
  checkinAskees,
  checkinQuestions,
} from "@/db/schema";
import { latestAsking } from "@/lib/checkins";
import { parseComment } from "@/lib/comment";
import { todayDay, zoneParts } from "@/lib/format";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import type { CommentState } from "@/server/files/comments";
import { allMembers } from "@/server/members";
import { inActiveTool } from "@/server/tool-lookup";
import { parseQuestion } from "./validate";

export type CheckinState = { error?: string; ok?: boolean };

const GONE = "That question no longer exists.";
const GONE_ANSWER = "That answer no longer exists.";
const GONE_REPLY = "That reply no longer exists.";
const WHO = "Pick people who are on this project.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can ask a question; the people asked must be members of the project.
export async function createQuestion(
  projectId: string,
  toolId: string,
  _prev: CheckinState,
  formData: FormData,
): Promise<CheckinState> {
  const gate = await toolGate(projectId, toolId, "checkins");
  if (!gate) return { error: GONE };
  const parsed = parseQuestion(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    if (!(await allMembers(tx, projectId, parsed.askedIds))) return WHO;
    const [q] = await tx
      .insert(checkinQuestions)
      .values({
        projectId,
        toolId,
        text: parsed.text,
        frequency: parsed.frequency,
        weekdays: parsed.weekdays,
        atTime: parsed.atTime,
        startOn: todayDay(),
        createdById: gate.user.id,
      })
      .returning({ id: checkinQuestions.id });
    await tx
      .insert(checkinAskees)
      .values(parsed.askedIds.map((userId) => ({ questionId: q.id, userId })));
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "checkin_question",
      subjectId: q.id,
      summary: `asked the check-in question ${parsed.text}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// Editing writes no Activity row. Changing how often resets the "every other week" anchor to today.
export async function updateQuestion(
  projectId: string,
  questionId: string,
  _prev: CheckinState,
  formData: FormData,
): Promise<CheckinState> {
  await requireMember(projectId);
  if (!isUuid(questionId)) return { error: GONE };
  const parsed = parseQuestion(formData);
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    if (!(await allMembers(tx, projectId, parsed.askedIds))) return WHO;
    const [before] = await tx
      .select({ frequency: checkinQuestions.frequency })
      .from(checkinQuestions)
      .where(
        and(
          eq(checkinQuestions.id, questionId),
          eq(checkinQuestions.projectId, projectId),
          inActiveTool(checkinQuestions.toolId),
        ),
      )
      .for("update");
    if (!before) return GONE;
    await tx
      .update(checkinQuestions)
      .set({
        text: parsed.text,
        frequency: parsed.frequency,
        weekdays: parsed.weekdays,
        atTime: parsed.atTime,
        ...(before.frequency !== parsed.frequency
          ? { startOn: todayDay() }
          : {}),
      })
      .where(eq(checkinQuestions.id, questionId));
    await tx
      .delete(checkinAskees)
      .where(eq(checkinAskees.questionId, questionId));
    await tx
      .insert(checkinAskees)
      .values(parsed.askedIds.map((userId) => ({ questionId, userId })));
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// Pause stops asking and keeps the question; resume asks again from the next scheduled time.
export async function setQuestionPaused(
  projectId: string,
  questionId: string,
  paused: boolean,
): Promise<CheckinState> {
  await requireMember(projectId);
  if (!isUuid(questionId)) return { error: GONE };
  const rows = await db
    .update(checkinQuestions)
    .set(
      paused
        ? { pausedAt: new Date() }
        : { pausedAt: null, resumedAt: new Date() },
    )
    .where(
      and(
        eq(checkinQuestions.id, questionId),
        eq(checkinQuestions.projectId, projectId),
        inActiveTool(checkinQuestions.toolId),
      ),
    )
    .returning({ id: checkinQuestions.id });
  if (!rows.length) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

// For good (until the trash in step 22).
export async function deleteQuestion(
  projectId: string,
  questionId: string,
): Promise<CheckinState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(questionId)) return { error: GONE };
  const found = await db.transaction(async (tx) => {
    const [q] = await tx
      .delete(checkinQuestions)
      .where(
        and(
          eq(checkinQuestions.id, questionId),
          eq(checkinQuestions.projectId, projectId),
          inActiveTool(checkinQuestions.toolId),
        ),
      )
      .returning({ text: checkinQuestions.text });
    if (!q) return false;
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "checkin_question",
      subjectId: questionId,
      summary: `deleted the check-in question ${q.text}`,
    });
    return true;
  });
  if (!found) return { error: GONE };
  refresh(projectId);
  return { ok: true };
}

// Answer the question's latest asking. Only the people asked can; each answers each asking once. Plain text, like a comment.
export async function answerQuestion(
  projectId: string,
  questionId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(questionId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const [q] = await tx
      .select()
      .from(checkinQuestions)
      .where(
        and(
          eq(checkinQuestions.id, questionId),
          eq(checkinQuestions.projectId, projectId),
          inActiveTool(checkinQuestions.toolId),
        ),
      );
    if (!q) return GONE;
    const [asked] = await tx
      .select({ userId: checkinAskees.userId })
      .from(checkinAskees)
      .where(
        and(
          eq(checkinAskees.questionId, questionId),
          eq(checkinAskees.userId, user.id),
        ),
      );
    if (!asked) return "This question wasn't asked of you.";
    const day = q.pausedAt
      ? null
      : latestAsking(
          q,
          zoneParts(new Date()),
          zoneParts(q.resumedAt ?? q.createdAt),
        );
    if (!day) return "There is nothing to answer right now.";
    const [row] = await tx
      .insert(checkinAnswers)
      .values({
        projectId,
        toolId: q.toolId,
        questionId,
        userId: user.id,
        forDate: day,
        body: parsed.body,
      })
      .onConflictDoNothing()
      .returning({ id: checkinAnswers.id });
    if (!row) return "You already answered this one.";
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "answered",
      subjectType: "checkin_question",
      subjectId: questionId,
      summary: `answered the check-in question ${q.text}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 };
}

// Edit your own answer. The same text is not an edit.
export async function editAnswer(
  projectId: string,
  answerId: string,
  _prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(answerId)) return { error: GONE_ANSWER };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const [a] = await db
    .select({ userId: checkinAnswers.userId, body: checkinAnswers.body })
    .from(checkinAnswers)
    .where(
      and(
        eq(checkinAnswers.id, answerId),
        eq(checkinAnswers.projectId, projectId),
        inActiveTool(checkinAnswers.toolId),
      ),
    );
  if (!a) return { error: GONE_ANSWER };
  if (a.userId !== user.id)
    return { error: "You can only edit your own answers." };
  if (parsed.body !== a.body) {
    await db
      .update(checkinAnswers)
      .set({ body: parsed.body, editedAt: new Date() })
      .where(eq(checkinAnswers.id, answerId));
    refresh(projectId);
  }
  return { posted: 1 };
}

// Your own answer goes for everyone, for good; the question is then open for you again. Its "answered" Activity row stays.
// Anyone else's answer is only hidden from your own view, for good (nobody else loses it).
export async function removeAnswer(
  projectId: string,
  answerId: string,
): Promise<CheckinState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(answerId)) return { error: GONE_ANSWER };
  const error = await db.transaction(async (tx) => {
    const [a] = await tx
      .select({ userId: checkinAnswers.userId })
      .from(checkinAnswers)
      .where(
        and(
          eq(checkinAnswers.id, answerId),
          eq(checkinAnswers.projectId, projectId),
          inActiveTool(checkinAnswers.toolId),
        ),
      );
    if (!a) return GONE_ANSWER;
    if (a.userId === user.id)
      await tx.delete(checkinAnswers).where(eq(checkinAnswers.id, answerId));
    else
      await tx
        .insert(checkinAnswerHides)
        .values({ answerId, userId: user.id })
        .onConflictDoNothing();
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { ok: true };
}

// Any member can reply under an answer (not only the people asked).
export async function replyToAnswer(
  projectId: string,
  answerId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(answerId)) return { error: GONE_ANSWER };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const error = await db.transaction(async (tx) => {
    const [a] = await tx
      .select({
        questionId: checkinAnswers.questionId,
        text: checkinQuestions.text,
      })
      .from(checkinAnswers)
      .innerJoin(
        checkinQuestions,
        eq(checkinQuestions.id, checkinAnswers.questionId),
      )
      .where(
        and(
          eq(checkinAnswers.id, answerId),
          eq(checkinAnswers.projectId, projectId),
          inActiveTool(checkinAnswers.toolId),
        ),
      );
    if (!a) return GONE_ANSWER;
    await tx
      .insert(checkinAnswerReplies)
      .values({ answerId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "replied",
      subjectType: "checkin_question",
      subjectId: a.questionId,
      summary: `replied to an answer to the check-in question ${a.text}`,
    });
    return null;
  });
  if (error) return { error };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 };
}

// Only the author deletes a reply (an Admin cannot); for good.
export async function deleteReply(
  projectId: string,
  replyId: string,
): Promise<CheckinState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(replyId)) return { error: GONE_REPLY };
  const rows = await db
    .delete(checkinAnswerReplies)
    .where(
      and(
        eq(checkinAnswerReplies.id, replyId),
        eq(checkinAnswerReplies.authorId, user.id),
        inArray(
          checkinAnswerReplies.answerId,
          db
            .select({ id: checkinAnswers.id })
            .from(checkinAnswers)
            .where(
              and(
                eq(checkinAnswers.projectId, projectId),
                inActiveTool(checkinAnswers.toolId),
              ),
            ),
        ),
      ),
    )
    .returning({ id: checkinAnswerReplies.id });
  if (!rows.length) return { error: GONE_REPLY };
  refresh(projectId);
  return { ok: true };
}
