"use client";

import Link from "next/link";
import { useState } from "react";
import { DeleteToolDialog } from "@/components/delete-tool-dialog";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDivider, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";

// The "…" in the top bar of a tool's page, laid out like Basecamp's: the tool's settings, a divider, Copy link. Renaming is done on the tool's name itself (click it). "Delete tool…" is Admin only.
export function ToolPageMenuClient({
  projectId,
  tool,
  isAdmin,
}: {
  projectId: string;
  tool: { id: string; name: string };
  isAdmin: boolean;
}) {
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      <Popover
        label={`Menu for ${tool.name}`}
        trigger={<MenuDots />}
        triggerClassName={MENU_TRIGGER}
        panelClassName={MENU_PANEL}
      >
        <Link href={`/projects/${projectId}/tools`} className={MENU_ITEM}>
          Customize tools…
        </Link>
        {isAdmin && (
          <button
            type="button"
            data-close
            onClick={() => setDeleting(true)}
            className={`${MENU_ITEM} text-destructive`}
          >
            Delete tool…
          </button>
        )}
        <MenuDivider />
        <CopyLink />
      </Popover>
      {isAdmin && (
        <DeleteToolDialog
          projectId={projectId}
          tool={tool}
          open={deleting}
          onClose={() => setDeleting(false)}
        />
      )}
    </>
  );
}
