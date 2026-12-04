import { BookmarkToggle } from "@/components/bookmark-toggle";
import { isBookmarked } from "@/server/bookmarks/queries";
import { notFound } from "next/navigation";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { TodoPage } from "@/components/todos/todo-page";
import { formatDay, formatDue } from "@/lib/format";
import { RoadmapChips } from "@/components/roadmap/roadmap-chips";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { addTodoComment } from "@/server/todos/actions";
import { listMembers } from "@/server/projects/queries";
import { getTodo } from "@/server/todos/queries";

export default async function TodoRoute({
  params,
}: {
  params: Promise<{ id: string; toolId: string; todoId: string }>;
}) {
  const { id, toolId, todoId } = await params;
  const { user, project, tool } = await requireTool(id, toolId, "todos");
  const [todo, members] = await Promise.all([
    getTodo(project.id, todoId),
    listMembers(project.id),
  ]);
  if (!todo || todo.toolId !== tool.id) notFound();
  const bookmarked = await isBookmarked(user.id, "todo", todo.id);

  return (
    <TodoPage
      projectId={project.id}
      toolId={tool.id}
      toolLabel={tool.name}
      bookmark={
        <BookmarkToggle
          projectId={project.id}
          kind="todo"
          itemId={todo.id}
          initial={bookmarked}
        />
      }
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
      <RoadmapChips projectId={project.id} kind="todo" itemId={todo.id} />
      <Boosts
        projectId={project.id}
        type="todo"
        id={todo.id}
        viewerId={user.id}
        className="mt-6"
      />
      <CommentList
        comments={todo.comments}
        boost={{
          projectId: project.id,
          type: "todo_comment",
          viewerId: user.id,
        }}
      />
      <CommentForm post={addTodoComment.bind(null, project.id, todo.id)} />
    </TodoPage>
  );
}
