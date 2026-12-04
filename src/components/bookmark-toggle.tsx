"use client";

import { Bookmark } from "lucide-react";
import { useState, useTransition } from "react";
import type { BookmarkKind } from "@/lib/bookmarks";
import { setBookmark } from "@/server/bookmarks/actions";

// The "Bookmark" button at the top right of a page. Saves or removes this page in My Bookmarks (footer).
export function BookmarkToggle({
  projectId,
  kind,
  itemId,
  initial,
}: {
  projectId: string;
  kind: BookmarkKind;
  itemId: string;
  initial: boolean;
}) {
  const [on, setOn] = useState(initial);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={busy}
      title={error || undefined}
      onClick={() => {
        const next = !on;
        setOn(next);
        setError("");
        start(async () => {
          const result = await setBookmark(projectId, kind, itemId, next);
          if (result.error) {
            setOn(!next);
            setError(result.error);
          }
        });
      }}
      className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
    >
      <Bookmark aria-hidden className={`size-4 ${on ? "fill-current" : ""}`} />
      {error ? "Try again" : on ? "Bookmarked" : "Bookmark"}
    </button>
  );
}
