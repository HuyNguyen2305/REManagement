"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { runSweep, type SweepResult } from "@/server/sweep";

const LINES: [keyof SweepResult, string][] = [
  ["files", "files in the trash over 30 days"],
  ["folders", "folders in the trash over 30 days"],
  ["links", "Google links in the trash over 30 days"],
  ["docs", "docs in the trash over 30 days"],
  ["drafts", "blank drafts older than a day"],
  ["pictures", "doc pictures that no doc uses"],
  ["boosts", "boosts of things that are gone"],
  ["bookmarks", "bookmarks of things that are gone"],
];

// Admin clean-up: "Check" counts what would be deleted for good; "Delete for good" does it (after the count is shown).
export function SweepPanel() {
  const [result, setResult] = useState<SweepResult | null>(null);
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const run = (apply: boolean) =>
    start(async () => {
      setError("");
      try {
        setResult(await runSweep(apply));
      } catch {
        setError("Something went wrong. Nothing was deleted.");
      }
    });
  const total = result
    ? LINES.reduce((n, [k]) => n + (result[k] as number), 0)
    : 0;
  return (
    <section className="mt-10 rounded-xl border p-4">
      <h2 className="text-lg font-semibold">Clean-up</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Deletes for good what nobody can reach: things in the trash for over 30
        days, and boosts and bookmarks of things that are gone.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => run(false)}
          className="max-sm:h-11"
        >
          Check
        </Button>
        {result && !result.applied && total > 0 && (
          <Button
            type="button"
            disabled={busy}
            onClick={() => run(true)}
            className="max-sm:h-11"
          >
            Delete for good
          </Button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
      {result && (
        <div role="status" className="mt-3 text-sm">
          <p className="font-medium">
            {result.applied ? "Deleted:" : "Would delete:"}{" "}
            {total === 0 ? "nothing" : ""}
          </p>
          {total > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {LINES.filter(([k]) => result[k]).map(([k, label]) => (
                <li key={k}>
                  {result[k] as number} {label}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
