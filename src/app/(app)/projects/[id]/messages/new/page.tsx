import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { MessageForm } from "@/components/messages/message-form";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { createMessage } from "@/server/messages/actions";
import { listCategories } from "@/server/messages/queries";

export default async function NewMessagePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);
  if (!project.tools.includes("messages")) notFound();
  const categories = await listCategories(project.id);
  const back = `/projects/${project.id}/messages`;
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={back} label={toolName(project, "messages")} />
        </PanelBar>
        <MessageForm
          action={createMessage.bind(null, project.id)}
          projectId={project.id}
          categories={categories}
          submitLabel="Post this message"
          cancelHref={back}
        />
      </Workspace>
    </PageFrame>
  );
}
