import { BackLink } from "@/components/back-link";
import { ClearAddParam } from "@/components/clear-add-param";
import { RenameName } from "@/components/files/rename-name";
import { RoadmapList } from "@/components/roadmap/roadmap-list";
import { RoadmapTabs } from "@/components/roadmap/roadmap-tabs";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { todayDay } from "@/lib/format";
import { requireTool } from "@/server/access";
import { listMembers } from "@/server/projects/queries";
import { listObjectives } from "@/server/roadmap/queries";

// The Roadmap: Objectives (goals and key results) and Timeline (a Gantt chart of the same dates).
export default async function RoadmapPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ add?: string; view?: string }>;
}) {
  const { id, toolId } = await params;
  const { add, view } = await searchParams;
  const timeline = view === "timeline";
  const { project, tool } = await requireTool(id, toolId, "roadmap");
  const [objectives, members] = await Promise.all([
    listObjectives(project.id, tool.id),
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
        <RoadmapTabs
          base={`/projects/${project.id}/roadmap/${tool.id}`}
          view={timeline ? "timeline" : "objectives"}
        />
        {timeline ? (
          <RoadmapTimeline
            base={`/projects/${project.id}/roadmap/${tool.id}`}
            objectives={objectives}
            today={todayDay()}
          />
        ) : (
          <>
            {add === "1" && <ClearAddParam />}
            <RoadmapList
              projectId={project.id}
              toolId={tool.id}
              members={members}
              objectives={objectives}
              addOpen={add === "1"}
            />
          </>
        )}
      </Workspace>
    </PageFrame>
  );
}
