"use client";

import { FolderPlus, Pencil } from "lucide-react";
import { useActionState } from "react";
import { Popover } from "@/components/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createFolder,
  renameFolder,
  type FolderState,
} from "@/server/files/folders";

// One name field in a popover. Make mode ("+ New folder") or rename mode (pencil on a folder row).
export function FolderForm(
  props:
    | { mode: "create"; projectId: string; parentId: string | null }
    | {
        mode: "rename";
        projectId: string;
        folderId: string;
        currentName: string;
      },
) {
  const create = props.mode === "create";
  const [state, action, pending] = useActionState<FolderState, FormData>(
    create
      ? createFolder.bind(null, props.projectId, props.parentId)
      : renameFolder.bind(null, props.projectId, props.folderId),
    {},
  );
  return (
    <Popover
      label={create ? "New folder" : "Rename folder"}
      trigger={
        create ? (
          <>
            <FolderPlus aria-hidden className="size-4" />
            <span className="text-sm font-semibold">New folder</span>
          </>
        ) : (
          <Pencil aria-hidden className="size-4" />
        )
      }
      triggerClassName={
        create
          ? "h-9 rounded-lg border-2 border-foreground/70 bg-card px-3.5 shadow-sm hover:bg-muted max-sm:h-11"
          : "size-11 justify-center rounded-full hover:bg-muted sm:size-9"
      }
      panelClassName={create ? "left-0 w-72" : "right-0 w-72"}
    >
      <form action={action} className="flex flex-col gap-2">
        <Input
          name="name"
          required
          maxLength={100}
          autoComplete="off"
          enterKeyHint="done"
          defaultValue={create ? "" : props.currentName}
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
          {create ? "Create" : "Save"}
        </Button>
      </form>
    </Popover>
  );
}
