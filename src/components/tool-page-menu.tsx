"use client";

import Link from "next/link";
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

// The "…" in the top bar of a tool's page, laid out like Basecamp's: the tool's own items, then its settings, a divider,
// Copy link. Renaming is done on the tool's name itself (click it). Remove only hides the tool (its content is kept).
export function ToolPageMenu({
  projectId,
  tool,
  children,
}: {
  projectId: string;
  tool: { id: string; name: string };
  children?: React.ReactNode;
}) {
  return (
    <Popover
      label={`Menu for ${tool.name}`}
      trigger={<MenuDots />}
      triggerClassName={MENU_TRIGGER}
      panelClassName={MENU_PANEL}
    >
      {children}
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
    </Popover>
  );
}
