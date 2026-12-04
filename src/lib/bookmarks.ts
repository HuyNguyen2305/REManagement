// What a person can bookmark: a whole tool, or one doc, file, Google link, message, event, to-do or card.
const BOOKMARK_KINDS = [
  "tool",
  "doc",
  "file",
  "link",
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
    case "file":
      return `${base}/files/${p.toolId}/f/${p.itemId}`;
    case "link":
      return `${base}/files/${p.toolId}/l/${p.itemId}`;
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
