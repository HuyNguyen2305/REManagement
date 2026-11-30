"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { foldAccents } from "@/lib/fold-accents";

// "Go, jump, or search": type part of a project name (accents optional), Enter opens the first match.
// shortcut: filters the project list in the browser, fine for a team's handful of projects; move to the server with the real search (step 12).
export function NavSearch({
  projects,
  className,
}: {
  projects: { id: string; name: string }[];
  className?: string;
}) {
  const router = useRouter();
  const listId = useId();
  const [q, setQ] = useState("");
  const term = foldAccents(q.trim());
  const matches = term
    ? projects.filter((p) => foldAccents(p.name).includes(term)).slice(0, 6)
    : [];

  return (
    <div className={className}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (matches[0]) {
            router.push(`/projects/${matches[0].id}`);
            setQ("");
          }
        }}
        className="relative"
      >
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-paper-foreground/60"
        />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQ("")}
          placeholder="Go to a project…"
          aria-label="Go to a project"
          aria-controls={term ? listId : undefined}
          autoComplete="off"
          enterKeyHint="go"
          className="h-11 w-full rounded-md border border-paper-foreground/20 bg-paper shadow-sm pr-3 pl-9 text-base text-paper-foreground outline-none placeholder:text-paper-foreground/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-10 sm:text-sm"
        />
        {term && (
          <ul
            id={listId}
            className="absolute inset-x-0 top-full z-10 mt-2 rounded-lg border border-paper-foreground/15 bg-paper p-1 text-paper-foreground shadow-md"
          >
            {matches.length ? (
              matches.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/projects/${p.id}`}
                    onClick={() => setQ("")}
                    title={p.name}
                    className="block min-h-11 truncate rounded-md px-3 py-2.5 text-sm outline-none hover:bg-paper-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9 sm:py-2"
                  >
                    {p.name}
                  </Link>
                </li>
              ))
            ) : (
              <li className="px-3 py-2.5 text-sm text-paper-foreground/60">
                No project matches
              </li>
            )}
          </ul>
        )}
      </form>
    </div>
  );
}
