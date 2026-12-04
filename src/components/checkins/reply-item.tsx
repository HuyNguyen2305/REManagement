"use client";

import { Trash2 } from "lucide-react";
import { ConfirmMenu } from "@/components/confirm-menu";
import { Reactions } from "@/components/reactions";
import type { Boost } from "@/lib/reactions";
import { deleteReply } from "@/server/checkins/actions";

// One reply under an answer; the author's own has a "..." menu with Delete (asks first, for good).
export function ReplyItem({
  projectId,
  id,
  name,
  when,
  body,
  mine,
  viewerId,
  boosts,
}: {
  projectId: string;
  id: string;
  name: string;
  when: string;
  body: string;
  mine: boolean;
  viewerId: string;
  boosts: Boost[];
}) {
  return (
    <li className="flex items-start gap-1 text-sm">
      <div className="min-w-0 flex-1 leading-relaxed break-words whitespace-pre-wrap">
        <span className="font-semibold">{name}</span>
        <span className="text-muted-foreground"> · {when}</span>
        <br />
        {body}
        <Reactions
          projectId={projectId}
          type="checkin_answer_reply"
          id={id}
          viewerId={viewerId}
          items={boosts}
          className="mt-1"
        />
      </div>
      {mine && (
        <ConfirmMenu
          label="Reply options"
          panelClassName="right-0 origin-top-right"
          danger={{
            icon: <Trash2 aria-hidden className="absolute left-3 size-4" />,
            text: "Delete",
            question: "Delete this reply for good?",
            yes: "Yes, delete",
            onConfirm: () => deleteReply(projectId, id),
          }}
        />
      )}
    </li>
  );
}
