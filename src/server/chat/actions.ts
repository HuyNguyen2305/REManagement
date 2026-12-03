"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { chatMessages } from "@/db/schema";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import { inActiveTool } from "@/server/tool-lookup";
import { parseChatMessage } from "./validate";

export type ChatState = { error?: string; ok?: boolean };

const GONE = "That message no longer exists.";
const refresh = (projectId: string) =>
  revalidatePath(`/projects/${projectId}`, "layout");

// Any member (or Admin) can chat in a room of the project. Bound in the composer: sendChat.bind(null, projectId, toolId).
export async function sendChat(
  projectId: string,
  toolId: string,
  _prev: ChatState,
  formData: FormData,
): Promise<ChatState> {
  const gate = await toolGate(projectId, toolId, "chat");
  if (!gate) return { error: "That chat room no longer exists." };
  const parsed = parseChatMessage(formData.get("body"));
  if ("error" in parsed) return parsed;
  await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(chatMessages)
      .values({ projectId, toolId, authorId: gate.user.id, body: parsed.body })
      .returning({ id: chatMessages.id });
    await logActivity(tx, {
      projectId,
      actorId: gate.user.id,
      verb: "chatted",
      subjectType: "chat_message",
      subjectId: row.id,
      // No message text here: the feed row would outlive a deleted message.
      summary: `wrote in ${gate.tool.name}`,
    });
  });
  refresh(projectId);
  return { ok: true };
}

// The author or an Admin deletes a message for good (the trash for chat comes with step 22).
export async function deleteChat(
  projectId: string,
  messageId: string,
): Promise<ChatState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(messageId)) return { error: GONE };
  const result = await db.transaction(async (tx) => {
    const [msg] = await tx
      .select({ authorId: chatMessages.authorId })
      .from(chatMessages)
      .where(
        and(
          eq(chatMessages.id, messageId),
          eq(chatMessages.projectId, projectId),
          inActiveTool(chatMessages.toolId),
        ),
      );
    if (!msg) return GONE;
    if (user.role !== "admin" && msg.authorId !== user.id)
      return "You can only delete your own messages.";
    await tx.delete(chatMessages).where(eq(chatMessages.id, messageId));
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "chat_message",
      subjectId: messageId,
      summary: "deleted a chat message",
    });
    return null;
  });
  if (result) return { error: result };
  refresh(projectId);
  return { ok: true };
}
