// What a person can bookmark: a whole tool, or one doc, message, event, to-do or card.
const BOOKMARK_KINDS = [
  "tool",
  "doc",
  "message",
  "event",
  "todo",
  "card",
] as const;
export type BookmarkKind = (typeof BOOKMARK_KINDS)[number];

export const isBookmarkKind = (v: unknown): v is BookmarkKind =>
  BOOKMARK_KINDS.some((k) => k === v);

// Where a bookmark opens. toolKind is the tool's own kind (files, todos, ...), used for a bookmarked tool.
export function bookmarkHref(
  kind: BookmarkKind,
  p: { projectId: string; toolId: string; toolKind: string; itemId: string },
) {
  const base = `/projects/${p.projectId}`;
  switch (kind) {
    case "tool":
      return `${base}/${p.toolKind}/${p.toolId}`;
    case "doc":
      return `${base}/files/${p.toolId}/d/${p.itemId}`;
    case "message":
      return `${base}/messages/${p.toolId}/${p.itemId}`;
    case "event":
      return `${base}/schedule/${p.toolId}/${p.itemId}`;
    case "todo":
      return `${base}/todos/${p.toolId}/${p.itemId}`;
    case "card":
      return `${base}/cards/${p.toolId}/c/${p.itemId}`;
  }
}
