"use client";

import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { TodoState } from "@/server/todos/actions";
import { NOTES_MAX, TITLE_MAX } from "@/server/todos/validate";

export type TodoFormValues = {
  title: string;
  notes: string;
  dueOn: string | null;
  assigneeIds: string[];
};

// One form for adding and editing a to-do: title, who it is for (tick people), due date, notes.
export function TodoForm({
  members,
  action,
  initial,
  submitLabel,
  onDone,
  onCancel,
}: {
  members: { id: string; name: string }[];
  action: (prev: TodoState, formData: FormData) => Promise<TodoState>;
  initial?: TodoFormValues;
  submitLabel: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const uid = useId(); // several forms can be open at once, so ids must be unique
  const [state, formAction, pending] = useActionState<TodoState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (result.ok) onDone();
      return result;
    },
    {},
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-title`}>Title</Label>
        <Input
          id={`${uid}-title`}
          name="title"
          required
          autoFocus
          maxLength={TITLE_MAX}
          autoComplete="off"
          defaultValue={initial?.title}
          aria-invalid={!!state.error}
          aria-describedby={state.error ? `${uid}-error` : undefined}
          className="h-11 sm:h-9"
        />
      </div>

      {members.length > 0 && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium">Assigned to</legend>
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
        </fieldset>
      )}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-due`}>Due on</Label>
        <Input
          id={`${uid}-due`}
          name="dueOn"
          type="date"
          defaultValue={initial?.dueOn ?? ""}
          className="h-11 w-fit sm:h-9"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${uid}-notes`}>Notes</Label>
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
          className="text-sm text-destructive"
        >
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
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
