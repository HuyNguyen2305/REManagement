import { CardEmpty, PREVIEW_CARD } from "@/components/card-empty";
import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/utils";

// The Message board card on the project page: the latest posts, title and a line of text.
export function MessagesPreview({
  posts,
}: {
  posts: { id: string; title: string; authorName: string; excerpt: string }[];
}) {
  if (posts.length === 0)
    return (
      <CardEmpty
        kind="messages"
        title="No messages yet"
        hint="Post the first one"
      />
    );
  return (
    <ul className={cn(PREVIEW_CARD, "flex flex-col gap-4 p-4")}>
      {posts.map((p) => (
        <li key={p.id} className="flex min-w-0 gap-2.5">
          <Avatar name={p.authorName} className="size-7 shrink-0" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold" title={p.title}>
              {p.title}
            </p>
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {p.excerpt}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
