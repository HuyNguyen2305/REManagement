import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ROW, ROW_LINK } from "@/components/row";
import { formatShortDate, formatTime } from "@/lib/format";
import { plainText } from "@/server/messages/text";

type RowMessage = {
  id: string;
  title: string;
  body: string;
  authorName: string;
  createdAt: Date;
  categoryEmoji: string | null;
  categoryName: string | null;
  commentCount: number;
  scheduled: boolean;
};

// One post: avatar, bold title, "🎉 Category by Author - date - excerpt", and a blue comment count at the right.
export function MessageRow({
  base,
  m,
}: {
  base: string; // /projects/<id>/messages/<toolId>
  m: RowMessage;
}) {
  return (
    <li data-name={m.title} className={ROW}>
      <Link href={`${base}/${m.id}`} className={ROW_LINK}>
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
            {m.authorName} ·{" "}
            {m.scheduled
              ? `Scheduled for ${formatShortDate(m.createdAt)}, ${formatTime(m.createdAt)}`
              : formatShortDate(m.createdAt)}{" "}
            · {plainText(m.body)}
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
