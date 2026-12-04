"use client";

import { X } from "lucide-react";
import Link from "next/link";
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
import { Textarea } from "@/components/ui/textarea";
import { EFFORTS, STATUSES } from "@/lib/roadmap";
import { submitKeeping } from "@/lib/submit-keeping";
import type { RoadmapState } from "@/server/roadmap/actions";
import { DESCRIPTION_MAX, TITLE_MAX } from "@/server/roadmap/validate";

export type ItemValues = {
  title: string;
  description?: string;
  status: string;
  ownerId: string | null;
  startOn: string | null;
  endOn: string | null;
  effort?: string | null;
};

const FIELD =
  "h-11 rounded-lg border border-input bg-transparent px-2.5 text-base font-normal outline-none focus-visible:border-ring sm:h-9 sm:text-sm";

// One dialog for an objective (with a description) and a key result (with an effort): title, status, owner, start and end.
// The page opens it (open) with the values to edit, or none for a new one, and hears when it closes.
export function ItemDialog({
  kind,
  heading,
  action,
  members,
  initial,
  commentsHref,
  open,
  onClose,
}: {
  kind: "objective" | "key result";
  heading: string;
  action: (prev: RoadmapState, formData: FormData) => Promise<RoadmapState>;
  members: { id: string; name: string }[];
  initial?: ItemValues;
  commentsHref?: string; // an objective being edited: its page, where the comments are
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState(0); // a new key resets the fields when it opens
  const [, start] = useTransition();
  const [state, dispatch, pending] = useActionState<RoadmapState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (result.ok) {
        router.refresh();
        dialog.current?.close();
      }
      return result;
    },
    {},
  );
  const [seen, setSeen] = useState<RoadmapState | null>(null);
  const error = state !== seen ? state.error : undefined;

  useEffect(() => {
    const d = dialog.current;
    if (open && d && !d.open) {
      setSeen(state);
      setRound((n) => n + 1);
      d.showModal();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only an opening resets the form
  }, [open]);

  const label = "flex flex-col gap-1 text-sm font-semibold";
  return (
    <dialog
      ref={dialog}
      aria-label={heading}
      onClose={onClose}
      className="m-auto w-[min(32rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <form
        key={round}
        onSubmit={submitKeeping(dispatch, start)}
        className="flex flex-col gap-4"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 className="display-title text-xl">{heading}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="-mt-1 -mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <label className={label}>
          Title
          <Input
            name="title"
            required
            autoFocus
            maxLength={TITLE_MAX}
            autoComplete="off"
            defaultValue={initial?.title}
            placeholder={
              kind === "objective"
                ? "What do we want to achieve?"
                : "How will we know?"
            }
            className="h-11 font-normal sm:h-9"
          />
        </label>
        {kind === "objective" && (
          <label className={label}>
            Description
            <Textarea
              name="description"
              maxLength={DESCRIPTION_MAX}
              defaultValue={initial?.description}
              className="font-normal"
            />
          </label>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={label}>
            Status
            <select
              name="status"
              defaultValue={initial?.status ?? "not_started"}
              className={FIELD}
            >
              {STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Owner
            <select
              name="owner"
              defaultValue={initial?.ownerId ?? ""}
              className={FIELD}
            >
              <option value="">No one yet</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className={label}>
            Starts
            <Input
              type="date"
              name="startOn"
              defaultValue={initial?.startOn ?? ""}
              className="h-11 font-normal sm:h-9"
            />
          </label>
          <label className={label}>
            Ends
            <Input
              type="date"
              name="endOn"
              defaultValue={initial?.endOn ?? ""}
              className="h-11 font-normal sm:h-9"
            />
          </label>
          {kind === "key result" && (
            <label className={label}>
              Effort
              <select
                name="effort"
                defaultValue={initial?.effort ?? ""}
                className={FIELD}
              >
                <option value="">Not set</option>
                {EFFORTS.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending} className="max-sm:h-11">
            {pending ? "Saving…" : "Save"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => dialog.current?.close()}
            className="max-sm:h-11"
          >
            Never mind
          </Button>
          {commentsHref && (
            <Link
              href={commentsHref}
              className="inline-flex items-center px-2 text-sm underline max-sm:min-h-11"
            >
              Open page and comments
            </Link>
          )}
        </div>
      </form>
    </dialog>
  );
}
