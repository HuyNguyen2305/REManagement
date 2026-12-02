"use client";

import { DeleteItem } from "@/components/delete-item";
import { deleteMessage } from "@/server/messages/actions";

// "Delete message" in the message page's "…" menu.
export function DeleteMessage({
  projectId,
  toolId,
  messageId,
}: {
  projectId: string;
  toolId: string;
  messageId: string;
}) {
  return (
    <DeleteItem
      label="Delete message"
      question="Delete this message and its comments for good?"
      onDelete={() => deleteMessage(projectId, messageId)}
      goTo={`/projects/${projectId}/messages/${toolId}`}
    />
  );
}
