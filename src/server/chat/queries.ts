import "server-only";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { chatMessages, users } from "@/db/schema";
import type { ChatLine } from "@/lib/chat";

export const CHAT_PAGE = 50;

// The newest `limit` messages of a room, oldest first, and whether older ones exist. Call only after requireMember.
export async function listChat(
  toolId: string,
  limit = CHAT_PAGE,
): Promise<{ lines: ChatLine[]; hasMore: boolean }> {
  const rows = await db
    .select({
      id: chatMessages.id,
      authorId: chatMessages.authorId,
      authorName: users.name,
      body: chatMessages.body,
      createdAt: chatMessages.createdAt,
    })
    .from(chatMessages)
    .innerJoin(users, eq(users.id, chatMessages.authorId))
    .where(eq(chatMessages.toolId, toolId))
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(limit + 1);
  return {
    lines: rows.slice(0, limit).reverse(),
    hasMore: rows.length > limit,
  };
}
