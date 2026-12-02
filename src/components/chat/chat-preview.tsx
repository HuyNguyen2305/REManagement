import { Avatar } from "@/components/avatar";
import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { groupChat, type ChatLine } from "@/lib/chat";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";

// The Chat card on the project home, like Basecamp's: the latest bubbles stacked at the bottom, older ones cut off at the top.
export function ChatPreview({ lines }: { lines: ChatLine[] }) {
  if (lines.length === 0)
    return (
      <CardEmpty kind="chat" title="No messages yet" hint="Start chatting" />
    );
  const groups = groupChat(lines).flatMap((b) =>
    b.type === "group" ? [b] : [],
  );
  return (
    <div className={cn(PREVIEW_CARD, "flex flex-col justify-end gap-2 p-3")}>
      {groups.map((g) => (
        <div key={g.key} className="flex items-start gap-2">
          <Avatar name={g.authorName} className="size-7 text-[0.6rem]" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate text-xs">
              <span className="font-semibold">{g.authorName}</span>{" "}
              <span className="text-muted-foreground">{formatTime(g.at)}</span>
            </p>
            {g.lines.map((l) => (
              <p
                key={l.id}
                className="line-clamp-3 rounded-lg bg-muted px-2 py-1 text-xs break-words"
              >
                {l.body}
              </p>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
