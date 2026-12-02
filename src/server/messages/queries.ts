import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { messages, users } from "@/db/schema";
import { isUuid } from "@/lib/uuid";

const columns = {
  id: messages.id,
  title: messages.title,
  body: messages.body,
  authorId: messages.authorId,
  authorName: users.name,
  createdAt: messages.createdAt,
  updatedAt: messages.updatedAt,
};

// Newest first. Call only after requireMember.
export function listMessages(projectId: string, limit?: number) {
  const q = db
    .select(columns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .where(eq(messages.projectId, projectId))
    .orderBy(desc(messages.createdAt));
  return limit ? q.limit(limit) : q;
}

export async function getMessage(projectId: string, messageId: string) {
  if (!isUuid(messageId)) return null;
  const [row] = await db
    .select(columns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .where(and(eq(messages.id, messageId), eq(messages.projectId, projectId)));
  return row ?? null;
}
