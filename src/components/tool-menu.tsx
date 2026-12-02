"use client";

import { MoreHorizontal } from "lucide-react";
import { useState } from "react";
import { Popover } from "@/components/popover";

// The "…" menu in a tool's top bar. Copy link only, like Basecamp's (Move does not apply to us).
export function ToolMenu() {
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
    <Popover
      label="Menu"
      trigger={<MoreHorizontal aria-hidden className="size-5" />}
      triggerClassName="min-w-11 justify-center hover:bg-muted"
      panelClassName="right-0 w-48 p-1"
    >
      <button
        type="button"
        onClick={copyLink}
        className="flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
    </Popover>
  );
}
