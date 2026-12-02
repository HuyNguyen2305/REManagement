"use client";

import Link from "next/link";
import { useState } from "react";
import { RenameForm } from "@/components/files/rename-name";
import { Popover } from "@/components/popover";
import {
  CopyLink,
  MENU_ITEM,
  MENU_PANEL,
  MENU_TRIGGER,
  MenuDivider,
  MenuDots,
} from "@/components/tool-menu";
import { removeToolAndLeave } from "@/server/projects/tools";

// The "…" in the top bar of a tool's page, laid out like Basecamp's: the tool's own items, then the tool's settings,
// a divider, Copy link. Rename opens its form inside the menu. Remove only hides the tool (its content is kept).
export function ToolPageMenu({
  projectId,
  tool,
  children,
}: {
  projectId: string;
  tool: { id: string; name: string };
  children?: React.ReactNode;
}) {
  const [renaming, setRenaming] = useState(false);

  return (
    <Popover
      label={`Menu for ${tool.name}`}
      trigger={<MenuDots />}
      triggerClassName={MENU_TRIGGER}
      panelClassName={MENU_PANEL}
    >
      {renaming ? (
        <div className="p-1.5" onSubmit={() => setRenaming(false)}>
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
          {children}
          <button
            type="button"
            onClick={() => setRenaming(true)}
            className={MENU_ITEM}
          >
            Rename this tool…
          </button>
          <Link href={`/projects/${projectId}/tools`} className={MENU_ITEM}>
            Customize tools…
          </Link>
          <form action={removeToolAndLeave.bind(null, projectId, tool.id)}>
            <button type="submit" className={MENU_ITEM}>
              Remove from project
            </button>
          </form>
          <MenuDivider />
          <CopyLink />
        </>
      )}
    </Popover>
  );
}
