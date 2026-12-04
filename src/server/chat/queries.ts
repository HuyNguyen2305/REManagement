import "server-only";
import { desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { chatAttachments, chatMessages, users } from "@/db/schema";
import type { ChatAttachment, ChatLine } from "@/lib/chat";
import { previewKind } from "@/lib/preview";
import { signPreviews } from "@/lib/storage";

export const CHAT_PAGE = 50;

// The newest `limit` messages of a room, oldest first, and whether older ones exist. Call only after requireMember.
// Each message carries its files; pictures get short-lived links (one request for all of them) unless withLinks is false
// (the home card shows no pictures).
export async function listChat(
  toolId: string,
  limit = CHAT_PAGE,
  withLinks = true,
): Promise<{ lines: ChatLine[]; hasMore: boolean }> {
  const rows = await db
    .select({
      id: chatMessages.id,
      authorId: chatMessages.authorId,
      authorName: users.name,
      body: chatMessages.body,
      createdAt: chatMessages.createdAt,
      editedAt: chatMessages.editedAt,
      replyName: chatMessages.replyName,
      replyText: chatMessages.replyText,
    })
    .from(chatMessages)
    .innerJoin(users, eq(users.id, chatMessages.authorId))
    .where(eq(chatMessages.toolId, toolId))
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(limit + 1);
  const shown = rows.slice(0, limit).reverse();

  const files =
    shown.length === 0
      ? []
      : await db
          .select()
          .from(chatAttachments)
          .where(
            inArray(
              chatAttachments.messageId,
              shown.map((m) => m.id),
            ),
          )
          .orderBy(chatAttachments.createdAt, chatAttachments.id);
  const pictures = files.filter((f) => previewKind(f.mimeType) === "image");
  const links = withLinks
    ? await signPreviews([
        ...new Set(
          pictures.flatMap((f) => [f.storageKey, f.thumbKey ?? f.storageKey]),
        ),
      ]).catch(() => new Map<string, string>()) // no link: the file shows as a plain chip
    : new Map<string, string>();
  const byMessage = new Map<string, ChatAttachment[]>();
  for (const f of files) {
    const image = previewKind(f.mimeType) === "image";
    byMessage.set(f.messageId, [
      ...(byMessage.get(f.messageId) ?? []),
      {
        id: f.id,
        name: f.name,
        size: f.size,
        mimeType: f.mimeType,
        url: image ? links.get(f.thumbKey ?? f.storageKey) : undefined,
        fullUrl: image ? links.get(f.storageKey) : undefined,
      },
    ]);
  }
  return {
    lines: shown.map((m) => ({ ...m, attachments: byMessage.get(m.id) ?? [] })),
    hasMore: rows.length > limit,
  };
}
