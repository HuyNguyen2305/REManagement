import "server-only";
import { asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { checkinAskees, checkinQuestions, users } from "@/db/schema";

export type QuestionRow = {
  id: string;
  text: string;
  frequency: string;
  weekdays: number[];
  atTime: string;
  paused: boolean;
  asked: { id: string; name: string }[];
};

// A Check-ins tool's questions, oldest first, with the people each is asked of. Call only after requireMember.
export async function listQuestions(toolId: string): Promise<QuestionRow[]> {
  const rows = await db
    .select()
    .from(checkinQuestions)
    .where(eq(checkinQuestions.toolId, toolId))
    .orderBy(asc(checkinQuestions.createdAt));
  if (rows.length === 0) return [];
  const people = await db
    .select({
      questionId: checkinAskees.questionId,
      id: users.id,
      name: users.name,
    })
    .from(checkinAskees)
    .innerJoin(users, eq(users.id, checkinAskees.userId))
    .where(
      inArray(
        checkinAskees.questionId,
        rows.map((r) => r.id),
      ),
    )
    .orderBy(asc(users.name));
  return rows.map((r) => ({
    id: r.id,
    text: r.text,
    frequency: r.frequency,
    weekdays: r.weekdays,
    atTime: r.atTime,
    paused: !!r.pausedAt,
    asked: people
      .filter((p) => p.questionId === r.id)
      .map(({ id, name }) => ({ id, name })),
  }));
}
