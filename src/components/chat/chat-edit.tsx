"use client";

import { Pencil } from "lucide-react";
import { useActionState } from "react";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { editChat, type ChatState } from "@/server/chat/actions";
import { CHAT_MAX } from "@/server/chat/validate";

// A small pencil beside your own bubble (shown on hover): a box with the text, Save and Never mind. Files stay as they were.
export function ChatEdit({
  projectId,
  messageId,
  body,
  hasFiles,
}: {
  projectId: string;
  messageId: string;
  body: string;
  hasFiles: boolean;
}) {
  const [state, action] = useActionState<ChatState, FormData>(
    (prev, formData) => editChat(projectId, messageId, prev, formData),
    {},
  );
  return (
    <Popover
      label="Edit message"
      trigger={<Pencil aria-hidden className="size-3.5" />}
      triggerClassName="size-6 min-h-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground max-sm:size-11"
      panelClassName="left-0 mt-1 w-72 origin-top-left"
    >
      <form action={action} className="flex flex-col gap-2">
        <Textarea
          name="body"
          defaultValue={body}
          required={!hasFiles}
          maxLength={CHAT_MAX}
          rows={4}
          aria-label="Message"
          data-autofocus
        />
        {state.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
        <div className="flex gap-2">
          <PendingButton className="max-sm:h-11">Save</PendingButton>
          <Button
            type="button"
            variant="secondary"
            data-close
            className="max-sm:h-11"
          >
            Never mind
          </Button>
        </div>
      </form>
    </Popover>
  );
}
