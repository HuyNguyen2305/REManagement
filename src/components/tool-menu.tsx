"use client";

import { Link2, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { Popover } from "@/components/popover";

import {
  MENU_ITEM,
  MENU_PANEL,
  MENU_ROW,
  MENU_TRIGGER,
} from "@/components/menu-styles";

// Client files can keep importing the class strings from here; server files must use menu-styles (see there).
export { MENU_ITEM, MENU_PANEL, MENU_ROW, MENU_TRIGGER };

export function MenuDivider() {
  return <hr role="separator" className="my-1 border-t border-border" />;
}

export const MenuDots = () => <MoreHorizontal aria-hidden className="size-5" />;

// A menu item that copies this page's address.
export function CopyLink() {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the address bar still has the link.
    }
  }

  return (
    <button type="button" onClick={copyLink} className={MENU_ITEM}>
      <Link2 aria-hidden className="absolute left-3 size-4" />
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}

// The "…" menu on pages inside a tool (a message, an event): Copy link, then whatever the page adds after it (Delete).
export function ToolMenu({ children }: { children?: React.ReactNode }) {
  return (
    <Popover
      label="Menu"
      trigger={<MenuDots />}
      triggerClassName={MENU_TRIGGER}
      panelClassName={MENU_PANEL}
    >
      <CopyLink />
      {children}
    </Popover>
  );
}
