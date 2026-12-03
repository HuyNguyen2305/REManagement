"use client";

import { useState } from "react";
import { DeleteToolDialog } from "@/components/delete-tool-dialog";

// "Delete…" on a row of Customize tools (Admin only): works for tools that are switched off too.
export function DeleteToolLink({
  projectId,
  tool,
}: {
  projectId: string;
  tool: { id: string; name: string };
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Delete ${tool.name}`}
        className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm text-destructive outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
      >
        Delete…
      </button>
      <DeleteToolDialog
        projectId={projectId}
        tool={tool}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
