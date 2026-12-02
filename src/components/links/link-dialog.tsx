"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { linkService } from "@/lib/links";
import { submitKeeping } from "@/lib/submit-keeping";
import {
  addLink,
  deleteLink,
  updateLink,
  type LinkState,
} from "@/server/links/actions";
import { NAME_MAX, URL_MAX } from "@/server/links/validate";

// Basecamp's link dialog: Link, Title, Save / Never mind. A new link starts with the service's name as its title.
// Editing (a link with an id) also offers Remove, asked twice. goTo: where to go once a new link is saved.
export function LinkDialog({
  projectId,
  service,
  link,
  trigger,
  triggerClassName,
  goTo,
}: {
  projectId: string;
  service: string;
  link?: { id: string; name: string; url: string };
  trigger: React.ReactNode;
  triggerClassName: string;
  goTo?: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const def = linkService(service);
  const [open, setOpen] = useState(0); // a new key each time it opens resets every field
  const [asking, setAsking] = useState(false);
  const [removeError, setRemoveError] = useState("");
  const [, start] = useTransition();
  const [removing, startRemove] = useTransition();
  const [state, action, pending] = useActionState<LinkState, FormData>(
    async (prev, formData) => {
      const result = await (link
        ? updateLink(projectId, link.id, prev, formData)
        : addLink(projectId, service, prev, formData));
      if (result.ok) {
        dialog.current?.close();
        if (goTo) router.push(goTo);
        else router.refresh();
      }
      return result;
    },
    {},
  );
  // The error of a closed attempt is not shown again when the dialog reopens: each result is a new object.
  const [seen, setSeen] = useState<LinkState | null>(null);
  const error = state !== seen ? state.error : undefined;

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => {
          setOpen((n) => n + 1);
          setSeen(state);
          setAsking(false);
          setRemoveError("");
          dialog.current?.showModal();
        }}
      >
        {trigger}
      </button>
      <dialog
        ref={dialog}
        aria-label={link ? "Edit link" : "Add an external link"}
        className="m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
      >
        <form
          key={open}
          onSubmit={submitKeeping(action, start)}
          className="flex flex-col gap-4"
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="display-title text-xl">
              {link ? "Edit link" : "Add an external link"}
            </h2>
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
            Link
            <Input
              name="url"
              type="text"
              inputMode="url"
              required
              autoFocus
              maxLength={URL_MAX}
              autoComplete="off"
              defaultValue={link?.url ?? ""}
              placeholder={`e.g. ${def?.placeholder ?? "https://…"}`}
              className="h-11 font-normal sm:h-9"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            Title
            <Input
              name="name"
              required
              maxLength={NAME_MAX}
              autoComplete="off"
              defaultValue={link?.name ?? def?.name ?? ""}
              className="h-11 font-normal sm:h-9"
            />
          </label>
          {(error || removeError) && (
            <p role="alert" className="text-sm text-destructive">
              {error || removeError}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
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
            {link && !asking && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setAsking(true)}
                className="ml-auto text-destructive max-sm:h-11"
              >
                Remove
              </Button>
            )}
          </div>
          {link && asking && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border p-3 text-sm">
              <span className="mr-auto">Remove this link for good?</span>
              <Button
                type="button"
                variant="destructive"
                disabled={removing}
                onClick={() =>
                  startRemove(async () => {
                    const r = await deleteLink(projectId, link.id);
                    if (r.ok) {
                      dialog.current?.close();
                      router.refresh();
                    } else setRemoveError(r.error ?? "Could not remove.");
                  })
                }
                className="max-sm:h-11"
              >
                Yes, remove
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAsking(false)}
                className="max-sm:h-11"
              >
                Keep it
              </Button>
            </div>
          )}
        </form>
      </dialog>
    </>
  );
}
