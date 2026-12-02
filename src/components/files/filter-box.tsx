"use client";

import { useId, useState } from "react";
import { foldAccents } from "@/lib/fold-accents";

// The small "Filter…" box: hides the tiles and rows in `target` whose data-name doesn't contain what you type
// (accents and case ignored). It only toggles `hidden` on the server-rendered items.
// shortcut: works on the DOM, so a router.refresh() while a filter is typed can show hidden items again; fine for a folder's worth of files.
export function FilterBox({
  target,
  label = "Filter files and folders",
}: {
  target: string;
  label?: string;
}) {
  const [shown, setShown] = useState<number | null>(null);
  const status = useId();

  function filter(value: string) {
    const term = foldAccents(value.trim());
    const items = document.querySelectorAll<HTMLElement>(
      `#${target} [data-name]`,
    );
    let hits = 0;
    items.forEach((el) => {
      const match = !term || foldAccents(el.dataset.name ?? "").includes(term);
      el.hidden = !match;
      if (match) hits++;
    });
    setShown(term ? hits : null);
  }

  return (
    <div className="flex items-center gap-2">
      <input
        type="search"
        placeholder="Filter…"
        aria-label={label}
        aria-describedby={status}
        autoComplete="off"
        maxLength={100}
        onChange={(e) => filter(e.target.value)}
        className="h-9 w-32 rounded-lg border border-input bg-card px-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring max-sm:h-11 sm:w-40 sm:text-sm"
      />
      <p
        id={status}
        role="status"
        className={shown === 0 ? "text-sm text-muted-foreground" : "sr-only"}
      >
        {shown === null ? "" : shown === 0 ? "No matches" : `${shown} shown`}
      </p>
    </div>
  );
}
