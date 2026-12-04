import Link from "next/link";
import { ChatBubbles } from "@/components/chat/chat-bubbles";
import { ChatComposer } from "@/components/chat/chat-composer";
import { ChatLive } from "@/components/chat/chat-live";
import { EmptyState } from "@/components/empty-state";
import { ToolPage } from "@/components/tool-page";
import { groupChat } from "@/lib/chat";
import { requireTool } from "@/server/access";
import { CHAT_PAGE, listChat } from "@/server/chat/queries";
import { listReactions } from "@/server/reactions/queries";

const MAX_SHOWN = 500;

// Basecamp-style Chat: the room's messages (newest at the bottom, grouped by person, a separator for each day) and a
// composer that stays at the foot of the screen. ?n=100 shows the latest 100 (the "Earlier messages" link raises it).
export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ n?: string }>;
}) {
  const { id, toolId } = await params;
  const { n } = await searchParams;
  const { user, project, tool } = await requireTool(id, toolId, "chat");
  const shown = Math.min(
    MAX_SHOWN,
    Math.max(CHAT_PAGE, Number.parseInt(n ?? "", 10) || CHAT_PAGE),
  );
  const { lines, hasMore } = await listChat(tool.id, shown);
  const boosts = await listReactions(
    "chat",
    lines.map((l) => l.id),
  );

  return (
    <ToolPage
      project={project}
      tool={tool}
      footer={
        <div className="sticky bottom-14 z-10 -mx-4 mt-6 bg-paper px-4 pt-2 pb-3 sm:-mx-10 sm:px-10">
          <ChatComposer projectId={project.id} toolId={tool.id} />
        </div>
      }
    >
      {hasMore && shown < MAX_SHOWN && (
        <div className="mb-4 text-center">
          <Link
            href={`?n=${shown + CHAT_PAGE}`}
            scroll={false}
            className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
          >
            Earlier messages
          </Link>
        </div>
      )}
      <ChatLive lastId={lines.at(-1)?.id ?? null}>
        {lines.length === 0 ? (
          <EmptyState
            title="No messages yet"
            text="Say hello to the team below."
          />
        ) : (
          <ChatBubbles
            projectId={project.id}
            blocks={groupChat(lines)}
            viewer={user}
            boosts={boosts}
          />
        )}
      </ChatLive>
    </ToolPage>
  );
}
