"use client";

import { FolderPlus } from "lucide-react";
import { useActionState } from "react";
import { Popover } from "@/components/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createFolder, type FolderState } from "@/server/files/folders";

// "+ New folder": one name field in a popover.
export function NewFolderForm({
  projectId,
  parentId,
}: {
  projectId: string;
  parentId: string | null;
}) {
  const [state, action, pending] = useActionState<FolderState, FormData>(
    createFolder.bind(null, projectId, parentId),
    {},
  );

  return (
    <Popover
      label="New folder"
      trigger={
        <>
          <FolderPlus aria-hidden className="size-4" />
          <span className="text-sm font-semibold">New folder</span>
        </>
      }
      triggerClassName="h-9 rounded-lg border-2 border-foreground/70 bg-card px-3.5 shadow-sm hover:bg-muted max-sm:h-11"
      panelClassName="left-0 w-72"
    >
      <form action={action} className="flex flex-col gap-2">
        <Input
          name="name"
          required
          maxLength={100}
          autoComplete="off"
          enterKeyHint="done"
          aria-label="Folder name"
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "folder-error" : undefined}
          placeholder="Folder name"
          className="h-11 sm:h-9"
        />
        {state.error && (
          <p
            id="folder-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {state.error}
          </p>
        )}
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          Create
        </Button>
      </form>
    </Popover>
  );
}
