import { Check, ChevronRight } from "lucide-react";
import { ClearAddParam } from "@/components/clear-add-param";
import { EmptyState } from "@/components/empty-state";
import { FilterBox } from "@/components/files/filter-box";
import { AddTodo } from "@/components/todos/add-todo";
import { NewListMenu } from "@/components/todos/new-list-menu";
import { ProgressCircle } from "@/components/todos/progress-circle";
import { TodoRow } from "@/components/todos/todo-row";
import { ROW_LIST } from "@/components/row";
import { ToolPage } from "@/components/tool-page";
import { requireTool } from "@/server/access";
import { listMembers } from "@/server/projects/queries";
import { listTodoLists } from "@/server/todos/queries";

const ITEMS = "todo-items"; // id the Filter box looks inside

// Basecamp-style To-dos: a toolbar, then each list with its to-dos and an "Add a to-do" link under it.
export default async function TodosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string }>;
  searchParams: Promise<{ add?: string }>;
}) {
  const { id, toolId } = await params;
  const { add } = await searchParams;
  const { project, tool } = await requireTool(id, toolId, "todos");
  const [lists, members] = await Promise.all([
    listTodoLists(tool.id),
    listMembers(project.id),
  ]);

  return (
    <ToolPage
      project={project}
      tool={tool}
      toolbar={
        <>
          <NewListMenu
            projectId={project.id}
            toolId={tool.id}
            defaultOpen={add === "1"}
          />
          <FilterBox target={ITEMS} />
        </>
      }
    >
      {add === "1" && <ClearAddParam />}
      <div id={ITEMS}>
        {lists.length === 0 ? (
          <EmptyState title="No lists yet. Press New list" />
        ) : (
          lists.map((list, i) => (
            <section
              key={list.id}
              aria-labelledby={`list-${list.id}`}
              className="mb-10"
            >
              <div className="flex items-center gap-2">
                <ProgressCircle
                  done={list.completed.length}
                  total={list.completed.length + list.todos.length}
                />
                <h2
                  id={`list-${list.id}`}
                  className="min-w-0 text-xl font-semibold break-words"
                >
                  {list.name}
                </h2>
              </div>
              {list.description && (
                <p className="mt-1 break-words whitespace-pre-line text-muted-foreground">
                  {list.description}
                </p>
              )}
              {i === 0 && (
                <div className="mt-2">
                  <AddTodo
                    projectId={project.id}
                    listId={list.id}
                    members={members}
                  />
                </div>
              )}
              <ul className={`mt-3 ${ROW_LIST}`}>
                {list.todos.map((t) => (
                  <TodoRow
                    key={t.id}
                    projectId={project.id}
                    toolId={tool.id}
                    todo={t}
                  />
                ))}
              </ul>
              {list.completed.length > 0 && (
                <details className="fold group/done mt-2">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg px-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                    <ChevronRight
                      aria-hidden
                      className="size-4 transition-transform group-open/done:rotate-90 motion-reduce:transition-none"
                    />
                    <Check aria-hidden className="size-4 text-emerald-600" />
                    {list.completed.length} completed
                  </summary>
                  <ul className={ROW_LIST}>
                    {list.completed.map((t) => (
                      <TodoRow
                        key={t.id}
                        projectId={project.id}
                        toolId={tool.id}
                        todo={t}
                      />
                    ))}
                  </ul>
                </details>
              )}
              <div className="mt-1">
                <AddTodo
                  projectId={project.id}
                  listId={list.id}
                  members={members}
                />
              </div>
            </section>
          ))
        )}
      </div>
    </ToolPage>
  );
}
