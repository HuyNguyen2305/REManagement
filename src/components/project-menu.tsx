"use client";

import { MoreHorizontal, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { Popover } from "@/components/popover";
import { CopyLink } from "@/components/tool-menu";

const ITEM =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9";

// The "…" menu on a project. Customize tools and Copy link for now; settings, leave, trash and delete come with their steps.
export function ProjectMenu({ projectId }: { projectId: string }) {
  return (
    <Popover
      label="Project menu"
      trigger={<MoreHorizontal aria-hidden className="size-5" />}
      triggerClassName="min-w-11 justify-center hover:bg-muted"
      panelClassName="right-0 w-56 origin-top-right p-1"
    >
      <Link href={`/projects/${projectId}/tools`} className={ITEM}>
        <SlidersHorizontal aria-hidden className="size-4" />
        Customize tools
      </Link>
      <CopyLink />
      <Link href={`/projects/${projectId}/trash`} className={ITEM}>
        <Trash2 aria-hidden className="size-4" />
        See items in the trash
      </Link>
    </Popover>
  );
}
