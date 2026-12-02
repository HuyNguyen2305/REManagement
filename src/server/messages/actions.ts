"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { messageCategories, messageComments, messages } from "@/db/schema";
import { parseComment } from "@/lib/comment";
import type { CommentState } from "@/server/files/comments";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";
import { parseCategoryInput, parseMessageInput } from "./validate";

export type MessageState = { error?: string; ok?: boolean; id?: string };

const GONE = "That message no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// A member, with the Message board tool on (a tool that is off is "not found", like its page).
async function gate(projectId: string) {
  const { user, project } = await requireMember(projectId);
  return project.tools.includes("messages") ? user : null;
}

// The category picked in the form, or null for none. A category from another project is refused.
async function pickCategory(projectId: string, formData: FormData) {
  const id = String(formData.get("category") ?? "");
  if (!id) return { categoryId: null };
  if (!isUuid(id)) return { error: "That category no longer exists." };
  const [row] = await db
    .select({ id: messageCategories.id })
    .from(messageCategories)
    .where(
      and(
        eq(messageCategories.id, id),
        eq(messageCategories.projectId, projectId),
      ),
    );
  return row
    ? { categoryId: id }
    : { error: "That category no longer exists." };
}

export async function createMessage(
  projectId: string,
  _prev: MessageState,
  formData: FormData,
): Promise<MessageState> {
  const user = await gate(projectId);
  if (!user) return { error: GONE };
  const parsed = parseMessageInput(formData);
  if ("error" in parsed) return parsed;
  const category = await pickCategory(projectId, formData);
  if ("error" in category) return { error: category.error };

  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(messages)
      .values({
        projectId,
        authorId: user.id,
        categoryId: category.categoryId,
        ...parsed,
      })
      .returning({ id: messages.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "added",
      subjectType: "message",
      subjectId: row.id,
      summary: `posted the message ${parsed.title}`,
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
  const user = await gate(projectId);
  if (!user || !isUuid(messageId)) return { error: GONE };
  const parsed = parseMessageInput(formData);
  if ("error" in parsed) return parsed;
  const category = await pickCategory(projectId, formData);
  if ("error" in category) return { error: category.error };

  const [row] = await db
    .update(messages)
    .set({ ...parsed, categoryId: category.categoryId, updatedAt: new Date() })
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.projectId, projectId),
        user.role === "admin" ? undefined : eq(messages.authorId, user.id),
      ),
    )
    .returning({ id: messages.id });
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
  const user = await gate(projectId);
  if (!user || !isUuid(messageId)) return { error: GONE };
  const parsed = parseComment(formData.get("body"));
  if ("error" in parsed) return parsed;
  const ok = await db.transaction(async (tx) => {
    const [post] = await tx
      .select({ title: messages.title })
      .from(messages)
      .where(
        and(eq(messages.id, messageId), eq(messages.projectId, projectId)),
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
  const user = await gate(projectId);
  if (!user || !isUuid(messageId)) return;
  await db
    .update(messages)
    .set({ pinnedAt: pinned ? new Date() : null })
    .where(and(eq(messages.id, messageId), eq(messages.projectId, projectId)));
  refresh(projectId);
}

export type CategoryState = { error?: string; ok?: boolean };

export async function createCategory(
  projectId: string,
  _prev: CategoryState,
  formData: FormData,
): Promise<CategoryState> {
  const user = await gate(projectId);
  if (!user) return { error: GONE };
  const parsed = parseCategoryInput(formData);
  if ("error" in parsed) return parsed;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(messageCategories)
      .values({ projectId, ...parsed })
      .returning({ id: messageCategories.id });
    await logActivity(tx, {
      projectId,
      actorId: user.id,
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
  if (!(await gate(projectId)) || !isUuid(categoryId)) return { error: GONE };
  const parsed = parseCategoryInput(formData);
  if ("error" in parsed) return parsed;
  await db
    .update(messageCategories)
    .set(parsed)
    .where(
      and(
        eq(messageCategories.id, categoryId),
        eq(messageCategories.projectId, projectId),
      ),
    );
  refresh(projectId);
  return { ok: true };
}

// Posts keep existing; they just lose the category (set null).
export async function deleteCategory(projectId: string, categoryId: string) {
  if (!(await gate(projectId)) || !isUuid(categoryId)) return;
  await db
    .delete(messageCategories)
    .where(
      and(
        eq(messageCategories.id, categoryId),
        eq(messageCategories.projectId, projectId),
      ),
    );
  refresh(projectId);
}
