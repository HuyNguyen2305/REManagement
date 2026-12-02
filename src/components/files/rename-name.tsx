"use client";

import { useActionState } from "react";
import { Popover } from "@/components/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { renameFile } from "@/server/files/actions";
import { renameFolder } from "@/server/files/folders";
import { renameTool } from "@/server/projects/tools";
import { cn } from "@/lib/utils";

const ACTIONS = { folder: renameFolder, file: renameFile, tool: renameTool };
const MAX = { folder: 100, file: 200, tool: 40 };

// The rename field with Save and Never mind. "Never mind" calls onCancel, or closes the dropdown it sits in.
export function RenameForm({
  kind,
  projectId,
  id,
  name,
  onCancel,
}: {
  kind: "folder" | "file" | "tool";
  projectId: string;
  id: string;
  name: string;
  onCancel?: () => void;
}) {
  const [state, action, pending] = useActionState(
    ACTIONS[kind].bind(null, projectId, id),
    {} as { error?: string; ok?: boolean },
  );

  return (
    <form action={action} className="flex flex-col gap-2">
      <Input
        name="name"
        required
        maxLength={MAX[kind]}
        autoComplete="off"
        enterKeyHint="done"
        defaultValue={name}
        aria-label="Name"
        aria-invalid={!!state.error}
        aria-describedby={state.error ? `rename-error-${id}` : undefined}
        className="h-11 sm:h-9"
      />
      {state.error && (
        <p
          id={`rename-error-${id}`}
          role="alert"
          className="text-sm text-destructive"
        >
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          Save
        </Button>
        <Button
          type="button"
          variant="outline"
          className="max-sm:h-11"
          onClick={(e) => {
            if (onCancel) return onCancel();
            const details = e.currentTarget.closest("details");
            if (details) details.open = false;
          }}
        >
          Never mind
        </Button>
      </div>
    </form>
  );
}

// The name on a panel (folder or file) is a button: it opens a small dropdown with a text field, Save and Never mind.
// Sits above the panel's own "open" link (relative z-10), and lifts above later rows while open.
export function RenameName({
  kind,
  projectId,
  id,
  name,
  className,
  children,
}: {
  kind: "folder" | "file" | "tool";
  projectId: string;
  id: string;
  name: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="relative z-10 w-fit max-w-full min-w-0 has-[details[open]]:z-30">
      <Popover
        label={`Rename ${name}`}
        trigger={<span className="truncate">{children ?? name}</span>}
        triggerClassName={cn(
          "min-h-0 min-w-0 rounded-md py-1 hover:underline hover:underline-offset-4",
          className,
        )}
        panelClassName="left-0 w-72"
      >
        <RenameForm kind={kind} projectId={projectId} id={id} name={name} />
      </Popover>
    </div>
  );
}
