import { ClearAddParam } from "@/components/clear-add-param";
import { FilterBox } from "@/components/files/filter-box";
import {
  CollapseAllButton,
  NewObjectiveButton,
  RoadmapProvider,
  TimelineControls,
} from "@/components/roadmap/roadmap-context";
import { RoadmapList } from "@/components/roadmap/roadmap-list";
import { RoadmapSwitch } from "@/components/roadmap/roadmap-switch";
import { RoadmapTimeline } from "@/components/roadmap/roadmap-timeline";
import { ToolPage } from "@/components/tool-page";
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
  const base = `/projects/${project.id}/roadmap/${tool.id}`;
  const today = todayDay();

  return (
    <RoadmapProvider
      projectId={project.id}
      toolId={tool.id}
      members={members}
      objectives={objectives}
      addOpen={add === "1" && !timeline}
    >
      <ToolPage
        project={project}
        tool={tool}
        toolbar={
          <>
            <RoadmapSwitch
              base={base}
              view={timeline ? "timeline" : "objectives"}
            />
            <NewObjectiveButton />
            {timeline ? (
              <TimelineControls />
            ) : (
              <>
                <FilterBox
                  target="roadmap-objectives"
                  label="Filter objectives"
                />
                <span className="ml-auto" />
                <CollapseAllButton />
              </>
            )}
          </>
        }
      >
        {timeline ? (
          <RoadmapTimeline
            projectId={project.id}
            objectives={objectives}
            today={today}
          />
        ) : (
          <>
            {add === "1" && <ClearAddParam />}
            <RoadmapList
              projectId={project.id}
              toolId={tool.id}
              objectives={objectives}
              today={today}
            />
          </>
        )}
      </ToolPage>
    </RoadmapProvider>
  );
}
