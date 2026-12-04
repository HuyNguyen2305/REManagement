"use client";

import { CalendarDays, Check } from "lucide-react";
import { useId, useState, useTransition, type ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { Assignees } from "@/components/todos/assignees";
import { TodoForm } from "@/components/todos/todo-form";
import { Button } from "@/components/ui/button";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { setTodoDone, updateTodo } from "@/server/todos/actions";

type Person = { id: string; name: string };

// One to-do, like Basecamp's: breadcrumb and an "Edit" link in the top bar, the title, who added it, then the details
// in a label column. Edit swaps the details for the form in place (Save and Never mind move into the top bar).
export function TodoPage({
  projectId,
  toolId,
  toolLabel,
  bookmark,
  members,
  todo,
  children,
}: {
  projectId: string;
  toolId: string;
  toolLabel: string;
  bookmark: React.ReactNode; // the Bookmark button, drawn by the page (it knows if this to-do is saved)
  members: Person[];
  children?: ReactNode; // the comments, rendered on the server
  todo: {
    id: string;
    title: string;
    notes: string;
    dueOn: string | null;
    dueLabel: string | null; // preformatted on the server so both sides agree
    addedLabel: string;
    listName: string;
    authorName: string;
    completedLabel: string | null; // "Completed by Name on 3 Dec", or null while open
    assignees: Person[];
  };
}) {
  const [editing, setEditing] = useState(false);
  const formId = useId();
  const [pending, start] = useTransition();
  const done = !!todo.completedLabel;

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${projectId}/todos/${toolId}`}
            label={toolLabel}
          />
          {editing ? (
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditing(false)}
                className="max-sm:h-11"
              >
                Never mind
              </Button>
              <Button
                type="submit"
                form={formId}
                size="sm"
                className="max-sm:h-11"
              >
                Save
              </Button>
            </div>
          ) : (
            <div className="flex shrink-0 items-center gap-1">
              {bookmark}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex min-h-11 shrink-0 items-center rounded-lg px-2 text-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Edit
              </button>
            </div>
          )}
        </PanelBar>

        {editing ? (
          <div className="mt-8">
            <TodoForm
              variant="rows"
              formId={formId}
              members={members}
              action={updateTodo.bind(null, projectId, todo.id)}
              initial={{
                title: todo.title,
                notes: todo.notes,
                dueOn: todo.dueOn,
                assigneeIds: todo.assignees.map((a) => a.id),
              }}
              submitLabel="Save"
              onDone={() => setEditing(false)}
              onCancel={() => setEditing(false)}
            />
          </div>
        ) : (
          <>
            <h1 className="mt-8 text-2xl font-bold break-words sm:text-4xl">
              {todo.title}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button
                type="button"
                variant={done ? "secondary" : "default"}
                disabled={pending}
                onClick={() =>
                  start(() => void setTodoDone(projectId, todo.id, !done))
                }
                className="max-sm:h-11"
              >
                {done ? (
                  <>
                    <Check aria-hidden className="size-4 text-emerald-600" />
                    Completed. Reopen
                  </>
                ) : (
                  "Mark as complete"
                )}
              </Button>
              {todo.completedLabel && (
                <span className="text-sm text-muted-foreground">
                  {todo.completedLabel}
                </span>
              )}
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              Added by
              <Avatar
                name={todo.authorName}
                className="size-5 text-[0.55rem]"
              />
              <span className="break-words">{todo.authorName}</span>
              on {todo.addedLabel}
            </p>
            <dl className="mt-6 grid gap-x-4 gap-y-4 sm:grid-cols-[7rem_1fr]">
              <dt className="font-semibold sm:text-right">Assigned to</dt>
              <dd className="flex flex-wrap gap-x-3 gap-y-1">
                {todo.assignees.length ? (
                  <Assignees people={todo.assignees} />
                ) : (
                  <span className="text-muted-foreground">No one yet</span>
                )}
              </dd>
              <dt className="font-semibold sm:text-right">Due on</dt>
              <dd>
                {todo.dueLabel ? (
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays aria-hidden className="size-4 text-primary" />
                    {todo.dueLabel}
                  </span>
                ) : (
                  <span className="text-muted-foreground">No due date</span>
                )}
              </dd>
              <dt className="font-semibold sm:text-right">Notes</dt>
              <dd className="break-words whitespace-pre-wrap">
                {todo.notes || (
                  <span className="text-muted-foreground">No notes</span>
                )}
              </dd>
            </dl>
            <h2 className="mt-10 text-lg font-semibold">Comments</h2>
            {children}
          </>
        )}
      </Workspace>
    </PageFrame>
  );
}
