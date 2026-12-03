"use client";

import { Link2, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ToolIcon } from "@/components/tool-icon";
import type { ToolKind } from "@/lib/tools";
import { addTool } from "@/server/projects/tools";

// Like Basecamp's "+": a small dashed tile that, when clicked, turns into a card-sized square listing the tools you can add.
export function AddToolTile({
  projectId,
  tools,
}: {
  projectId: string;
  tools: { id: ToolKind; name: string; description: string }[];
}) {
  const [open, setOpen] = useState(false);
  const square = useRef<HTMLDivElement>(null);
  const tile = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      const outside =
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !square.current?.contains(e.target as Node);
      if (!outside) return;
      setOpen(false);
      // The tile comes back on the next render; give keyboard users their place back.
      if (e instanceof KeyboardEvent)
        requestAnimationFrame(() => tile.current?.focus());
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!open)
    return (
      <button
        ref={tile}
        type="button"
        aria-label="Add a tool"
        aria-expanded={false}
        onClick={() => setOpen(true)}
        className="flex size-12 items-center justify-center rounded-lg border border-dashed border-foreground/50 text-foreground/70 outline-none transition-[background-color,scale] duration-150 ease-out hover:border-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 motion-reduce:transition-none"
      >
        <Plus aria-hidden className="size-6" />
      </button>
    );

  return (
    <div
      ref={square}
      role="group"
      aria-label="Add a tool"
      className="flex aspect-square flex-col overflow-hidden rounded-xl border bg-card p-3"
    >
      <h2 className="display-title px-1 pb-2 text-sm text-primary uppercase">
        Add a tool
      </h2>
      <ul className="min-h-0 flex-1 overflow-y-auto">
        {tools.map((t, i) => (
          <li key={t.id}>
            <form
              action={addTool.bind(null, projectId, t.id)}
              onSubmit={() => setOpen(false)}
            >
              <button
                type="submit"
                autoFocus={i === 0}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
                  <ToolIcon id={t.id} className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold">{t.name}</span>
                  <span className="block text-sm leading-snug text-muted-foreground">
                    {t.description}
                  </span>
                </span>
              </button>
            </form>
          </li>
        ))}
        {/* Not a tool: a link on the External links row, so it goes to the service page instead of adding a card. */}
        <li>
          <Link
            href={`/projects/${projectId}/links/new`}
            className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
              <Link2 aria-hidden className="size-4" />
            </span>
            <span className="min-w-0">
              <span className="block font-semibold">External link</span>
              <span className="block text-sm leading-snug text-muted-foreground">
                Link directly to other products
              </span>
            </span>
          </Link>
        </li>
      </ul>
      <hr className="my-1" />
      <Link
        href={`/projects/${projectId}/tools`}
        className="flex min-h-11 items-center gap-3 rounded-lg px-1 py-1.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground text-background">
          <Settings aria-hidden className="size-4" />
        </span>
        <span className="font-semibold">Customize tools</span>
      </Link>
    </div>
  );
}
