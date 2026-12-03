import { BackLink } from "@/components/back-link";
import { ClearAddParam } from "@/components/clear-add-param";
import { RenameName } from "@/components/files/rename-name";
import { RoadmapList } from "@/components/roadmap/roadmap-list";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { listMembers } from "@/server/projects/queries";
import { listObjectives } from "@/server/roadmap/queries";

// The Roadmap: Objectives now; the Timeline tab (a Gantt chart of the same dates) comes in the next step.
export default async function RoadmapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ add?: string }>;
}) {
  const { id, toolId } = await params;
  const { add } = await searchParams;
  const { project, tool } = await requireTool(id, toolId, "roadmap");
  const [objectives, members] = await Promise.all([
    listObjectives(tool.id),
    listMembers(project.id),
  ]);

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
        <nav
          aria-label="Roadmap views"
          className="mt-4 flex gap-4 border-b text-sm"
        >
          <span
            aria-current="page"
            className="-mb-px border-b-2 border-primary pb-2 font-semibold"
          >
            Objectives
          </span>
          <span
            aria-disabled="true"
            title="Coming in the next step"
            className="pb-2 text-muted-foreground/60"
          >
            Timeline
          </span>
        </nav>
        {add === "1" && <ClearAddParam />}
        <RoadmapList
          projectId={project.id}
          toolId={tool.id}
          members={members}
          objectives={objectives}
          addOpen={add === "1"}
        />
      </Workspace>
    </PageFrame>
  );
}
