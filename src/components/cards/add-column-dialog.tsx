"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { submitKeeping } from "@/lib/submit-keeping";
import { createColumn, type CardState } from "@/server/cards/actions";
import { COLUMN_NAME_MAX } from "@/server/cards/validate";

// The blue "+" after the last column: Basecamp's "Add a new column" dialog (a name; the optional description is left out).
export function AddColumnDialog({
  projectId,
  toolId,
}: {
  projectId: string;
  toolId: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0);
  const [, start] = useTransition();
  const [state, action, pending] = useActionState<CardState, FormData>(
    async (prev, formData) => {
      const result = await createColumn(projectId, toolId, prev, formData);
      if (result.ok) {
        dialog.current?.close();
        router.refresh();
      }
      return result;
    },
    {},
  );
  const [seen, setSeen] = useState<CardState | null>(null);
  const error = state !== seen ? state.error : undefined;

  return (
    <>
      <button
        type="button"
        aria-label="Add a column"
        title="Add a column"
        onClick={() => {
          setRound((n) => n + 1);
          setSeen(state);
          dialog.current?.showModal();
        }}
        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm outline-none transition-[background-color,scale] duration-150 hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:transition-none max-sm:size-11"
      >
        <Plus aria-hidden className="size-5" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Add a column"
        className="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
      >
        <form
          key={round}
          onSubmit={submitKeeping(action, start)}
          className="flex flex-col gap-4"
        >
          <h2 className="display-title text-xl">Add a new column</h2>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Name this column
            <Input
              name="name"
              required
              autoFocus
              maxLength={COLUMN_NAME_MAX}
              autoComplete="off"
              placeholder="e.g. Ready for QA"
              className="h-11 font-normal sm:h-9"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" disabled={pending} className="max-sm:h-11">
              {pending ? "Adding…" : "Add column"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => dialog.current?.close()}
              className="max-sm:h-11"
            >
              Never mind
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
