"use server";

import { and, eq, sql, TransactionRollbackError } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { chatAttachments, chatMessages, users } from "@/db/schema";
import { deleteObjects, signDownload } from "@/lib/storage";
import { keysInUse } from "@/server/files/key-use";
import { isUuid } from "@/lib/uuid";
import { requireMember, toolGate } from "@/server/access";
import { logActivity } from "@/server/activity";
import { inActiveTool } from "@/server/tool-lookup";
import { parseAttachments, parseChatMessage, quoteText } from "./validate";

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
  const sent = parseAttachments(formData.get("files"), projectId);
  if ("error" in sent) return sent;
  const parsed = parseChatMessage(formData.get("body"), sent.files.length > 0);
  if ("error" in parsed) return parsed;
  // A key already used by a file or another chat file must never be taken over here: deleting the message would delete that file.
  const keys = sent.files.flatMap((f) =>
    f.thumbKey ? [f.key, f.thumbKey] : [f.key],
  );
  if (await keysInUse(keys))
    return { error: "One of those files is not valid." };
  // A reply quotes a copy of the line it answers, only if that line is in this room (anything else sends as a plain message).
  const replyTo = String(formData.get("replyTo") ?? "");
  const [quoted] = isUuid(replyTo)
    ? await db
        .select({ name: users.name, body: chatMessages.body })
        .from(chatMessages)
        .innerJoin(users, eq(users.id, chatMessages.authorId))
        .where(
          and(
            eq(chatMessages.id, replyTo),
            eq(chatMessages.toolId, toolId),
            eq(chatMessages.projectId, projectId),
          ),
        )
    : [];
  const ok = await db
    .transaction(async (tx) => {
      const [row] = await tx
        .insert(chatMessages)
        .values({
          projectId,
          toolId,
          authorId: gate.user.id,
          body: parsed.body,
          ...(quoted && {
            replyName: quoted.name,
            replyText: quoteText(quoted.body),
          }),
        })
        .returning({ id: chatMessages.id });
      if (sent.files.length > 0) {
        const added = await tx
          .insert(chatAttachments)
          .values(
            sent.files.map((f, i) => ({
              createdAt: new Date(Date.now() + i), // keeps the order they were picked in
              messageId: row.id,
              storageKey: f.key,
              thumbKey: f.thumbKey,
              name: f.name,
              size: f.size,
              mimeType: f.mimeType,
            })),
          )
          .onConflictDoNothing()
          .returning({ id: chatAttachments.id });
        if (added.length !== sent.files.length) {
          tx.rollback(); // a key already used by another message
        }
      }
      await logActivity(tx, {
        projectId,
        actorId: gate.user.id,
        verb: "chatted",
        subjectType: "chat_message",
        subjectId: row.id,
        // No message text here: the feed row would outlive a deleted message.
        summary: "sent a chat message",
      });
      return true;
    })
    .catch((e) => {
      if (e instanceof TransactionRollbackError) return false;
      throw e;
    });
  if (!ok) return { error: "One of those files is not valid." };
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
    const stored = await tx
      .select({
        key: chatAttachments.storageKey,
        thumb: chatAttachments.thumbKey,
      })
      .from(chatAttachments)
      .where(eq(chatAttachments.messageId, messageId));
    await tx.delete(chatMessages).where(eq(chatMessages.id, messageId));
    await logActivity(tx, {
      projectId,
      actorId: user.id,
      verb: "deleted",
      subjectType: "chat_message",
      subjectId: messageId,
      summary: "deleted a chat message",
    });
    return stored.flatMap((r) => (r.thumb ? [r.key, r.thumb] : [r.key]));
  });
  if (typeof result === "string") return { error: result };
  // After the commit: a Storage failure leaves stray files, never a half-deleted message.
  await deleteObjects(result);
  refresh(projectId);
  return { ok: true };
}

// Only the author edits what they said (not even an Admin). The text follows the sending rules; files stay as they were.
export async function editChat(
  projectId: string,
  messageId: string,
  _prev: ChatState,
  formData: FormData,
): Promise<ChatState> {
  const { user } = await requireMember(projectId);
  if (!isUuid(messageId)) return { error: GONE };
  const [msg] = await db
    .select({
      authorId: chatMessages.authorId,
      body: chatMessages.body,
      files: sql<number>`(select count(*) from chat_attachments a where a.message_id = ${chatMessages.id})::int`,
    })
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.id, messageId),
        eq(chatMessages.projectId, projectId),
        inActiveTool(chatMessages.toolId),
      ),
    );
  if (!msg) return { error: GONE };
  if (msg.authorId !== user.id)
    return { error: "You can only edit your own messages." };
  const parsed = parseChatMessage(formData.get("body"), msg.files > 0);
  if ("error" in parsed) return parsed;
  if (parsed.body === msg.body) return { ok: true }; // nothing changed: not "edited"
  await db
    .update(chatMessages)
    .set({ body: parsed.body, editedAt: new Date() })
    .where(eq(chatMessages.id, messageId));
  refresh(projectId);
  return { ok: true };
}

// Download one chat file (a signed link, five minutes). Any member of the project.
export async function downloadChatFile(
  projectId: string,
  attachmentId: string,
) {
  await requireMember(projectId);
  if (!isUuid(attachmentId)) throw new Error("Not found");
  const [row] = await db
    .select({ key: chatAttachments.storageKey, name: chatAttachments.name })
    .from(chatAttachments)
    .innerJoin(chatMessages, eq(chatMessages.id, chatAttachments.messageId))
    .where(
      and(
        eq(chatAttachments.id, attachmentId),
        eq(chatMessages.projectId, projectId),
        inActiveTool(chatMessages.toolId),
      ),
    );
  if (!row) throw new Error("Not found");
  redirect(await signDownload(row.key, row.name));
}
