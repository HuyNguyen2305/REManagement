import { dayOf } from "@/lib/format";

// The browser event that carries "Reply" from a line's menu to the composer (they live in separate parts of the page).
export const REPLY_EVENT = "chat-reply";
export type ReplyTarget = { id: string; name: string; text: string };

// A file on a message. url: the picture (small copy if there is one) when it is an image; fullUrl: the full-size image.
export type ChatAttachment = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  url?: string;
  fullUrl?: string;
};

export type ChatLine = {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: Date;
  editedAt: Date | null;
  replyName: string | null;
  replyText: string | null;
  attachments: ChatAttachment[];
};

export type ChatBlock =
  | { type: "day"; key: string; at: Date }
  | {
      type: "group";
      key: string;
      authorId: string;
      authorName: string;
      at: Date;
      lines: ChatLine[];
    };

const SAME_GROUP_MS = 10 * 60 * 1000;

// Like Basecamp: messages from one person in a row share one header (avatar, name, time) and their own bubbles; a new day
// starts with a separator and a new header. Lines must be oldest first.
export function groupChat(lines: ChatLine[]): ChatBlock[] {
  const blocks: ChatBlock[] = [];
  let day = "";
  for (const line of lines) {
    const d = dayOf(line.createdAt);
    if (d !== day) {
      day = d;
      blocks.push({ type: "day", key: `day-${d}`, at: line.createdAt });
    }
    const last = blocks.at(-1);
    if (
      last?.type === "group" &&
      last.authorId === line.authorId &&
      line.createdAt.getTime() - last.lines.at(-1)!.createdAt.getTime() <=
        SAME_GROUP_MS
    )
      last.lines.push(line);
    else
      blocks.push({
        type: "group",
        key: line.id,
        authorId: line.authorId,
        authorName: line.authorName,
        at: line.createdAt,
        lines: [line],
      });
  }
  return blocks;
}
