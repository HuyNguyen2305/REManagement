"use server";

import { and, eq, isNotNull, isNull } from "drizzle-orm";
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
  todos,
} from "@/db/schema";
import { isBookmarkKind, type BookmarkKind } from "@/lib/bookmarks";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";

// Does this item exist in this project? (So nobody can bookmark an id that is not a page of theirs.)
async function exists(projectId: string, kind: BookmarkKind, itemId: string) {
  const [row] = await (kind === "tool"
    ? db
        .select({ id: projectTools.id })
        .from(projectTools)
        .where(
          and(
            eq(projectTools.id, itemId),
            eq(projectTools.projectId, projectId),
            isNull(projectTools.removedAt),
          ),
        )
    : kind === "doc"
      ? db
          .select({ id: documents.id })
          .from(documents)
          .where(
            and(
              eq(documents.id, itemId),
              eq(documents.projectId, projectId),
              isNotNull(documents.postedAt),
              isNull(documents.deletedAt),
            ),
          )
      : kind === "file"
        ? db
            .select({ id: files.id })
            .from(files)
            .where(
              and(
                eq(files.id, itemId),
                eq(files.projectId, projectId),
                isNull(files.deletedAt),
              ),
            )
        : kind === "link"
          ? db
              .select({ id: driveLinks.id })
              .from(driveLinks)
              .where(
                and(
                  eq(driveLinks.id, itemId),
                  eq(driveLinks.projectId, projectId),
                  isNull(driveLinks.deletedAt),
                ),
              )
          : kind === "message"
            ? db
                .select({ id: messages.id })
                .from(messages)
                .where(
                  and(
                    eq(messages.id, itemId),
                    eq(messages.projectId, projectId),
                  ),
                )
            : kind === "event"
              ? db
                  .select({ id: events.id })
                  .from(events)
                  .where(
                    and(eq(events.id, itemId), eq(events.projectId, projectId)),
                  )
              : kind === "todo"
                ? db
                    .select({ id: todos.id })
                    .from(todos)
                    .where(
                      and(eq(todos.id, itemId), eq(todos.projectId, projectId)),
                    )
                : db
                    .select({ id: cards.id })
                    .from(cards)
                    .where(
                      and(eq(cards.id, itemId), eq(cards.projectId, projectId)),
                    ));
  return !!row;
}

// The Bookmark button: save (on) or remove (off) a page for me. The person comes from the session. Bookmarks are
// private, so no Activity row.
export async function setBookmark(
  projectId: string,
  kind: string,
  itemId: string,
  on: boolean,
): Promise<{ error?: string }> {
  const { user } = await requireMember(projectId);
  if (!isBookmarkKind(kind) || !isUuid(itemId))
    return { error: "That page can't be bookmarked." };
  if (!on) {
    await db
      .delete(bookmarks)
      .where(
        and(
          eq(bookmarks.userId, user.id),
          eq(bookmarks.kind, kind),
          eq(bookmarks.itemId, itemId),
        ),
      );
    return {};
  }
  if (!(await exists(projectId, kind, itemId)))
    return { error: "That page no longer exists." };
  await db
    .insert(bookmarks)
    .values({ userId: user.id, projectId, kind, itemId })
    .onConflictDoNothing(); // a double click saves once
  return {};
}
