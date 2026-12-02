"use client";

import { DeleteItem } from "@/components/delete-item";
import { deleteEvent } from "@/server/events/actions";

// "Delete event" in the event page's "…" menu.
export function DeleteEvent({
  projectId,
  toolId,
  eventId,
}: {
  projectId: string;
  toolId: string;
  eventId: string;
}) {
  return (
    <DeleteItem
      label="Delete event"
      question="Delete this event for good?"
      onDelete={() => deleteEvent(projectId, eventId)}
      goTo={`/projects/${projectId}/schedule/${toolId}`}
    />
  );
}
