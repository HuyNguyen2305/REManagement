"use client";

import { useActionState, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { TodoState } from "@/server/todos/actions";
import { NOTES_MAX, TITLE_MAX } from "@/server/todos/validate";

export type TodoFormValues = {
  title: string;
  notes: string;
  dueOn: string | null;
  assigneeIds: string[];
};

// One form for adding and editing a to-do: title, who it is for (tick people), due date, notes.
// "stacked" (labels above fields) is the small add form under a list; "rows" (bold labels in a left column,
// the title as the big heading) is the to-do page's in-place edit, like Basecamp's.
export function TodoForm({
  members,
  action,
  initial,
  submitLabel,
  variant = "stacked",
  formId,
  onDone,
  onCancel,
}: {
  members: { id: string; name: string }[];
  action: (prev: TodoState, formData: FormData) => Promise<TodoState>;
  initial?: TodoFormValues;
  submitLabel: string;
  variant?: "stacked" | "rows";
  formId?: string; // lets a Save button elsewhere on the page (the top bar) submit this form
  onDone: () => void;
  onCancel: () => void;
}) {
  const uid = useId(); // several forms can be open at once, so ids must be unique
  const rows = variant === "rows";
  const [hasDue, setHasDue] = useState(!!initial?.dueOn);
  const [state, formAction, pending] = useActionState<TodoState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (result.ok) onDone();
      return result;
    },
    {},
  );

  const row = rows
    ? "grid gap-1.5 sm:grid-cols-[7rem_1fr] sm:items-start sm:gap-x-4"
    : "flex flex-col gap-1.5";
  const label = rows
    ? "text-sm font-semibold sm:pt-2 sm:text-right sm:text-base"
    : "text-sm font-medium";
  const indent = rows && "sm:pl-[calc(7rem+1rem)]";

  return (
    <form
      id={formId}
      action={formAction}
      className={cn("flex flex-col", rows ? "gap-5" : "gap-4")}
    >
      <div className={rows ? undefined : row}>
        {!rows && (
          <label htmlFor={`${uid}-title`} className={label}>
            Title
          </label>
        )}
        <Input
          id={`${uid}-title`}
          name="title"
          required
          autoFocus
          maxLength={TITLE_MAX}
          autoComplete="off"
          aria-label="Title"
          defaultValue={initial?.title}
          aria-invalid={!!state.error}
          aria-describedby={state.error ? `${uid}-error` : undefined}
          onFocus={rows ? (e) => e.currentTarget.select() : undefined}
          className={
            rows
              ? "h-auto rounded-lg px-2 py-1 text-2xl font-bold sm:text-4xl md:text-4xl"
              : "h-11 sm:h-9"
          }
        />
      </div>

      {members.length > 0 && (
        <div role="group" aria-labelledby={`${uid}-who`} className={row}>
          <span id={`${uid}-who`} className={label}>
            Assigned to
          </span>
          <div className="flex flex-wrap gap-2">
            {members.map((m) => (
              <label key={m.id} className="cursor-pointer">
                <input
                  type="checkbox"
                  name="assignee"
                  value={m.id}
                  defaultChecked={initial?.assigneeIds.includes(m.id)}
                  className="peer sr-only"
                />
                <span className="flex min-h-11 items-center rounded-full border border-input bg-card px-3 text-sm transition-colors peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 sm:min-h-9">
                  {m.name}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      <div role="radiogroup" aria-labelledby={`${uid}-due`} className={row}>
        <span id={`${uid}-due`} className={label}>
          Due on
        </span>
        <div className="flex flex-col gap-1">
          <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
            <input
              type="radio"
              name={`${uid}-dueMode`}
              checked={!hasDue}
              onChange={() => setHasDue(false)}
              className="size-4 accent-primary"
            />
            No due date
          </label>
          <div className="flex min-h-11 items-center gap-2 sm:min-h-9">
            <input
              type="radio"
              name={`${uid}-dueMode`}
              aria-label="Due on a date"
              checked={hasDue}
              onChange={() => setHasDue(true)}
              className="size-4 accent-primary"
            />
            {/* Not sent when "No due date" is picked, so the date is cleared. */}
            <Input
              type="date"
              name={hasDue ? "dueOn" : undefined}
              aria-label="Due date"
              defaultValue={initial?.dueOn ?? ""}
              onFocus={() => setHasDue(true)}
              onChange={() => setHasDue(true)}
              className="h-11 w-fit sm:h-9"
            />
          </div>
        </div>
      </div>

      <div className={row}>
        <label htmlFor={`${uid}-notes`} className={label}>
          Notes
        </label>
        <Textarea
          id={`${uid}-notes`}
          name="notes"
          maxLength={NOTES_MAX}
          defaultValue={initial?.notes}
        />
      </div>

      {state.error && (
        <p
          id={`${uid}-error`}
          role="alert"
          className={cn("text-sm text-destructive", indent)}
        >
          {state.error}
        </p>
      )}
      <div className={cn("flex flex-wrap gap-2", indent)}>
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          className="max-sm:h-11"
        >
          Never mind
        </Button>
      </div>
    </form>
  );
}
