"use client";

import { Trash2 } from "lucide-react";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { Button, buttonVariants } from "@/components/ui/button";
import { deleteChat } from "@/server/chat/actions";

// A small trash icon beside a bubble (shown on hover). Two steps, because a delete is for good until step 22.
export function ChatDelete({
  projectId,
  messageId,
}: {
  projectId: string;
  messageId: string;
}) {
  return (
    <Popover
      label="Delete message"
      trigger={<Trash2 aria-hidden className="size-3.5" />}
      triggerClassName="size-6 min-h-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-destructive max-sm:size-11"
      panelClassName="left-0 mt-1 w-60 origin-top-left"
    >
      <form
        action={async () => {
          await deleteChat(projectId, messageId);
        }}
        className="flex flex-col gap-2"
      >
        <p className="text-sm">Delete this message for good?</p>
        <PendingButton
          className={`${buttonVariants({ variant: "destructive" })} max-sm:h-11`}
        >
          Yes, delete
        </PendingButton>
        <Button
          type="button"
          variant="secondary"
          data-close
          className="max-sm:h-11"
        >
          Never mind
        </Button>
      </form>
    </Popover>
  );
}
