"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { messageComments, messages } from "@/db/schema";
import { parseComment } from "@/lib/comment";
import type { CommentState } from "@/server/files/comments";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { logActivity } from "@/server/activity";
import { parseMessageInput } from "./validate";

export type MessageState = { error?: string; ok?: boolean; id?: string };

const GONE = "That message no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// A member, with the Message board tool on (a tool that is off is "not found", like its page).
async function gate(projectId: string) {
  const { user, project } = await requireMember(projectId);
  return project.tools.includes("messages") ? user : null;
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

  const id = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(messages)
      .values({ projectId, authorId: user.id, ...parsed })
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

  const [row] = await db
    .update(messages)
    .set({ ...parsed, updatedAt: new Date() })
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
