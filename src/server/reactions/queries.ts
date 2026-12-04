import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { reactions, users } from "@/db/schema";
import type { Boost, ReactionType } from "@/lib/reactions";

// The boosts on many things of one kind, oldest first, in one query. Call only after requireMember.
export async function listReactions(
  type: ReactionType,
  ids: string[],
): Promise<Map<string, Boost[]>> {
  const byId = new Map<string, Boost[]>();
  if (ids.length === 0) return byId;
  const rows = await db
    .select({
      subjectId: reactions.subjectId,
      emoji: reactions.emoji,
      userId: reactions.userId,
      name: users.name,
    })
    .from(reactions)
    .innerJoin(users, eq(users.id, reactions.userId))
    .where(
      and(eq(reactions.subjectType, type), inArray(reactions.subjectId, ids)),
    )
    .orderBy(asc(reactions.createdAt), asc(reactions.id));
  for (const { subjectId, ...boost } of rows)
    byId.set(subjectId, [...(byId.get(subjectId) ?? []), boost]);
  return byId;
}
