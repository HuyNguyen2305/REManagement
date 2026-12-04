import { MessageSquare, Pin } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { MessageRow } from "@/components/messages/message-row";
import { MessageToolbar } from "@/components/messages/message-toolbar";
import { ROW_LIST } from "@/components/row";
import { ToolPage } from "@/components/tool-page";
import { parseSort } from "@/lib/messages";
import { isUuid } from "@/lib/uuid";
import { requireTool } from "@/server/access";
import { listCategories, listMessages } from "@/server/messages/queries";

const ITEMS = "message-items"; // id the Filter box looks inside

// Basecamp-style Message Board: a toolbar, a Pinned section, then every post.
export default async function MessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ sort?: string; category?: string }>;
}) {
  const { id, toolId } = await params;
  const q = await searchParams;
  const { user, project, tool } = await requireTool(id, toolId, "messages");
  const sort = parseSort(q.sort);
  // Categories and posts load together; a category id that is not this board's is ignored, as before.
  const wanted = q.category && isUuid(q.category) ? q.category : undefined;
  const [categories, filtered] = await Promise.all([
    listCategories(tool.id),
    listMessages(tool.id, user.id, { sort, categoryId: wanted }),
  ]);
  const categoryId = categories.find((c) => c.id === wanted)?.id;
  const { pinned, rest } =
    wanted && !categoryId
      ? await listMessages(tool.id, user.id, { sort })
      : filtered;
  const base = `/projects/${project.id}/messages/${tool.id}`;

  return (
    <ToolPage
      project={project}
      tool={tool}
      toolbar={
        <MessageToolbar
          base={base}
          categories={categories}
          categoryId={categoryId}
          sort={sort}
          target={ITEMS}
        />
      }
    >
      <div id={ITEMS}>
        {pinned.length + rest.length === 0 ? (
          <EmptyState
            icon={<MessageSquare aria-hidden className="size-6" />}
            title="No messages just yet"
            text="Post announcements, share updates and keep a record of every discussion."
          />
        ) : (
          <>
            {pinned.length > 0 && (
              <section aria-label="Pinned" className="mb-6">
                <h2 className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
                  <Pin aria-hidden className="size-3.5" />
                  Pinned
                </h2>
                <ul className={ROW_LIST}>
                  {pinned.map((m) => (
                    <MessageRow key={m.id} base={base} m={m} />
                  ))}
                </ul>
              </section>
            )}
            <ul className={ROW_LIST}>
              {rest.map((m) => (
                <MessageRow key={m.id} base={base} m={m} />
              ))}
            </ul>
          </>
        )}
      </div>
    </ToolPage>
  );
}
