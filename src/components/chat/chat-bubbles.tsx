import { Avatar } from "@/components/avatar";
import { BUBBLE_MINE, BUBBLE_THEIRS } from "@/components/chat/bubble";
import { ChatEdit } from "@/components/chat/chat-edit";
import { ChatDelete } from "@/components/chat/chat-delete";
import { ChatFiles } from "@/components/chat/chat-files";
import { Reactions } from "@/components/reactions";
import type { ChatBlock } from "@/lib/chat";
import { formatDay, formatTime } from "@/lib/format";
import type { Boost } from "@/lib/reactions";
import { cn } from "@/lib/utils";

// A room's messages: a small grey day separator, then per person a header and one bubble per message. Other people's messages sit on
// the left (avatar, name, time, grey bubbles); the viewer's own on the right (time only, blue bubbles). The author (and an Admin) get a trash icon on hover.
export function ChatBubbles({
  projectId,
  blocks,
  viewer,
  boosts,
}: {
  projectId: string;
  blocks: ChatBlock[];
  viewer: { id: string; role: string };
  boosts: Map<string, Boost[]>;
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
          <GroupRow
            key={b.key}
            b={b}
            projectId={projectId}
            viewer={viewer}
            boosts={boosts}
          />
        ),
      )}
    </ol>
  );
}

function GroupRow({
  b,
  projectId,
  viewer,
  boosts,
}: {
  b: Extract<ChatBlock, { type: "group" }>;
  projectId: string;
  viewer: { id: string; role: string };
  boosts: Map<string, Boost[]>;
}) {
  const mine = b.authorId === viewer.id;
  return (
    <li className={cn("flex items-start gap-2.5", mine && "flex-row-reverse")}>
      <Avatar name={b.authorName} className="mt-1 size-8 text-[0.65rem]" />
      <div
        className={cn(
          "flex min-w-0 max-w-[min(38rem,82%)] flex-col gap-1.5",
          mine && "items-end",
        )}
      >
        {b.lines.map((l, i) => (
          <div
            key={l.id}
            className={cn(
              "group relative flex flex-col gap-0.5",
              mine && "items-end",
            )}
          >
            <div
              className={cn(
                "flex items-start gap-1",
                mine && "flex-row-reverse",
              )}
            >
              <div
                className={cn(
                  "min-w-0 rounded-xl px-3 py-2 leading-snug break-words whitespace-pre-wrap",
                  mine ? BUBBLE_MINE : BUBBLE_THEIRS,
                )}
              >
                {i === 0 && (
                  <p className="mb-0.5 text-xs leading-none">
                    {mine ? (
                      <>
                        <span className="text-muted-foreground tabular-nums">
                          {formatTime(b.at)}
                        </span>{" "}
                        <span className="font-semibold">You</span>
                      </>
                    ) : (
                      <>
                        <span className="font-semibold">{b.authorName}</span>{" "}
                        <span className="text-muted-foreground tabular-nums">
                          {formatTime(b.at)}
                        </span>
                      </>
                    )}
                  </p>
                )}
                {l.body}
                {l.editedAt && (
                  <span className="ml-1.5 text-[0.7rem] text-muted-foreground">
                    (edited)
                  </span>
                )}
                <ChatFiles
                  projectId={projectId}
                  files={l.attachments}
                  mine={mine}
                />
              </div>
              {(viewer.role === "admin" || l.authorId === viewer.id) && (
                <span className="flex opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 has-[details[open]]:opacity-100 max-sm:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
                  {l.authorId === viewer.id && (
                    <ChatEdit
                      projectId={projectId}
                      messageId={l.id}
                      body={l.body}
                      hasFiles={l.attachments.length > 0}
                    />
                  )}
                  <ChatDelete projectId={projectId} messageId={l.id} />
                </span>
              )}
            </div>
            <Reactions
              projectId={projectId}
              type="chat"
              id={l.id}
              viewerId={viewer.id}
              items={boosts.get(l.id) ?? []}
              quiet
              className={
                mine ? "top-0 right-full mr-8" : "top-0 left-full ml-8"
              }
            />
          </div>
        ))}
      </div>
    </li>
  );
}
