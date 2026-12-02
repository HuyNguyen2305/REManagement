"use client";

import { useRouter } from "next/navigation";
import { useActionState, useId, useState, useTransition } from "react";
import { RichEditor } from "@/components/messages/rich-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { submitKeeping } from "@/lib/submit-keeping";
import { CARD_TITLE_MAX } from "@/server/cards/validate";
import { updateCard, type CardState } from "@/server/cards/actions";

// Edit a card in place, like Basecamp's Edit mode: title, who it is for (tick people), due day, rich notes.
export function CardForm({
  projectId,
  cardId,
  members,
  initial,
  cancelHref,
}: {
  projectId: string;
  cardId: string;
  members: { id: string; name: string }[];
  initial: {
    title: string;
    notes: string;
    dueOn: string | null;
    assigneeIds: string[];
  };
  cancelHref: string;
}) {
  const uid = useId();
  const router = useRouter();
  const [notes, setNotes] = useState(initial.notes);
  const [, start] = useTransition();
  const [hasDue, setHasDue] = useState(!!initial.dueOn);
  const [state, action, pending] = useActionState<CardState, FormData>(
    async (prev, formData) => {
      const result = await updateCard(projectId, cardId, prev, formData);
      if (result.ok) router.push(cancelHref);
      return result;
    },
    {},
  );

  const row = "flex flex-col gap-1.5";
  const label = "text-sm font-medium";

  return (
    <form
      onSubmit={submitKeeping(action, start)}
      className="mt-8 flex flex-col gap-5"
    >
      <div className={row}>
        <label htmlFor={`${uid}-title`} className={label}>
          Title
        </label>
        <Input
          id={`${uid}-title`}
          name="title"
          required
          autoFocus
          maxLength={CARD_TITLE_MAX}
          autoComplete="off"
          defaultValue={initial.title}
          aria-invalid={!!state.error}
          className="h-12 text-lg font-semibold"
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
                  defaultChecked={initial.assigneeIds.includes(m.id)}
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
              defaultValue={initial.dueOn ?? ""}
              onFocus={() => setHasDue(true)}
              onChange={() => setHasDue(true)}
              className="h-11 w-fit sm:h-9"
            />
          </div>
        </div>
      </div>

      <div className={row}>
        <span className={label}>Notes</span>
        <RichEditor label="Notes" initial={initial.notes} onChange={setNotes} />
        <input type="hidden" name="notes" value={notes} />
      </div>

      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(cancelHref)}
          className="max-sm:h-11"
        >
          Never mind
        </Button>
      </div>
    </form>
  );
}
