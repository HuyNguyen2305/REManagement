"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { MENU_ITEM, MENU_PANEL } from "@/components/menu-styles";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { MenuDots } from "@/components/tool-menu";
import { Button, buttonVariants } from "@/components/ui/button";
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
  const [confirming, setConfirming] = useState(false);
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
        <Popover
          label="Reply options"
          onOpenChange={(open) => !open && setConfirming(false)}
          trigger={<MenuDots />}
          triggerClassName="size-6 min-h-0 min-w-0 shrink-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted max-sm:size-11"
          panelClassName={`${MENU_PANEL} right-0 mt-1 w-64 origin-top-right`}
        >
          {confirming ? (
            <form
              action={async () => {
                await deleteReply(projectId, id);
              }}
              className="flex flex-col gap-2 p-1.5"
            >
              <p className="text-sm">Delete this reply for good?</p>
              <PendingButton
                className={`${buttonVariants({ variant: "destructive" })} max-sm:h-11`}
              >
                Yes, delete
              </PendingButton>
              <Button
                type="button"
                variant="secondary"
                data-close
                onClick={() => setConfirming(false)}
                className="max-sm:h-11"
              >
                Never mind
              </Button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className={`${MENU_ITEM} text-destructive`}
            >
              <Trash2 aria-hidden className="absolute left-3 size-4" />
              Delete
            </button>
          )}
        </Popover>
      )}
    </li>
  );
}
