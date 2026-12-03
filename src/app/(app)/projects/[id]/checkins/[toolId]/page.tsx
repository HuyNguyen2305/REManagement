import { BackLink } from "@/components/back-link";
import { ClearAddParam } from "@/components/clear-add-param";
import { QuestionList } from "@/components/checkins/question-list";
import { RenameName } from "@/components/files/rename-name";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { requireTool } from "@/server/access";
import { listQuestions } from "@/server/checkins/queries";
import { listMembers } from "@/server/projects/queries";

// Check-ins: recurring questions for the team. This page lists and manages the questions; each opens its own page to answer and read answers.
export default async function CheckinsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ add?: string }>;
}) {
  const { id, toolId } = await params;
  const { add } = await searchParams;
  const { project, tool, user } = await requireTool(id, toolId, "checkins");
  const [questions, members] = await Promise.all([
    listQuestions(tool.id, user.id),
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
        {add === "1" && <ClearAddParam />}
        <QuestionList
          projectId={project.id}
          toolId={tool.id}
          members={members}
          questions={questions}
          addOpen={add === "1"}
        />
      </Workspace>
    </PageFrame>
  );
}
