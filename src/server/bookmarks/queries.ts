import "server-only";
import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  bookmarks,
  cards,
  documents,
  driveLinks,
  events,
  files,
  messages,
  projectTools,
  projects,
  todoLists,
  todos,
} from "@/db/schema";
import { bookmarkHref, type BookmarkKind } from "@/lib/bookmarks";
import { memberOf } from "@/server/projects/queries";

type Found = { title: string; toolId: string; toolKind: string };

// Is this item bookmarked by this person? (The Bookmark button's starting state.)
export async function isBookmarked(
  userId: string,
  kind: BookmarkKind,
  itemId: string,
) {
  const [row] = await db
    .select({ id: bookmarks.id })
    .from(bookmarks)
    .where(
      and(
        eq(bookmarks.userId, userId),
        eq(bookmarks.kind, kind),
        eq(bookmarks.itemId, itemId),
      ),
    );
  return !!row;
}

// The live title and tool of each item, for the kinds in `ids`. An item that is gone, trashed, a draft, or in a tool
// that is switched off is simply missing from the map, so its bookmark is not listed.
async function lookUp(kind: BookmarkKind, ids: string[]) {
  const found = new Map<string, Found>();
  if (!ids.length) return found;
  const live = isNull(projectTools.removedAt);
  const put = (
    rows: { id: string; title: string; toolId: string; toolKind: string }[],
  ) => rows.forEach((r) => found.set(r.id, r));
  const tool = { toolId: projectTools.id, toolKind: projectTools.kind };
  if (kind === "tool")
    put(
      await db
        .select({ id: projectTools.id, title: projectTools.name, ...tool })
        .from(projectTools)
        .where(and(inArray(projectTools.id, ids), live)),
    );
  if (kind === "doc")
    put(
      await db
        .select({ id: documents.id, title: documents.title, ...tool })
        .from(documents)
        .innerJoin(projectTools, eq(projectTools.id, documents.toolId))
        .where(
          and(
            inArray(documents.id, ids),
            isNotNull(documents.postedAt),
            isNull(documents.deletedAt),
            live,
          ),
        ),
    );
  if (kind === "file")
    put(
      await db
        .select({ id: files.id, title: files.name, ...tool })
        .from(files)
        .innerJoin(projectTools, eq(projectTools.id, files.toolId))
        .where(and(inArray(files.id, ids), isNull(files.deletedAt), live)),
    );
  if (kind === "link")
    put(
      await db
        .select({ id: driveLinks.id, title: driveLinks.title, ...tool })
        .from(driveLinks)
        .innerJoin(projectTools, eq(projectTools.id, driveLinks.toolId))
        .where(
          and(inArray(driveLinks.id, ids), isNull(driveLinks.deletedAt), live),
        ),
    );
  if (kind === "message")
    put(
      await db
        .select({ id: messages.id, title: messages.title, ...tool })
        .from(messages)
        .innerJoin(projectTools, eq(projectTools.id, messages.toolId))
        .where(and(inArray(messages.id, ids), live)),
    );
  if (kind === "event")
    put(
      await db
        .select({ id: events.id, title: events.title, ...tool })
        .from(events)
        .innerJoin(projectTools, eq(projectTools.id, events.toolId))
        .where(and(inArray(events.id, ids), live)),
    );
  if (kind === "todo")
    put(
      await db
        .select({ id: todos.id, title: todos.title, ...tool })
        .from(todos)
        .innerJoin(todoLists, eq(todoLists.id, todos.listId))
        .innerJoin(projectTools, eq(projectTools.id, todoLists.toolId))
        .where(and(inArray(todos.id, ids), live)),
    );
  if (kind === "card")
    put(
      await db
        .select({ id: cards.id, title: cards.title, ...tool })
        .from(cards)
        .innerJoin(projectTools, eq(projectTools.id, cards.toolId))
        .where(and(inArray(cards.id, ids), live)),
    );
  return found;
}

// My Bookmarks: what I saved, newest first, in the open projects I belong to (an Admin: any open project). Titles are
// read live, so a rename shows; an item that is gone, trashed or in a switched-off tool is left out (its bookmark row
// stays, so it comes back if the item does). At most 300 saved items are read.
export async function listMyBookmarks(viewer: {
  id: string;
  role: "admin" | "member";
}) {
  const rows = await db
    .select({
      kind: bookmarks.kind,
      itemId: bookmarks.itemId,
      savedAt: bookmarks.createdAt,
      projectId: projects.id,
      projectName: projects.name,
    })
    .from(bookmarks)
    .innerJoin(projects, eq(projects.id, bookmarks.projectId))
    .where(
      and(
        eq(bookmarks.userId, viewer.id),
        isNull(projects.archivedAt),
        viewer.role === "admin" ? undefined : memberOf(viewer),
      ),
    )
    .orderBy(desc(bookmarks.createdAt))
    .limit(300);
  const kinds = [...new Set(rows.map((r) => r.kind))] as BookmarkKind[];
  const lookups = new Map(
    await Promise.all(
      kinds.map(
        async (k) =>
          [
            k,
            await lookUp(
              k,
              rows.filter((r) => r.kind === k).map((r) => r.itemId),
            ),
          ] as const,
      ),
    ),
  );
  return rows.flatMap((r) => {
    const kind = r.kind as BookmarkKind;
    const item = lookups.get(kind)?.get(r.itemId);
    if (!item) return [];
    return [
      {
        id: `${kind}:${r.itemId}`,
        kind,
        title: item.title || "Untitled",
        projectName: r.projectName,
        savedAt: r.savedAt,
        href: bookmarkHref(kind, {
          projectId: r.projectId,
          toolId: item.toolId,
          toolKind: item.toolKind,
          itemId: r.itemId,
        }),
      },
    ];
  });
}
