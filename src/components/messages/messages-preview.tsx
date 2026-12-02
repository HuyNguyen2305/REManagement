import { Avatar } from "@/components/avatar";
import { cn } from "@/lib/utils";

const card =
  "aspect-square overflow-hidden rounded-xl border bg-card transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/60 group-hover:shadow-md motion-reduce:transition-none";

// The Message board card on the project page: the latest posts, title and a line of text.
export function MessagesPreview({
  posts,
}: {
  posts: { id: string; title: string; authorName: string; excerpt: string }[];
}) {
  if (posts.length === 0)
    return (
      <div
        className={cn(
          card,
          "flex items-center justify-center border-dashed p-6 text-center",
        )}
      >
        <p className="font-medium">No messages yet</p>
      </div>
    );
  return (
    <ul className={cn(card, "flex flex-col gap-4 p-4")}>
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
