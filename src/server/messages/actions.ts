"use server";

import { and, eq, lte, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  activity,
  messageCategories,
  messageComments,
  messages,
} from "@/db/schema";
import { parseComment } from "@/lib/comment";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { inActiveTool } from "@/server/tool-lookup";
import { logActivity } from "@/server/activity";
import type { CommentState } from "@/server/files/comments";
import { parseCategoryInput, parseMessageInput } from "./validate";

export type MessageState = { error?: string; ok?: boolean; id?: string };

const GONE = "That message no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// The category picked in the form, or null for none. A category from another Message board is refused.
async function pickCategory(toolId: string, formData: FormData) {
  const id = String(formData.get("category") ?? "");
  if (!id) return { categoryId: null };
  if (!isUuid(id)) return { error: "That category no longer exists." };
  const [row] = await db
    .select({ id: messageCategories.id })
    .from(messageCategories)
    .where(
      and(eq(messageCategories.id, id), eq(messageCategories.toolId, toolId)),
    );
  return row
    ? { categoryId: id }
    : { error: "That category no longer exists." };
}

export async function createMessage(
  projectId: string,
  toolId: string,
  _prev: MessageState,
  formData: FormData,
): Promise<MessageState> {
  const gate = await toolGate(projectId, toolId, "messages");
  if (!gate) return { error: GONE };
  const parsed = parseMessageInput(formData);
  if ("error" in parsed) return parsed;
  const category = await pickCategory(toolId, formData);
  if ("error" in category) return { error: category.error };

  const { postAt, ...text } = parsed;
  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(messages)
      .values({
        projectId,
        toolId,
        authorId: gate.user.id,
        categoryId: category.categoryId,
        ...text,
        ...(postAt && { createdAt: postAt, updatedAt: postAt }), // a scheduled post is dated for its time
      })
      .returning({ id: messages.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "message",
      subjectId: row.id,
      summary: `posted a message: ${parsed.title}`,
      ...(postAt && { createdAt: postAt }),
    });
    return row.id;
  });
  refresh(projectId);
  return { ok: true, id };
}

// Authors edit their own posts; Admins edit any.
export async function updateMessage(
  projectId: string,
  messageId: string,
  _prev: MessageState,
  formData: FormData,
): Promise<MessageState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(messageId)) return { error: GONE };
  const parsed = parseMessageInput(formData);
  if ("error" in parsed) return parsed;
  const [post] = await db
    .select({
      toolId: messages.toolId,
      authorId: messages.authorId,
      scheduled: sql<boolean>`${messages.createdAt} > now()`,
    })
    .from(messages)
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.projectId, projectId),
        inActiveTool(messages.toolId),
      ),
    );
  if (!post?.toolId || (post.scheduled && post.authorId !== user.id))
    return { error: GONE }; // a scheduled post does not exist for anyone but its author
  const category = await pickCategory(post.toolId, formData);
  if ("error" in category) return { error: category.error };

  // While a post is still scheduled the form can move its time (empty = post now); once posted the time is fixed.
  const { postAt, ...text } = parsed;
  const when = post.scheduled ? (postAt ?? sql`now()`) : null; // the database's clock decides what is posted
  const row = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(messages)
      .set({
        ...text,
        categoryId: category.categoryId,
        updatedAt: when ?? new Date(), // a post that is still scheduled is not "edited"
        ...(when && { createdAt: when }),
      })
      .where(
        and(
          eq(messages.id, messageId),
          user.role === "admin" ? undefined : eq(messages.authorId, user.id),
        ),
      )
      .returning({ id: messages.id });
    if (updated && when)
      await tx
        .update(activity)
        .set({ createdAt: when })
        .where(
          and(
            eq(activity.subjectId, messageId),
            eq(activity.subjectType, "message"),
            sql`${activity.createdAt} > now()`, // every row still waiting moves with the post
          ),
        );
    return updated;
  });
  if (!row) return { error: "You can only edit your own messages." };
  refresh(projectId);
  return { ok: true, id: row.id };
}

export async function addMessageComment(
  projectId: string,
  messageId: string,
  prev: CommentState,
  formData: FormData,
): Promise<CommentState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(messageId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [post] = await tx
      .select({
        title: messages.title,
        createdAt: messages.createdAt,
        scheduled: sql<boolean>`${messages.createdAt} > now()`,
      })
      .from(messages)
      .where(
        and(
          eq(messages.id, messageId),
          eq(messages.projectId, projectId),
          inActiveTool(messages.toolId),
          or(
            lte(messages.createdAt, sql`now()`),
            eq(messages.authorId, user.id),
          ),
        ),
      );
    if (!post) return false;
    await tx
      .insert(messageComments)
      .values({ messageId, authorId: user.id, body: parsed.body });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "commented",
      subjectType: "message",
      subjectId: messageId,
      summary: `commented on ${post.title}`,
      ...(post.scheduled && { createdAt: post.createdAt }), // the feed shows it when the post itself comes out
    });
    return true;
  });
  if (!ok) return { error: GONE };
  refresh(projectId);
  return { posted: (prev.posted ?? 0) + 1 }; // a new value each time, so the form can clear itself
}

// Any member can pin or unpin, like Basecamp.
export async function setPinned(
  projectId: string,
  messageId: string,
  pinned: boolean,
) {
  await requireMember(projectId);
  if (!isUuid(messageId)) return;
  await db
    .update(messages)
    .set({ pinnedAt: pinned ? new Date() : null })
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.projectId, projectId),
        inActiveTool(messages.toolId),
      ),
    );
  refresh(projectId);
}

// The author or an Admin deletes a message for good (its comments go with it); the trash for messages comes in step 22.
export async function deleteMessage(
  projectId: string,
  messageId: string,
): Promise<MessageState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(messageId)) return { error: GONE };
  const result = await db.transaction(async (tx) => {
    const [post] = await tx
      .select({
        title: messages.title,
        authorId: messages.authorId,
        scheduled: sql<boolean>`${messages.createdAt} > now()`,
      })
      .from(messages)
      .where(
        and(
          eq(messages.id, messageId),
          eq(messages.projectId, projectId),
          inActiveTool(messages.toolId),
        ),
      );
    if (!post) return GONE; // already deleted, or its board is off
    if (user.role !== "admin" && post.authorId !== user.id)
      return "You can only delete your own messages.";
    await tx.delete(messages).where(eq(messages.id, messageId));
    if (post.scheduled) {
      // It never came out: take its waiting Activity rows with it and say nothing about it.
      await tx
        .delete(activity)
        .where(
          and(
            eq(activity.subjectType, "message"),
            eq(activity.subjectId, messageId),
          ),
        );
      return null;
    }
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "message",
      subjectId: messageId,
      summary: `deleted the message ${post.title}`,
    });
    return null;
  });
  if (result) return { error: result };
  refresh(projectId);
  return { ok: true };
}

export type CategoryState = { error?: string; ok?: boolean };

export async function createCategory(
  projectId: string,
  toolId: string,
  _prev: CategoryState,
  formData: FormData,
): Promise<CategoryState> {
  const gate = await toolGate(projectId, toolId, "messages");
  if (!gate) return { error: GONE };
  const parsed = parseCategoryInput(formData);
  if ("error" in parsed) return parsed;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(messageCategories)
      .values({ projectId, toolId, ...parsed })
      .returning({ id: messageCategories.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "added",
      subjectType: "message_category",
      subjectId: row.id,
      summary: `added the message category ${parsed.name}`,
    });
  });
  refresh(projectId);
  return { ok: true };
}

export async function updateCategory(
  projectId: string,
  categoryId: string,
  _prev: CategoryState,
  formData: FormData,
): Promise<CategoryState> {
  await requireMember(projectId);
  if (!isUuid(categoryId)) return { error: GONE };
  const parsed = parseCategoryInput(formData);
  if ("error" in parsed) return parsed;
  await db
    .update(messageCategories)
    .set(parsed)
    .where(
      and(
        eq(messageCategories.id, categoryId),
        eq(messageCategories.projectId, projectId),
        inActiveTool(messageCategories.toolId),
      ),
    );
  refresh(projectId);
  return { ok: true };
}

// Posts keep existing; they just lose the category (set null).
export async function deleteCategory(projectId: string, categoryId: string) {
  await requireMember(projectId);
  if (!isUuid(categoryId)) return;
  await db
    .delete(messageCategories)
    .where(
      and(
        eq(messageCategories.id, categoryId),
        eq(messageCategories.projectId, projectId),
        inActiveTool(messageCategories.toolId),
      ),
    );
  refresh(projectId);
}
