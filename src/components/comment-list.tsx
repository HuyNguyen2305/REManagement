import { Avatar } from "@/components/avatar";
import { formatShortDate } from "@/lib/format";

// The comments under a file or a to-do, oldest first.
export function CommentList({
  comments,
}: {
  comments: { id: string; authorName: string; createdAt: Date; body: string }[];
}) {
  if (comments.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-col gap-4">
      {comments.map((c) => (
        <li key={c.id} className="flex gap-3">
          <Avatar name={c.authorName} className="size-8" />
          <div className="min-w-0 flex-1">
            <p className="text-sm">
              <span className="font-semibold">{c.authorName}</span>
              <span className="text-muted-foreground">
                {" "}
                · {formatShortDate(c.createdAt)}
              </span>
            </p>
            <p className="mt-0.5 text-sm leading-relaxed break-words whitespace-pre-wrap">
              {c.body}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
