import { EMOJI_GROUPS } from "@/lib/emoji";

// What can be boosted (Basecamp's rocket). The key is stored with each boost; src/server/reactions/subject.ts says how to find
// each one's project.
export const REACTION_TYPES = [
  "message",
  "message_comment",
  "chat",
  "file",
  "file_comment",
  "doc",
  "doc_comment",
  "link",
  "todo",
  "todo_comment",
  "card",
  "card_comment",
  "event",
  "event_comment",
  "checkin_answer",
  "checkin_answer_reply",
  "objective_comment",
] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];
export const isReactionType = (v: unknown): v is ReactionType =>
  REACTION_TYPES.includes(v as ReactionType);

// The quick row: approval, applause, love, laughter, surprise, celebration, thanks, and Basecamp's rocket.
export const QUICK_EMOJIS = [
  "👍",
  "👏",
  "❤️",
  "😂",
  "😮",
  "🎉",
  "🙏",
  "🚀",
] as const;

// Only emojis from our own picker can be stored, so nothing odd ends up in the table.
const ALLOWED = new Set<string>([
  ...QUICK_EMOJIS,
  ...EMOJI_GROUPS.flatMap((g) => g.emojis),
]);
export const isReactionEmoji = (v: unknown): v is string =>
  typeof v === "string" && ALLOWED.has(v);

export type Boost = { emoji: string; userId: string; name: string };
