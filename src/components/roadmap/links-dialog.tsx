"use client";

import { Check, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  isLinkKind,
  LINK_KINDS,
  LINK_LABEL,
  type LinkKind,
} from "@/lib/roadmap";
import {
  addLink,
  removeLink,
  searchLinkTargets,
} from "@/server/roadmap/actions";
import type { LinkRow } from "@/server/roadmap/queries";

// "Links…" of a key result: what it is linked to (with a remove button), and a picker to link a to-do, card or event.
// The page refreshes after each change, so `links` is always the saved list.
export function LinksDialog({
  projectId,
  keyResult,
  onClose,
}: {
  projectId: string;
  keyResult: { id: string; title: string; links: LinkRow[] } | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<LinkKind>("todo");
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ id: string; title: string }[]>([]);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const open = keyResult !== null;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Search as you type (a short pause first); an old answer never replaces a newer one.
  useEffect(() => {
    if (!open) return;
    let current = true;
    const t = setTimeout(async () => {
      const rows = await searchLinkTargets(projectId, kind, query);
      if (current) setFound(rows);
    }, 200);
    return () => {
      current = false;
      clearTimeout(t);
    };
  }, [open, projectId, kind, query]);

  const run = (job: () => Promise<{ error?: string }>) =>
    start(async () => {
      setError((await job()).error ?? "");
      router.refresh();
    });

  return (
    <dialog
      ref={dialog}
      aria-label={`Links of ${keyResult?.title ?? ""}`}
      onClose={() => {
        setQuery("");
        setError("");
        onClose();
      }}
      className="m-auto w-[min(32rem,calc(100vw-1.5rem))] rounded-2xl border bg-card p-5 text-card-foreground shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="display-title text-xl">Links</h2>
          <p className="mt-1 text-sm break-words text-muted-foreground">
            {keyResult?.title}
          </p>
        </div>
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
          className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        The key result&apos;s progress is how many linked items are done.
      </p>
      <ul className="mt-2 flex flex-col divide-y">
        {keyResult?.links.length === 0 && (
          <li className="py-2 text-sm text-muted-foreground">
            Nothing linked yet.
          </li>
        )}
        {keyResult?.links.map((l) => (
          <li key={l.id} className="flex items-center gap-2 py-1.5 text-sm">
            <span className="w-14 shrink-0 text-xs text-muted-foreground">
              {LINK_LABEL[l.kind]}
            </span>
            <span className="min-w-0 flex-1 break-words">{l.title}</span>
            {l.done && (
              <Check
                aria-label="Done"
                className="size-4 shrink-0 text-green-600"
              />
            )}
            <button
              type="button"
              aria-label={`Unlink ${l.title}`}
              disabled={pending}
              onClick={() => run(() => removeLink(projectId, l.id))}
              className="flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
            >
              <X aria-hidden className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <h3 className="mt-5 text-sm font-semibold">Link something</h3>
      <div className="mt-2 flex gap-2">
        <select
          aria-label="Kind of item"
          value={kind}
          onChange={(e) => {
            if (isLinkKind(e.target.value)) setKind(e.target.value);
          }}
          className="h-11 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm"
        >
          {LINK_KINDS.map((k) => (
            <option key={k} value={k}>
              {LINK_LABEL[k]}
            </option>
          ))}
        </select>
        <Input
          type="search"
          aria-label="Search"
          placeholder="Search by name…"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 min-w-0 flex-1 sm:h-9"
        />
      </div>
      <ul className="mt-2 flex max-h-56 flex-col overflow-y-auto">
        {found.length === 0 && (
          <li className="py-2 text-sm text-muted-foreground">Nothing found.</li>
        )}
        {found.map((f) => (
          <li key={f.id} className="flex items-center gap-2 py-1 text-sm">
            <span className="min-w-0 flex-1 break-words">{f.title}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() =>
                run(() => addLink(projectId, keyResult!.id, kind, f.id))
              }
              className="shrink-0 max-sm:h-11"
            >
              Add
            </Button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </dialog>
  );
}
