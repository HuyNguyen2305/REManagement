import { Avatar } from "@/components/avatar";
import { ChatDelete } from "@/components/chat/chat-delete";
import type { ChatBlock } from "@/lib/chat";
import { formatDay, formatTime } from "@/lib/format";

// A room's messages as Basecamp shows them: a small grey day separator, then per person a header (avatar, name, time)
// and one beige bubble per message. The author (and an Admin) get a trash icon on hover.
export function ChatBubbles({
  projectId,
  blocks,
  viewer,
}: {
  projectId: string;
  blocks: ChatBlock[];
  viewer: { id: string; role: string };
}) {
  return (
    <ol className="flex flex-col gap-4">
      {blocks.map((b) =>
        b.type === "day" ? (
          <li key={b.key} className="flex items-center gap-3 pt-2">
            <hr className="flex-1" />
            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {formatDay(b.at)}
            </span>
            <hr className="flex-1" />
          </li>
        ) : (
          <li key={b.key} className="flex items-start gap-3">
            <Avatar name={b.authorName} className="mt-0.5" />
            <div className="flex min-w-0 flex-col gap-1">
              <p className="text-sm">
                <span className="font-semibold">{b.authorName}</span>{" "}
                <span className="text-muted-foreground">
                  {formatTime(b.at)}
                </span>
              </p>
              {b.lines.map((l) => (
                <div key={l.id} className="group flex items-start gap-1">
                  <p className="max-w-[min(40rem,100%)] rounded-xl bg-muted px-3 py-2 break-words whitespace-pre-wrap">
                    {l.body}
                  </p>
                  {(viewer.role === "admin" || l.authorId === viewer.id) && (
                    <span className="opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 has-[details[open]]:opacity-100 max-sm:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
                      <ChatDelete projectId={projectId} messageId={l.id} />
                    </span>
                  )}
                </div>
              ))}
            </div>
          </li>
        ),
      )}
    </ol>
  );
}
