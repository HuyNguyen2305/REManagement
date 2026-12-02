"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { RenameForm } from "@/components/files/rename-name";
import { Popover } from "@/components/popover";
import { MENU_ITEM } from "@/components/tool-menu";
import type { ProjectTool } from "@/lib/tools";
import { setToolOn } from "@/server/projects/tools";

// The one "…" menu on a tool's card: open it, add something, rename it, take it off the project.
// Remove only hides the tool (its content is kept; turn it back on in Customize).
export function ToolCardMenu({
  projectId,
  tool,
  href,
}: {
  projectId: string;
  tool: ProjectTool;
  href: string;
}) {
  const [renaming, setRenaming] = useState(false);

  return (
    <Popover
      label={`Menu for ${tool.name}`}
      trigger={<MoreHorizontal aria-hidden className="size-5" />}
      triggerClassName="size-11 min-h-0 justify-center rounded-full text-muted-foreground transition-colors duration-150 hover:bg-foreground/10 hover:text-foreground motion-reduce:transition-none sm:size-9"
      panelClassName="right-0 w-64 p-1"
    >
      {renaming ? (
        <div className="p-2" onSubmit={() => setRenaming(false)}>
          <RenameForm
            kind="tool"
            projectId={projectId}
            id={tool.id}
            name={tool.name}
            onCancel={() => setRenaming(false)}
          />
        </div>
      ) : (
        <>
          <Link href={href} className={MENU_ITEM}>
            Open
          </Link>
          {tool.kind === "files" && (
            <Link href={href} className={MENU_ITEM}>
              Add a file
            </Link>
          )}
          {tool.kind === "messages" && (
            <Link href={`${href}/new`} className={MENU_ITEM}>
              Write a message
            </Link>
          )}
          <button
            type="button"
            onClick={() => setRenaming(true)}
            className={MENU_ITEM}
          >
            Rename
          </button>
          <form action={setToolOn.bind(null, projectId, tool.id, false)}>
            <button type="submit" className={`${MENU_ITEM} text-destructive`}>
              Remove from project
            </button>
          </form>
        </>
      )}
    </Popover>
  );
}
