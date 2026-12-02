import Link from "next/link";
import { EmptyState } from "@/components/empty-state";
import { FilterBox } from "@/components/files/filter-box";
import { TodoRow } from "@/components/todos/todo-row";
import { PageFrame, Workspace } from "@/components/workspace";
import { getCurrentUser } from "@/lib/auth";
import { todayDay } from "@/lib/format";
import { listMyTodos } from "@/server/todos/queries";

const ITEMS = "my-task-items"; // id the Filter box looks inside

// Open to-dos assigned to me, across projects, grouped by project.
export default async function MyTasksPage() {
  const user = await getCurrentUser();
  const groups = await listMyTodos(user);
  const today = todayDay();

  return (
    <PageFrame>
      <Workspace>
        <h1 className="display-title pt-10 text-2xl sm:text-3xl">My Tasks</h1>
        <div className="mt-6">
          <FilterBox target={ITEMS} />
        </div>
        <div id={ITEMS} className="mt-6">
          {groups.length === 0 ? (
            <EmptyState title="You don't have any tasks right now" />
          ) : (
            groups.map((g) => (
              <section key={g.projectId} className="mb-10">
                <h2 className="text-xl font-semibold break-words">
                  <Link
                    href={`/projects/${g.projectId}`}
                    className="outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {g.projectName}
                  </Link>
                </h2>
                <ul className="mt-3 border-t [&>li[hidden]]:hidden">
                  {g.todos.map((t) => (
                    <TodoRow
                      key={t.id}
                      projectId={g.projectId}
                      toolId={t.toolId}
                      todo={t}
                      listName={t.listName}
                      overdue={!!t.dueOn && t.dueOn < today}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </Workspace>
    </PageFrame>
  );
}
