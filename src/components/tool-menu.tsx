"use client";

import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { Popover } from "@/components/popover";

export const MENU_ITEM =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9";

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
      {copied ? "Link copied" : "Copy link"}
    </button>
  );
}

// The "…" menu in a tool's top bar: Copy link, then whatever the page adds (Delete on an event). Move does not apply to us.
export function ToolMenu({ children }: { children?: React.ReactNode }) {
  return (
    <Popover
      label="Menu"
      trigger={<MoreHorizontal aria-hidden className="size-5" />}
      triggerClassName="min-w-11 justify-center hover:bg-muted"
      panelClassName="right-0 w-56 p-1"
    >
      <CopyLink />
      {children}
    </Popover>
  );
}
