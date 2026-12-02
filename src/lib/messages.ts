// The categories every project starts with (also in migration 0016 for projects that already existed).
export const DEFAULT_CATEGORIES = [
  { emoji: "📢", name: "Announcement" },
  { emoji: "✨", name: "FYI" },
  { emoji: "💗", name: "Heartbeat" },
  { emoji: "💡", name: "Pitch" },
  { emoji: "👋", name: "Question" },
] as const;

export type MessageSort = "newest" | "comment" | "alpha";
export const parseSort = (v: unknown): MessageSort =>
  v === "comment" || v === "alpha" ? v : "newest";

type Sortable = { title: string; createdAt: Date; lastCommentAt: Date | null };

// Newest post, latest comment (a post with no comments counts from its own date), or A-Z in Vietnamese order.
export function sortMessages<T extends Sortable>(
  posts: T[],
  sort: MessageSort,
) {
  const when = (p: T) => (p.lastCommentAt ?? p.createdAt).getTime();
  return [...posts].sort((a, b) =>
    sort === "alpha"
      ? a.title.localeCompare(b.title, "vi", { sensitivity: "base" })
      : sort === "comment"
        ? when(b) - when(a)
        : b.createdAt.getTime() - a.createdAt.getTime(),
  );
}
