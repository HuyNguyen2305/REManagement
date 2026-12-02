"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { MENU_ITEM } from "@/components/tool-menu";

// A "Delete …" item at the bottom of a page's "…" menu. Two steps instead of a browser confirm box.
// onDelete runs the server action; on success we go to `goTo`. Deleting is for good until the trash comes in step 22.
export function DeleteItem({
  label,
  question,
  onDelete,
  goTo,
}: {
  label: string;
  question: string;
  onDelete: () => Promise<{ ok?: boolean; error?: string }>;
  goTo: string;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  if (!asking)
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={`${MENU_ITEM} text-destructive`}
      >
        <Trash2 aria-hidden className="absolute left-3 size-4" />
        {label}
      </button>
    );
  return (
    <div className="flex flex-col gap-2 p-2">
      <span className="text-sm">{question}</span>
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await onDelete();
            if (r.ok) router.push(goTo);
            else setError(r.error ?? "Could not delete.");
          })
        }
        className="max-sm:h-11"
      >
        Yes, delete
      </Button>
      <Button
        type="button"
        variant="secondary"
        onClick={() => setAsking(false)}
        className="max-sm:h-11"
      >
        Never mind
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
