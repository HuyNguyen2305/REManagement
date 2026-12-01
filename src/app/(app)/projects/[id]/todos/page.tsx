import { CalendarDays, FileText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { FilterBox } from "@/components/files/filter-box";
import { RenameName } from "@/components/files/rename-name";
import { AddTodo } from "@/components/todos/add-todo";
import { Assignees } from "@/components/todos/assignees";
import { NewListMenu } from "@/components/todos/new-list-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatDue } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { listMembers } from "@/server/projects/queries";
import { listTodoLists } from "@/server/todos/queries";

const ITEMS = "todo-items"; // id the Filter box looks inside

// Basecamp-style To-dos: a toolbar, then each list with its to-dos and an "Add a to-do" link under it.
export default async function TodosPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { project } = await requireMember(id);
  if (!project.tools.includes("todos")) notFound();
  const [lists, members] = await Promise.all([
    listTodoLists(project.id),
    listMembers(project.id),
  ]);
  const base = `/projects/${project.id}/todos`;
  const name = toolName(project, "todos");

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={`/projects/${project.id}`} label={project.name} />
        </PanelBar>

        <h1 className="display-title mt-8 min-w-0 text-2xl break-words sm:text-3xl">
          <RenameName
            kind="tool"
            projectId={project.id}
            id="todos"
            name={name}
          />
        </h1>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <NewListMenu projectId={project.id} />
          <FilterBox target={ITEMS} />
        </div>

        <div id={ITEMS} className="mt-6">
          {lists.length === 0 ? (
            <EmptyState title="No lists yet. Press New list" />
          ) : (
            lists.map((list) => (
              <section
                key={list.id}
                aria-labelledby={`list-${list.id}`}
                className="mb-10"
              >
                <h2
                  id={`list-${list.id}`}
                  className="text-xl font-semibold break-words"
                >
                  {list.name}
                </h2>
                {list.description && (
                  <p className="mt-1 break-words whitespace-pre-line text-muted-foreground">
                    {list.description}
                  </p>
                )}
                <ul className="mt-3 border-t [&>li[hidden]]:hidden">
                  {list.todos.map((t) => (
                    <li
                      key={t.id}
                      data-name={t.title}
                      className="group relative flex flex-col gap-1 border-b py-3 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5"
                    >
                      <Link
                        href={`${base}/${t.id}`}
                        aria-label={`Open ${t.title}`}
                        className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                      />
                      <p className="font-medium break-words">{t.title}</p>
                      {(t.assignees.length > 0 || t.dueOn || t.hasNotes) && (
                        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          <Assignees people={t.assignees} />
                          {t.dueOn && (
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays aria-hidden className="size-4" />
                              {formatDue(t.dueOn)}
                            </span>
                          )}
                          {t.hasNotes && (
                            <span className="inline-flex items-center gap-1">
                              <FileText aria-hidden className="size-4" />
                              <span className="sr-only">Has notes</span>
                            </span>
                          )}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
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
