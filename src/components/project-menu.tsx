"use client";

import { SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDivider, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";

// The "…" menu on a project, built from the same parts as the tool and message menus: Customize tools and the trash,
// a divider, Copy link. Settings, leave and delete come with their steps.
export function ProjectMenu({ projectId }: { projectId: string }) {
  return (
    <Popover
      label="Project menu"
      trigger={<MenuDots />}
      triggerClassName={MENU_TRIGGER}
      panelClassName={MENU_PANEL}
    >
      <Link href={`/projects/${projectId}/tools`} className={MENU_ITEM}>
        <SlidersHorizontal aria-hidden className="absolute left-3 size-4" />
        Customize tools…
      </Link>
      <Link href={`/projects/${projectId}/trash`} className={MENU_ITEM}>
        <Trash2 aria-hidden className="absolute left-3 size-4" />
        Trash
      </Link>
      <MenuDivider />
      <CopyLink />
    </Popover>
  );
}
