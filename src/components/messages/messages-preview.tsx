import { Pin } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

type Post = {
  id: string;
  title: string;
  authorName: string;
  excerpt: string;
  createdAt: Date;
  pinned: boolean;
};

// The Message board card on the project page, like Basecamp's: the pinned post big (who and when, title, three lines),
// a divider, then compact rows (title and a line of text). With no pinned post, only compact rows.
export function MessagesPreview({ posts }: { posts: Post[] }) {
  if (posts.length === 0)
    return (
      <CardEmpty
        kind="messages"
        title="No messages yet"
        hint="Post the first one"
      />
    );
  const big = posts[0].pinned ? posts[0] : null;
  const rows = big ? posts.slice(1, 3) : posts.slice(0, 4); // the big post takes the room of two rows
  return (
    <div className={cn(PREVIEW_CARD, "flex flex-col gap-3 p-4")}>
      {big && (
        <>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Avatar name={big.authorName} className="size-8 shrink-0" />
              <p className="min-w-0 truncate text-sm text-muted-foreground">
                {big.authorName} · {formatShortDate(big.createdAt)}
              </p>
              <Pin
                role="img"
                aria-label="Pinned"
                className="ml-auto size-3.5 shrink-0 text-muted-foreground"
              />
            </div>
            <p className="mt-2 truncate font-semibold" title={big.title}>
              {big.title}
            </p>
            <p className="line-clamp-3 text-sm text-muted-foreground">
              {big.excerpt}
            </p>
          </div>
          <hr />
        </>
      )}
      <ul className="flex flex-col gap-3">
        {rows.map((p) => (
          <li key={p.id} className="flex min-w-0 gap-2.5">
            <Avatar name={p.authorName} className="size-8 shrink-0" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold" title={p.title}>
                {p.title}
              </p>
              <p className="truncate text-sm text-muted-foreground">
                {p.excerpt}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
