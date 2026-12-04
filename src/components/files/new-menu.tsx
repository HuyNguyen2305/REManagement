"use client";

import { MENU_ROW } from "@/components/menu-styles";

import { FilePlus, FolderPlus, Plus, Upload } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { DRIVE_KINDS } from "@/lib/links";
import { LinkIcon } from "@/components/links/link-icon";
import { Popover } from "@/components/popover";
import { TOOLBAR_NEW } from "@/components/toolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { startDoc } from "@/server/docs/actions";
import { createFolder, type FolderState } from "@/server/files/folders";

// The links offered under "Or link to files from…", in this order (ids of DRIVE_KINDS; "other" is Google Drive).
const LINK_ORDER = [
  "other",
  "doc",
  "sheet",
  "slide",
  "meet",
  "external",
] as const;

// The blue "+ New…" button: Start a doc, upload files, make a folder with a name field, or link a Google file (Basecamp's "Or link to files from…").
export function NewMenu({
  projectId,
  toolId,
  parentId,
  onUpload,
  defaultOpen,
}: {
  projectId: string;
  toolId: string;
  parentId: string | null;
  onUpload: () => void;
  defaultOpen?: boolean;
}) {
  // Remounting the popover (new key) closes it and clears the field, but only after a folder was made;
  // a rejected name keeps the menu open so its error is seen.
  const [made, setMade] = useState(0);
  const [state, action, pending] = useActionState<FolderState, FormData>(
    async (prev, formData) => {
      const result = await createFolder(
        projectId,
        toolId,
        parentId,
        prev,
        formData,
      );
      if (result.ok) setMade((n) => n + 1);
      return result;
    },
    {},
  );

  return (
    <Popover
      key={made}
      defaultOpen={made === 0 && defaultOpen}
      closeOnSubmit={false}
      label="New"
      trigger={
        <>
          <Plus aria-hidden className="size-4" />
          <span className="text-sm font-semibold">New…</span>
        </>
      }
      triggerClassName={TOOLBAR_NEW}
      panelClassName="left-0 w-72"
    >
      <form action={startDoc.bind(null, projectId, toolId, parentId)}>
        <button type="submit" className={MENU_ROW}>
          <FilePlus aria-hidden className="size-4" />
          Start a new doc
        </button>
      </form>
      <button type="button" data-close onClick={onUpload} className={MENU_ROW}>
        <Upload aria-hidden className="size-4" />
        Upload files
      </button>
      <form action={action} className="mt-2 flex flex-col gap-2 border-t pt-3">
        <label
          htmlFor="new-folder-name"
          className="flex items-center gap-2 px-2 text-sm font-medium"
        >
          <FolderPlus aria-hidden className="size-4" />
          Make a new folder
        </label>
        <Input
          id="new-folder-name"
          name="name"
          required
          maxLength={100}
          autoComplete="off"
          enterKeyHint="done"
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
      <div className="mt-3 border-t pt-2">
        <p className="px-2 pb-1 text-xs text-muted-foreground">
          Or link to files from…
        </p>
        {LINK_ORDER.map((id) => {
          const k = DRIVE_KINDS.find((d) => d.id === id)!;
          return (
            <Link
              key={id}
              href={`/projects/${projectId}/files/${toolId}/link/new?kind=${id}${parentId ? `&in=${parentId}` : ""}`}
              className={MENU_ROW}
            >
              <LinkIcon service={k.service} className="size-5" />
              {k.name}
            </Link>
          );
        })}
      </div>
    </Popover>
  );
}
