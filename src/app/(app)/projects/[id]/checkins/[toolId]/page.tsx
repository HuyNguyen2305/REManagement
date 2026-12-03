import { ClearAddParam } from "@/components/clear-add-param";
import {
  NewQuestionButton,
  QuestionList,
  QuestionsProvider,
} from "@/components/checkins/question-list";
import { ToolPage } from "@/components/tool-page";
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
    <QuestionsProvider
      projectId={project.id}
      toolId={tool.id}
      members={members}
      addOpen={add === "1"}
    >
      <ToolPage project={project} tool={tool} toolbar={<NewQuestionButton />}>
        {add === "1" && <ClearAddParam />}
        <QuestionList
          projectId={project.id}
          toolId={tool.id}
          questions={questions}
        />
      </ToolPage>
    </QuestionsProvider>
  );
}
