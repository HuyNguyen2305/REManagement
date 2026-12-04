"use client";

import {
  Bookmark,
  CalendarDays,
  Columns3,
  File,
  FileText,
  Link2,
  LayoutGrid,
  ListTodo,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState } from "@/components/empty-state";
import { FilterBox } from "@/components/files/filter-box";
import type { BookmarkKind } from "@/lib/bookmarks";
import { dayOf, formatShortDate, formatTime, todayDay } from "@/lib/format";
import type { listMyBookmarks } from "@/server/bookmarks/queries";

type Item = Awaited<ReturnType<typeof listMyBookmarks>>[number];

const ICON: Record<BookmarkKind, LucideIcon> = {
  tool: LayoutGrid,
  doc: FileText,
  file: File,
  link: Link2,
  message: MessageSquare,
  event: CalendarDays,
  todo: ListTodo,
  card: Columns3,
};
const ITEMS = "my-bookmark-items"; // id the Filter box looks inside

// My Bookmarks: the pages I saved, newest first (or by name), with a Filter box. A row opens the page.
export function MyBookmarksContent({ items }: { items: Item[] }) {
  const [sort, setSort] = useState<"saved" | "name">("saved");
  const rows =
    sort === "saved"
      ? items // already newest first
      : [...items].sort((a, b) => a.title.localeCompare(b.title, "vi"));
  const saved = (d: Date) =>
    `Saved ${dayOf(d) === todayDay() ? "today" : formatShortDate(d)} ${formatTime(d)}`;
  return (
    <>
      <h1 className="display-title pt-10 text-2xl sm:text-3xl">My Bookmarks</h1>
      {items.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No bookmarks yet"
            text="Use the Bookmark button at the top of a page to keep it here."
            icon={<Bookmark aria-hidden className="size-6" />}
          />
        </div>
      ) : (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <select
              aria-label="Sort bookmarks"
              value={sort}
              onChange={(e) => setSort(e.target.value as "saved" | "name")}
              className="h-9 rounded-md border bg-card px-2 text-sm outline-none focus-visible:border-ring"
            >
              <option value="saved">Sort by date saved</option>
              <option value="name">Sort by name</option>
            </select>
            <FilterBox target={ITEMS} label="Filter bookmarks" />
          </div>
          <ul id={ITEMS} className="mt-4 [&>li[hidden]]:hidden">
            {rows.map((b) => {
              const Icon = ICON[b.kind];
              return (
                <li key={b.id} data-name={`${b.title} ${b.projectName}`}>
                  <Link
                    href={b.href}
                    className="flex items-center gap-3 rounded-md px-2 py-3 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block break-words">
                        <span className="font-semibold">{b.title}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          — {b.projectName}
                        </span>
                      </span>
                      <span className="block text-sm text-muted-foreground">
                        {saved(b.savedAt)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
