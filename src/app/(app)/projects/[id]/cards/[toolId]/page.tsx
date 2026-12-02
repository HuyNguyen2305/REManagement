import { BackLink } from "@/components/back-link";
import { ClearAddParam } from "@/components/clear-add-param";
import { Board } from "@/components/cards/board";
import { RenameName } from "@/components/files/rename-name";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { getBoard } from "@/server/cards/queries";

// Basecamp-style Card Table: Triage on top, the columns side by side, cards dragged between them.
export default async function CardsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ add?: string }>;
}) {
  const { id, toolId } = await params;
  const { add } = await searchParams;
  const { project, tool } = await requireTool(id, toolId, "cards");
  const columns = await getBoard(tool.id);

  return (
    <PageFrame wide>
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
        {add === "1" && <ClearAddParam />}
        <Board
          projectId={project.id}
          toolId={tool.id}
          columns={columns}
          addOpen={add === "1"}
        />
      </Workspace>
    </PageFrame>
  );
}
