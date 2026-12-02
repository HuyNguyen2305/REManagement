"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { deleteEvent } from "@/server/events/actions";

// Two steps instead of a browser confirm box. Events are deleted for good until the trash comes in step 22.
export function DeleteEvent({
  projectId,
  toolId,
  eventId,
}: {
  projectId: string;
  toolId: string;
  eventId: string;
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
        className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm text-destructive outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Delete
      </button>
    );
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm">Delete this event for good?</span>
      <Button
        type="button"
        variant="destructive"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await deleteEvent(projectId, eventId);
            if (r.ok) router.push(`/projects/${projectId}/schedule/${toolId}`);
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
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
