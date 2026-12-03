import { ClearAddParam } from "@/components/clear-add-param";
import { Board } from "@/components/cards/board";
import { ToolPage } from "@/components/tool-page";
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
    <ToolPage project={project} tool={tool} wide>
      {add === "1" && <ClearAddParam />}
      <Board
        projectId={project.id}
        toolId={tool.id}
        columns={columns}
        addOpen={add === "1"}
      />
    </ToolPage>
  );
}
