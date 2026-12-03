"use client";

import { Link2, MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { Popover } from "@/components/popover";

// Menu rows, like Basecamp's: text indented so an icon can sit in the left margin; items that open something end in "…".
export const MENU_ITEM =
  "relative flex min-h-11 w-full items-center rounded-md py-2 pr-3 pl-9 text-left text-sm transition-colors duration-100 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none sm:min-h-9";

// The same item for menus whose rows carry their own icon (no gutter on the left).
export const MENU_ROW =
  "flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm transition-colors duration-100 outline-none hover:bg-muted focus-visible:bg-muted motion-reduce:transition-none sm:min-h-9";

export function MenuDivider() {
  return <hr role="separator" className="my-1 border-t border-border" />;
}

// The "…" button of a tool page: greys while its menu is open.
export const MENU_TRIGGER =
  "min-w-11 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted group-open/pop:text-foreground";
export const MENU_PANEL = "right-0 w-60 origin-top-right p-1.5";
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
