"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { END_OF_COLUMN } from "@/lib/cards";
import { moveCard } from "@/server/cards/actions";

// "Move along to…" on the card page: pick a column and the card goes to the end of it.
export function CardColumnSelect({
  projectId,
  cardId,
  columns,
}: {
  projectId: string;
  cardId: string;
  columns: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <>
      <select
        aria-label="Move along to"
        value=""
        disabled={pending}
        onChange={(e) =>
          start(async () => {
            const r = await moveCard(
              projectId,
              cardId,
              e.target.value,
              END_OF_COLUMN,
            );
            setError(r.error ?? "");
            router.refresh();
          })
        }
        className="h-11 rounded-lg border border-input bg-transparent px-2 text-base outline-none focus-visible:border-ring sm:h-9 sm:text-sm"
      >
        <option value="" disabled>
          Move along to…
        </option>
        {columns.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      {error && (
        <span role="alert" className="text-sm text-destructive">
          {error}
        </span>
      )}
    </>
  );
}
