import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { formatShortDate } from "@/lib/format";
import { plainText } from "@/server/messages/text";

export type RowMessage = {
  id: string;
  title: string;
  body: string;
  authorName: string;
  createdAt: Date;
  categoryEmoji: string | null;
  categoryName: string | null;
  commentCount: number;
};

// One post: avatar, bold title, "🎉 Category by Author - date - excerpt", and a blue comment count at the right.
export function MessageRow({
  projectId,
  m,
}: {
  projectId: string;
  m: RowMessage;
}) {
  return (
    <li data-name={m.title} className="border-b">
      <Link
        href={`/projects/${projectId}/messages/${m.id}`}
        className="flex items-center gap-3 py-4 outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Avatar name={m.authorName} className="size-9 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold break-words">{m.title}</p>
          <p className="line-clamp-2 text-sm break-words text-muted-foreground">
            {m.categoryName && (
              <span className="mr-1">
                <span aria-hidden>{m.categoryEmoji}</span> {m.categoryName} by
              </span>
            )}
            {!m.categoryName && <span className="mr-1">By</span>}
            {m.authorName} · {formatShortDate(m.createdAt)} ·{" "}
            {plainText(m.body)}
          </p>
        </div>
        {m.commentCount > 0 && (
          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            <span className="sr-only">Comments: </span>
            {m.commentCount}
          </span>
        )}
      </Link>
    </li>
  );
}
