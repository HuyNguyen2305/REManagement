"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createCard, type CardState } from "@/server/cards/actions";
import { CARD_TITLE_MAX } from "@/server/cards/validate";

// Basecamp's "Add a new card to <column>" dialog: the column to add to, a title, "Save card", "Save and add another".
// Assignee, due date, subtasks and notes come with the full Card Table step. The board opens it (open) and hears when it closes.
export function AddCardDialog({
  projectId,
  toolId,
  columns,
  open,
  columnId,
  onClose,
}: {
  projectId: string;
  toolId: string;
  columns: { id: string; name: string }[];
  open: boolean;
  columnId: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLInputElement>(null);
  const [round, setRound] = useState(0); // a new key resets the fields for "add another"
  const again = useRef(false); // a ref: the action reads it in the same tick the submit button sets it
  const form = useRef<HTMLFormElement>(null);
  const [, start] = useTransition();
  const [state, action, pending] = useActionState<CardState, FormData>(
    async (prev, formData) => {
      const result = await createCard(projectId, toolId, prev, formData);
      if (result.ok) {
        router.refresh();
        if (again.current) {
          form.current?.reset();
          title.current?.focus();
        } else dialog.current?.close();
      }
      return result;
    },
    {},
  );
  const [seen, setSeen] = useState<CardState | null>(null);
  const error = state !== seen ? state.error : undefined;

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) {
      setSeen(state);
      setRound((n) => n + 1);
      d.showModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only an opening (open turning true) resets the form
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label="Add a card"
      onClose={onClose}
      className="m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <form
        ref={form}
        key={round}
        onSubmit={(e) => {
          e.preventDefault();
          const submitter = (e.nativeEvent as SubmitEvent).submitter;
          again.current =
            (submitter as HTMLButtonElement | null)?.name === "again";
          const formData = new FormData(e.currentTarget);
          start(() => action(formData));
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="display-title text-xl">Add a card</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Column
          <select
            name="column"
            defaultValue={columnId}
            className="h-11 rounded-lg border border-input bg-transparent px-2.5 text-base font-normal outline-none focus-visible:border-ring sm:h-9 sm:text-sm"
          >
            {columns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Title
          <Input
            ref={title}
            name="title"
            required
            autoFocus
            maxLength={CARD_TITLE_MAX}
            autoComplete="off"
            placeholder="Type a card title…"
            className="h-11 font-normal sm:h-9"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending} className="max-sm:h-11">
            {pending ? "Saving…" : "Save card"}
          </Button>
          <Button
            type="submit"
            name="again"
            value="1"
            variant="outline"
            disabled={pending}
            className="max-sm:h-11"
          >
            Save and add another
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
  );
}
