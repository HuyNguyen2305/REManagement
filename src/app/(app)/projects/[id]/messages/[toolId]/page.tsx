import { MessageSquare, Pin } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { MessageRow } from "@/components/messages/message-row";
import { MessageToolbar } from "@/components/messages/message-toolbar";
import { RenameName } from "@/components/files/rename-name";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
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
  const { project, tool } = await requireTool(id, toolId, "messages");
  const sort = parseSort(q.sort);
  // Categories and posts load together; a category id that is not this board's is ignored, as before.
  const wanted = q.category && isUuid(q.category) ? q.category : undefined;
  const [categories, filtered] = await Promise.all([
    listCategories(tool.id),
    listMessages(tool.id, { sort, categoryId: wanted }),
  ]);
  const categoryId = categories.find((c) => c.id === wanted)?.id;
  const { pinned, rest } =
    wanted && !categoryId ? await listMessages(tool.id, { sort }) : filtered;
  const base = `/projects/${project.id}/messages/${tool.id}`;

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
          <ToolPageMenu projectId={project.id} tool={tool} />
        </PanelBar>
        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id={tool.id}
            name={tool.name}
          />
        </h1>
        <MessageToolbar
          base={base}
          categories={categories}
          categoryId={categoryId}
          sort={sort}
          target={ITEMS}
        />
        <div id={ITEMS} className="mt-6">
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
                  <ul className="border-t [&>li[hidden]]:hidden">
                    {pinned.map((m) => (
                      <MessageRow key={m.id} base={base} m={m} />
                    ))}
                  </ul>
                </section>
              )}
              <ul className="border-t [&>li[hidden]]:hidden">
                {rest.map((m) => (
                  <MessageRow key={m.id} base={base} m={m} />
                ))}
              </ul>
            </>
          )}
        </div>
      </Workspace>
    </PageFrame>
  );
}
