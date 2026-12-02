import { Check, ChevronRight } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { ClearAddParam } from "@/components/clear-add-param";
import { EmptyState } from "@/components/empty-state";
import { FilterBox } from "@/components/files/filter-box";
import { AddTodo } from "@/components/todos/add-todo";
import { NewListMenu } from "@/components/todos/new-list-menu";
import { ProgressCircle } from "@/components/todos/progress-circle";
import { TodoRow } from "@/components/todos/todo-row";
import { RenameName } from "@/components/files/rename-name";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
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
  const name = tool.name;

  return (
    <PageFrame>
      <Workspace>
        {add === "1" && <ClearAddParam />}
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
          <ToolPageMenu projectId={project.id} tool={tool} />
        </PanelBar>

        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id={tool.id}
            name={name}
          />
        </h1>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <NewListMenu
            projectId={project.id}
            toolId={tool.id}
            defaultOpen={add === "1"}
          />
          <FilterBox target={ITEMS} />
        </div>

        <div id={ITEMS} className="mt-6">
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
                <ul className="mt-3 border-t [&>li[hidden]]:hidden">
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
                  <details className="group/done mt-2">
                    <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-lg px-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                      <ChevronRight
                        aria-hidden
                        className="size-4 transition-transform group-open/done:rotate-90 motion-reduce:transition-none"
                      />
                      <Check aria-hidden className="size-4 text-emerald-600" />
                      {list.completed.length} completed
                    </summary>
                    <ul className="border-t [&>li[hidden]]:hidden">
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
      </Workspace>
    </PageFrame>
  );
}
