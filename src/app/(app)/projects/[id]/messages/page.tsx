import { MessageSquare, Pin } from "lucide-react";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { RenameName } from "@/components/files/rename-name";
import { MessageRow } from "@/components/messages/message-row";
import { MessageToolbar } from "@/components/messages/message-toolbar";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { parseSort } from "@/lib/messages";
import { toolName } from "@/lib/tools";
import { isUuid } from "@/lib/uuid";
import { requireMember } from "@/server/access";
import { listCategories, listMessages } from "@/server/messages/queries";

const ITEMS = "message-items"; // id the Filter box looks inside

// Basecamp-style Message Board: a toolbar, a Pinned section, then every post.
export default async function MessagesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sort?: string; category?: string }>;
}) {
  const { id } = await params;
  const q = await searchParams;
  const { project } = await requireMember(id);
  if (!project.tools.includes("messages")) notFound();
  const sort = parseSort(q.sort);
  const categories = await listCategories(project.id);
  const categoryId = categories.find(
    (c) => c.id === q.category && isUuid(q.category),
  )?.id;
  const { pinned, rest } = await listMessages(project.id, { sort, categoryId });
  const base = `/projects/${project.id}/messages`;

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
          <ToolMenu />
        </PanelBar>
        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id="messages"
            name={toolName(project, "messages")}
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
                      <MessageRow key={m.id} projectId={project.id} m={m} />
                    ))}
                  </ul>
                </section>
              )}
              <ul className="border-t [&>li[hidden]]:hidden">
                {rest.map((m) => (
                  <MessageRow key={m.id} projectId={project.id} m={m} />
                ))}
              </ul>
            </>
          )}
        </div>
      </Workspace>
    </PageFrame>
  );
}
