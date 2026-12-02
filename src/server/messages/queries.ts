import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { messageComments, messages, users } from "@/db/schema";
import { isUuid } from "@/lib/uuid";

const columns = {
  id: messages.id,
  title: messages.title,
  body: messages.body,
  authorId: messages.authorId,
  authorName: users.name,
  createdAt: messages.createdAt,
  updatedAt: messages.updatedAt,
  commentCount: sql<number>`(select count(*) from message_comments c where c.message_id = "messages"."id")::int`,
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
  if (!row) return null;
  const comments = await db
    .select({
      id: messageComments.id,
      body: messageComments.body,
      createdAt: messageComments.createdAt,
      authorName: users.name,
    })
    .from(messageComments)
    .innerJoin(users, eq(users.id, messageComments.authorId))
    .where(eq(messageComments.messageId, row.id))
    .orderBy(asc(messageComments.createdAt));
  return { ...row, comments };
}
