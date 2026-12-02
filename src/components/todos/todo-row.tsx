import { CalendarDays, FileText } from "lucide-react";
import Link from "next/link";
import { Assignees } from "@/components/todos/assignees";
import { TodoCheck } from "@/components/todos/todo-check";
import { formatDue } from "@/lib/format";

type RowTodo = {
  id: string;
  title: string;
  dueOn: string | null;
  hasNotes: boolean;
  commentCount: number;
  completedAt?: Date | null; // absent on the open-only My Tasks list
  assignees?: { id: string; name: string }[]; // absent on My Tasks, where every row is mine
};

// One to-do on the list page: checkbox, title, then small chips on the same line (they wrap on a phone).
export function TodoRow({
  projectId,
  toolId,
  todo: t,
  listName,
  overdue,
}: {
  projectId: string;
  toolId: string;
  todo: RowTodo;
  listName?: string; // shown when the row sits outside its list (My Tasks)
  overdue?: boolean;
}) {
  const done = !!t.completedAt;
  return (
    <li
      data-name={t.title}
      className="group relative flex items-center gap-x-3 gap-y-1 border-b py-2.5 pl-3 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5 max-sm:flex-wrap"
    >
      <Link
        href={`/projects/${projectId}/todos/${toolId}/${t.id}`}
        aria-label={`Open ${t.title}`}
        className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      />
      <TodoCheck
        projectId={projectId}
        todoId={t.id}
        title={t.title}
        done={done}
      />
      <p
        className={`min-w-0 font-medium break-words max-sm:flex-1 ${done ? "text-muted-foreground line-through" : ""}`}
      >
        {t.title}
      </p>
      <span className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm text-muted-foreground max-sm:ml-8 max-sm:w-full max-sm:justify-start">
        {listName && <span className="max-w-48 truncate">{listName}</span>}
        {t.hasNotes && (
          <span className="inline-flex items-center">
            <FileText aria-hidden className="size-4" />
            <span className="sr-only">Has notes</span>
          </span>
        )}
        {t.assignees && <Assignees people={t.assignees} />}
        {t.dueOn && (
          <span
            className={`inline-flex items-center gap-1 ${overdue ? "font-medium text-destructive" : ""}`}
          >
            <CalendarDays aria-hidden className="size-4" />
            {formatDue(t.dueOn)}
          </span>
        )}
        {t.commentCount > 0 && (
          <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary text-[0.65rem] font-semibold text-primary-foreground">
            <span className="sr-only">Comments: </span>
            {t.commentCount}
          </span>
        )}
      </span>
    </li>
  );
}
