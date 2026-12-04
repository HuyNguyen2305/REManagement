"use client";

import { Pencil, Pin, PinOff } from "lucide-react";
import Link from "next/link";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDivider, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";

import { DeleteMessage } from "@/components/messages/delete-message";
import { setPinned } from "@/server/messages/actions";

// The "…" on a message page, like Basecamp's: Edit and Pin, a divider, Copy link, then Delete.
// Edit and Delete are for the author and Admins; anyone on the project can pin.
export function MessageMenu({
  projectId,
  toolId,
  messageId,
  pinned,
  canEdit,
}: {
  projectId: string;
  toolId: string;
  messageId: string;
  pinned: boolean;
  canEdit: boolean;
}) {
  const here = `/projects/${projectId}/messages/${toolId}/${messageId}`;
  return (
    <Popover
      label="Message menu"
      trigger={<MenuDots />}
      triggerClassName={MENU_TRIGGER}
      panelClassName={MENU_PANEL}
    >
      {canEdit && (
        <Link href={`${here}?edit=1`} className={MENU_ITEM}>
          <Pencil aria-hidden className="absolute left-3 size-4" />
          Edit message…
        </Link>
      )}
      <form action={setPinned.bind(null, projectId, messageId, !pinned)}>
        <button type="submit" className={MENU_ITEM}>
          {pinned ? (
            <PinOff aria-hidden className="absolute left-3 size-4" />
          ) : (
            <Pin aria-hidden className="absolute left-3 size-4" />
          )}
          {pinned ? "Unpin this message" : "Pin this message"}
        </button>
      </form>
      <MenuDivider />
      <CopyLink />
      {canEdit && (
        <DeleteMessage
          projectId={projectId}
          toolId={toolId}
          messageId={messageId}
        />
      )}
    </Popover>
  );
}
