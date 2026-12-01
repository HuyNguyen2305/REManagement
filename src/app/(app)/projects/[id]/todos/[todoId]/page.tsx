import { notFound } from "next/navigation";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { TodoPage } from "@/components/todos/todo-page";
import { formatDay, formatDue } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { addTodoComment } from "@/server/todos/actions";
import { listMembers } from "@/server/projects/queries";
import { getTodo } from "@/server/todos/queries";

export default async function TodoRoute({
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
    <TodoPage
      projectId={project.id}
      projectName={project.name}
      toolLabel={toolName(project, "todos")}
      members={members}
      todo={{
        id: todo.id,
        title: todo.title,
        notes: todo.notes,
        dueOn: todo.dueOn,
        dueLabel: todo.dueOn ? formatDue(todo.dueOn) : null,
        addedLabel: formatDay(todo.createdAt),
        listName: todo.listName,
        authorName: todo.authorName,
        completedLabel: todo.completedAt
          ? `Completed${todo.completedByName ? ` by ${todo.completedByName}` : ""} on ${formatDay(todo.completedAt)}`
          : null,
        assignees: todo.assignees,
      }}
    >
      <CommentList comments={todo.comments} />
      <CommentForm post={addTodoComment.bind(null, project.id, todo.id)} />
    </TodoPage>
  );
}
