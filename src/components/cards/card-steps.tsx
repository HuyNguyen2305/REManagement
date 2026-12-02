"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDue, shortName } from "@/lib/format";
import { submitKeeping } from "@/lib/submit-keeping";
import { cn } from "@/lib/utils";
import {
  addStep,
  deleteStep,
  setStepDone,
  updateStep,
  type CardState,
} from "@/server/cards/actions";
import { STEP_TITLE_MAX } from "@/server/cards/validate";

type Step = {
  id: string;
  title: string;
  dueOn: string | null;
  completedAt: Date | null;
  assigneeId: string | null;
  assigneeName: string | null;
};
type Member = { id: string; name: string };

// Add a subtask, or edit one (initial): a description, one optional person, an optional day.
function StepForm({
  members,
  initial,
  submit,
  submitLabel,
  onDone,
}: {
  members: Member[];
  initial?: Step;
  submit: (prev: CardState, formData: FormData) => Promise<CardState>;
  submitLabel: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const [, start] = useTransition();
  const [state, action, pending] = useActionState<CardState, FormData>(
    async (prev, formData) => {
      const result = await submit(prev, formData);
      if (result.ok) {
        router.refresh();
        onDone();
      }
      return result;
    },
    {},
  );
  return (
    <form
      onSubmit={submitKeeping(action, start)}
      className="flex flex-col gap-2 rounded-lg border bg-card p-3"
    >
      <Input
        name="title"
        required
        autoFocus
        maxLength={STEP_TITLE_MAX}
        autoComplete="off"
        aria-label="Describe this subtask"
        placeholder="Describe this subtask…"
        defaultValue={initial?.title}
        className="h-11 sm:h-9"
      />
      <div className="flex flex-wrap items-center gap-2">
        <select
          name="assignee"
          aria-label="Assigned to"
          defaultValue={initial?.assigneeId ?? ""}
          className="h-11 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm"
        >
          <option value="">Assigned to…</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <Input
          type="date"
          name="dueOn"
          aria-label="Due date"
          defaultValue={initial?.dueOn ?? ""}
          className="h-11 w-fit sm:h-9"
        />
      </div>
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          type="submit"
          size="sm"
          disabled={pending}
          className="max-sm:h-11"
        >
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onDone}
          className="max-sm:h-11"
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}

function StepRow({
  projectId,
  step,
  members,
}: {
  projectId: string;
  step: Step;
  members: Member[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const done = !!step.completedAt;

  if (editing)
    return (
      <li>
        <StepForm
          members={members}
          initial={step}
          submit={(prev, formData) =>
            updateStep(projectId, step.id, prev, formData)
          }
          submitLabel="Save"
          onDone={() => setEditing(false)}
        />
      </li>
    );

  return (
    <li className="flex items-start gap-2 py-1">
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={step.title}
        disabled={pending}
        onClick={() =>
          start(async () => {
            await setStepDone(projectId, step.id, !done);
            router.refresh();
          })
        }
        className="-m-3 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      >
        <span
          className={cn(
            "flex size-5 items-center justify-center rounded-full border-2 transition-colors duration-150 motion-reduce:transition-none",
            done
              ? "border-emerald-600 bg-emerald-600 text-white"
              : "border-foreground/50 hover:border-foreground",
          )}
        >
          {done && <Check aria-hidden className="size-3" strokeWidth={3} />}
        </span>
      </button>
      <div className="ml-2 min-w-0 flex-1">
        <p
          className={cn(
            "text-sm break-words",
            done && "text-muted-foreground line-through",
          )}
        >
          {step.title}
        </p>
        {(step.assigneeName || step.dueOn) && (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
            {step.assigneeName && (
              <span className="inline-flex items-center gap-1">
                <Avatar
                  name={step.assigneeName}
                  className="size-4 text-[0.5rem]"
                />
                {shortName(step.assigneeName)}
              </span>
            )}
            {step.dueOn && <span>Due {formatDue(step.dueOn)}</span>}
          </p>
        )}
      </div>
      {asking ? (
        <span className="flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await deleteStep(projectId, step.id);
                router.refresh();
              })
            }
            className="max-sm:h-11"
          >
            Yes, delete
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setAsking(false)}
            className="max-sm:h-11"
          >
            Never mind
          </Button>
        </span>
      ) : (
        <span className="flex items-center">
          <button
            type="button"
            aria-label={`Edit ${step.title}`}
            onClick={() => setEditing(true)}
            className="flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
          >
            <Pencil aria-hidden className="size-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${step.title}`}
            onClick={() => setAsking(true)}
            className="flex size-9 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        </span>
      )}
    </li>
  );
}

// The subtasks of a card: tick them, edit, delete, add. Deleting is for good until the trash comes in step 22.
export function CardSteps({
  projectId,
  cardId,
  steps,
  members,
}: {
  projectId: string;
  cardId: string;
  steps: Step[];
  members: Member[];
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      {steps.length > 0 && (
        <ul className="flex flex-col">
          {steps.map((s) => (
            <StepRow
              key={s.id}
              projectId={projectId}
              step={s}
              members={members}
            />
          ))}
        </ul>
      )}
      {adding ? (
        <StepForm
          members={members}
          submit={(prev, formData) =>
            addStep(projectId, cardId, prev, formData)
          }
          submitLabel="Add subtask"
          onDone={() => setAdding(false)}
        />
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setAdding(true)}
          className="mt-2 max-sm:h-11"
        >
          Add a subtask
        </Button>
      )}
    </div>
  );
}
