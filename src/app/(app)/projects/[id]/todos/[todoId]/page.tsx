import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EditTodo } from "@/components/todos/edit-todo";
import { Assignees } from "@/components/todos/assignees";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatDay, formatDue } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { listMembers } from "@/server/projects/queries";
import { getTodo } from "@/server/todos/queries";

// One to-do: title, who added it, who it is for, when it is due, notes, and an Edit button.
export default async function TodoPage({
  params,
}: {
  params: Promise<{ id: string; todoId: string }>;
}) {
  const { id, todoId } = await params;
  const { project } = await requireMember(id);
  if (!project.tools.includes("todos")) notFound();
  const [todo, members] = await Promise.all([
    getTodo(project.id, todoId),
    listMembers(project.id),
  ]);
  if (!todo) notFound();

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/todos`}
            label={toolName(project, "todos")}
          />
        </PanelBar>

        <p className="mt-8 text-sm text-muted-foreground">{todo.listName}</p>
        <h1 className="mt-1 text-2xl font-semibold break-words sm:text-3xl">
          {todo.title}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Added by {todo.authorName} on {formatDay(todo.createdAt)}
        </p>

        <EditTodo
          projectId={project.id}
          todoId={todo.id}
          members={members}
          initial={{
            title: todo.title,
            notes: todo.notes,
            dueOn: todo.dueOn,
            assigneeIds: todo.assignees.map((a) => a.id),
          }}
        >
          <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-[8rem_1fr]">
            <dt className="text-sm text-muted-foreground">Assigned to</dt>
            <dd className="flex flex-wrap gap-x-3 gap-y-1">
              {todo.assignees.length ? (
                <Assignees people={todo.assignees} />
              ) : (
                <span className="text-muted-foreground">No one yet</span>
              )}
            </dd>
            <dt className="text-sm text-muted-foreground">Due on</dt>
            <dd>
              {todo.dueOn ? (
                formatDue(todo.dueOn)
              ) : (
                <span className="text-muted-foreground">No due date</span>
              )}
            </dd>
            <dt className="text-sm text-muted-foreground">Notes</dt>
            <dd className="break-words whitespace-pre-wrap">
              {todo.notes || (
                <span className="text-muted-foreground">No notes</span>
              )}
            </dd>
          </dl>
        </EditTodo>
      </Workspace>
    </PageFrame>
  );
}
