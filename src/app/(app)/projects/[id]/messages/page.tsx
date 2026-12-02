import { MessageSquare, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { RenameName } from "@/components/files/rename-name";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatShortDate } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { listMessages } from "@/server/messages/queries";
import { plainText } from "@/server/messages/text";

export default async function MessagesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);
  if (!project.tools.includes("messages")) notFound();
  const posts = await listMessages(project.id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
        </PanelBar>
        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id="messages"
            name={toolName(project, "messages")}
          />
        </h1>
        <div className="mt-6">
          <Link
            href={`/projects/${project.id}/messages/new`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-md outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11"
          >
            <Plus aria-hidden className="size-4" />
            New message
          </Link>
        </div>
        <div className="mt-6">
          {posts.length === 0 ? (
            <EmptyState title="No messages yet. Press New message" />
          ) : (
            <ul className="border-t">
              {posts.map((m) => (
                <li key={m.id} className="border-b">
                  <Link
                    href={`/projects/${project.id}/messages/${m.id}`}
                    className="flex gap-3 py-4 outline-none hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Avatar name={m.authorName} className="size-9" />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold break-words">{m.title}</p>
                      <p className="line-clamp-2 text-sm break-words text-muted-foreground">
                        {plainText(m.body)}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {m.authorName} · {formatShortDate(m.createdAt)}
                        {m.commentCount > 0 && (
                          <span className="ml-2 inline-flex items-center gap-1">
                            <MessageSquare aria-hidden className="size-3" />
                            {m.commentCount}
                          </span>
                        )}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Workspace>
    </PageFrame>
  );
}
