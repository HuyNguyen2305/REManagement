"use client";

import { MoreHorizontal, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Popover } from "@/components/popover";

const ITEM =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9";

// The "…" menu on a project. Customize tools and Copy link for now; settings, leave, trash and delete come with their steps.
export function ProjectMenu({ projectId }: { projectId: string }) {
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
      label="Project menu"
      trigger={<MoreHorizontal aria-hidden className="size-5" />}
      triggerClassName="min-w-11 justify-center hover:bg-muted"
      panelClassName="right-0 w-56 p-1"
    >
      <Link href={`/projects/${projectId}/tools`} className={ITEM}>
        <SlidersHorizontal aria-hidden className="size-4" />
        Customize tools
      </Link>
      <button type="button" onClick={copyLink} className={ITEM}>
        {copied ? "Link copied" : "Copy link"}
      </button>
      <Link href={`/projects/${projectId}/trash`} className={ITEM}>
        <Trash2 aria-hidden className="size-4" />
        See items in the trash
      </Link>
    </Popover>
  );
}
