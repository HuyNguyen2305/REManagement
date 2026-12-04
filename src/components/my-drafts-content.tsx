"use client";

import { FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { formatDay, formatTime } from "@/lib/format";
import { deleteDraft } from "@/server/docs/actions";
import type { listMyDrafts } from "@/server/files/queries";

type Draft = Awaited<ReturnType<typeof listMyDrafts>>[number];

// My Drafts: my own unposted docs across projects. Click one to carry on writing; the bin deletes it for good (after
// "Delete"). Deleting is the editor's own "Delete draft", so only the author can.
export function MyDraftsContent({ drafts }: { drafts: Draft[] }) {
  const [rows, setRows] = useState(drafts);
  const [asking, setAsking] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  const remove = (d: Draft) =>
    start(async () => {
      try {
        await deleteDraft(d.projectId, d.id);
        setRows((all) => all.filter((x) => x.id !== d.id));
        setAsking(null);
        setError("");
      } catch {
        // e.g. you were removed from the project while this was open
        setError("Could not delete that draft. Close this and try again.");
        setAsking(null);
      }
    });
  return (
    <>
      <h1 className="display-title pt-10 text-2xl sm:text-3xl">My Drafts</h1>
      <div className="mt-6">
        {error && (
          <p role="alert" className="mb-3 text-sm text-destructive">
            {error}
          </p>
        )}
        {rows.length === 0 ? (
          <EmptyState
            title="You have no drafts"
            text="Docs you start but don't post wait here."
          />
        ) : (
          <ul className="border-t">
            {rows.map((d) => (
              <li key={d.id} className="flex items-center gap-3 border-b py-3">
                <FileText
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                />
                <Link
                  href={`/projects/${d.projectId}/files/${d.toolId}/d/${d.id}/edit`}
                  className="min-w-0 flex-1 rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="block font-medium break-words">
                    {d.title || "Untitled"}
                  </span>
                  <span className="block text-sm break-words text-muted-foreground">
                    Document in {d.projectName} · Updated{" "}
                    {formatDay(d.updatedAt)} {formatTime(d.updatedAt)}
                  </span>
                </Link>
                {asking === d.id ? (
                  <span className="flex shrink-0 items-center gap-2 text-sm">
                    Delete for good?
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={busy}
                      onClick={() => remove(d)}
                    >
                      Delete
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setAsking(null)}
                    >
                      Keep
                    </Button>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete the draft ${d.title || "Untitled"}`}
                    onClick={() => setAsking(d.id)}
                    className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-destructive focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
