import "server-only";
import { and, asc, desc, eq, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  messageCategories,
  messageComments,
  messages,
  users,
} from "@/db/schema";
import { sortMessages, type MessageSort } from "@/lib/messages";
import { isUuid } from "@/lib/uuid";

const columns = {
  id: messages.id,
  title: messages.title,
  body: messages.body,
  toolId: messages.toolId,
  authorId: messages.authorId,
  authorName: users.name,
  createdAt: messages.createdAt,
  updatedAt: messages.updatedAt,
  pinnedAt: messages.pinnedAt,
  scheduled: sql<boolean>`${messages.createdAt} > now()`, // a post date still ahead: only its author sees it
  categoryId: messages.categoryId,
  categoryEmoji: messageCategories.emoji,
  categoryName: messageCategories.name,
  lastCommentAt:
    sql<Date | null>`(select max(c.created_at) from message_comments c where c.message_id = "messages"."id")`.mapWith(
      (v) => (v ? new Date(v) : null),
    ),
  commentCount: sql<number>`(select count(*) from message_comments c where c.message_id = "messages"."id")::int`,
};

// A scheduled post (post date still ahead) is seen by its author only.
const visibleTo = (viewerId: string) =>
  or(lte(messages.createdAt, sql`now()`), eq(messages.authorId, viewerId));

// Lists need only the start of a post for the 2-line preview, so the rest of a long body is never loaded.
const excerpt = sql<string>`left(${messages.body}, 600)`;

// Pinned posts first (newest pin first), then the rest in the chosen order. Call only after requireMember.
export async function listMessages(
  toolId: string,
  viewerId: string,
  opts: { sort?: MessageSort; categoryId?: string } = {},
) {
  const rows = await db
    .select({ ...columns, body: excerpt })
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .leftJoin(messageCategories, eq(messageCategories.id, messages.categoryId))
    .where(
      and(
        eq(messages.toolId, toolId),
        visibleTo(viewerId),
        opts.categoryId ? eq(messages.categoryId, opts.categoryId) : undefined,
      ),
    )
    .orderBy(desc(messages.createdAt));
  const pinned = rows
    .filter((m) => m.pinnedAt)
    .sort((a, b) => b.pinnedAt!.getTime() - a.pinnedAt!.getTime());
  const rest = sortMessages(
    rows.filter((m) => !m.pinnedAt),
    opts.sort ?? "newest",
  );
  return { pinned, rest, all: [...pinned, ...rest] };
}

// The project-home card: pinned first, then newest, cut in SQL so the other posts are never loaded.
export function listLatestMessages(
  toolId: string,
  limit: number,
  viewerId: string,
) {
  return db
    .select(columns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .leftJoin(messageCategories, eq(messageCategories.id, messages.categoryId))
    .where(and(eq(messages.toolId, toolId), visibleTo(viewerId)))
    .orderBy(
      sql`${messages.pinnedAt} desc nulls last`,
      desc(messages.createdAt),
    )
    .limit(limit);
}

export function listCategories(toolId: string) {
  return db
    .select({
      id: messageCategories.id,
      emoji: messageCategories.emoji,
      name: messageCategories.name,
    })
    .from(messageCategories)
    .where(eq(messageCategories.toolId, toolId))
    .orderBy(asc(messageCategories.createdAt), asc(messageCategories.name));
}

export async function getMessage(
  projectId: string,
  messageId: string,
  viewerId: string,
) {
  if (!isUuid(messageId)) return null;
  const [row] = await db
    .select(columns)
    .from(messages)
    .innerJoin(users, eq(users.id, messages.authorId))
    .leftJoin(messageCategories, eq(messageCategories.id, messages.categoryId))
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.projectId, projectId),
        visibleTo(viewerId),
      ),
    );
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
