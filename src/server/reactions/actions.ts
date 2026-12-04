"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { reactions } from "@/db/schema";
import { isReactionEmoji, isReactionType } from "@/lib/reactions";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { projectOf } from "./subject";

// Boost a thing with an emoji, or take your own boost back if it is already there. Any member (or Admin). A boost writes no
// Activity row: one row per click would bury the feed.
export async function toggleReaction(
  projectId: string,
  type: string,
  subjectId: string,
  emoji: string,
): Promise<{ error?: string }> {
  const { user } = await requireMember(projectId);
  if (!isReactionType(type) || !isUuid(subjectId) || !isReactionEmoji(emoji))
    return { error: "That can't be boosted." };
  // The thing must be in this project, or someone could boost another project's things by naming their own.
  if ((await projectOf(type, subjectId)) !== projectId)
    return { error: "That no longer exists." };

  const mine = and(
    eq(reactions.subjectType, type),
    eq(reactions.subjectId, subjectId),
    eq(reactions.userId, user.id),
    eq(reactions.emoji, emoji),
  );
  const removed = await db
    .delete(reactions)
    .where(mine)
    .returning({ id: reactions.id });
  if (removed.length === 0)
    await db
      .insert(reactions)
      .values({
        projectId,
        subjectType: type,
        subjectId,
        userId: user.id,
        emoji,
      })
      .onConflictDoNothing(); // two quick clicks: the second finds it there
  revalidatePath(`/projects/${projectId}`, "layout");
  return {};
}
