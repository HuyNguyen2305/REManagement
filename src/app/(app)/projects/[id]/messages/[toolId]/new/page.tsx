import { BackLink } from "@/components/back-link";
import { MessageForm } from "@/components/messages/message-form";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { createMessage } from "@/server/messages/actions";
import { listCategories } from "@/server/messages/queries";

export default async function NewMessagePage({
  params,
}: {
  params: Promise<{ id: string; toolId: string }>;
}) {
  const { id, toolId } = await params;
  const { project, tool } = await requireTool(id, toolId, "messages");
  const categories = await listCategories(tool.id);
  const back = `/projects/${project.id}/messages/${tool.id}`;
  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={back} label={tool.name} />
        </PanelBar>
        <MessageForm
          action={createMessage.bind(null, project.id, tool.id)}
          base={back}
          categories={categories}
          postAt=""
          submitLabel="Post this message"
          cancelHref={back}
        />
      </Workspace>
    </PageFrame>
  );
}
