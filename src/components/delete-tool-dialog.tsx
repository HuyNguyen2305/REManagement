"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteTool } from "@/server/projects/tools";

// Admin only. Deleting a tool is for good, so the red button stays off until the tool's own name is typed.
// Controlled (open/onClose) so a menu or a card can open it from outside its own popover.
export function DeleteToolDialog({
  projectId,
  tool,
  open,
  onClose,
}: {
  projectId: string;
  tool: { id: string; name: string };
  open: boolean;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={dialog}
      aria-label={`Delete ${tool.name}`}
      onClose={() => {
        setTyped("");
        setError("");
        onClose();
      }}
      className="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await deleteTool(projectId, tool.id, typed);
            if (r?.error) setError(r.error); // success redirects, so only errors come back
          });
        }}
        className="flex flex-col gap-4"
      >
        <h2 className="display-title text-xl text-destructive">
          Delete {tool.name} forever?
        </h2>
        <p className="text-sm">
          This permanently deletes <strong>{tool.name}</strong> and everything
          in it, including its files. It cannot be undone. To hide it instead,
          turn it off in Customize tools.
        </p>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Type the tool&apos;s name to confirm
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            placeholder={tool.name}
            className="h-11 font-normal sm:h-9"
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button
            type="submit"
            variant="destructive"
            disabled={pending || !typed.trim()}
            className="max-sm:h-11"
          >
            {pending ? "Deleting…" : "Delete forever"}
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

// The trash icon on a tool card (Admin only), with its dialog.
export function DeleteToolButton({
  projectId,
  tool,
}: {
  projectId: string;
  tool: { id: string; name: string };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label={`Delete ${tool.name}`}
        title="Delete tool…"
        onClick={() => setOpen(true)}
        className="flex size-6 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
      >
        <Trash2 aria-hidden className="size-3.5" />
      </button>
      <DeleteToolDialog
        projectId={projectId}
        tool={tool}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
