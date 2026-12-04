import { Avatar } from "@/components/avatar";
import { BUBBLE_MINE, BUBBLE_THEIRS } from "@/components/chat/bubble";
import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { groupChat, type ChatLine } from "@/lib/chat";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

// The Chat card on the project home, like Basecamp's: the latest bubbles stacked at the bottom, older ones cut off at the top.
export function ChatPreview({
  lines,
  viewerId,
}: {
  lines: ChatLine[];
  viewerId: string;
}) {
  if (lines.length === 0)
    return (
      <CardEmpty kind="chat" title="No messages yet" hint="Start chatting" />
    );
  const groups = groupChat(lines).flatMap((b) =>
    b.type === "group" ? [b] : [],
  );
  return (
    <div className={cn(PREVIEW_CARD, "flex flex-col justify-end gap-2 p-3")}>
      {groups.map((g) => {
        const mine = g.authorId === viewerId;
        return (
          <div
            key={g.key}
            className={cn("flex items-start gap-2", mine && "flex-row-reverse")}
          >
            <Avatar
              name={g.authorName}
              className="mt-0.5 size-6 text-[0.55rem]"
            />
            <div
              className={cn(
                "flex min-w-0 max-w-[85%] flex-col gap-1",
                mine && "items-end",
              )}
            >
              {g.lines.map((l, i) => (
                <div
                  key={l.id}
                  className={cn(
                    "rounded-lg px-2 py-1 text-xs leading-snug break-words",
                    mine ? BUBBLE_MINE : BUBBLE_THEIRS,
                  )}
                >
                  {i === 0 && (
                    <p className="mb-0.5 truncate text-[0.65rem] leading-none">
                      {!mine && (
                        <span className="font-semibold">{g.authorName} </span>
                      )}
                      <span className="text-muted-foreground tabular-nums">
                        {formatTime(g.at)}
                      </span>
                    </p>
                  )}
                  <span className="line-clamp-3">
                    {l.body ||
                      (l.attachments.length === 1
                        ? "Sent a file"
                        : `Sent ${l.attachments.length} files`)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
