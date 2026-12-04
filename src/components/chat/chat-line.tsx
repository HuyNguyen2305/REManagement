"use client";

import { Pencil, Reply, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState, useTransition } from "react";
import { MENU_ITEM, MENU_PANEL } from "@/components/menu-styles";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { MenuDots } from "@/components/tool-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { deleteChat, editChat, type ChatState } from "@/server/chat/actions";
import { QUICK_EMOJIS } from "@/lib/reactions";
import { toggleReaction } from "@/server/reactions/actions";
import { REPLY_EVENT, type ReplyTarget } from "@/lib/chat";
import { CHAT_MAX, quoteText } from "@/server/chat/validate";

// One chat line like Basecamp's: the bubble, and a "..." beside it on hover (always on touch) with one menu: Edit (only
// your own line) and Delete (your own, or any as an Admin). Edit happens in place: the bubble widens, the text becomes a
// box with Save and Never mind under it. Delete asks again inside the menu, because it is for good.
export function ChatLineView({
  projectId,
  id,
  body,
  edited,
  hasFiles,
  authorName,
  reply,
  canEdit,
  canDelete,
  mine,
  myBoosts,
  bubbleClass,
  header,
  files,
}: {
  projectId: string;
  id: string;
  body: string;
  edited: boolean;
  hasFiles: boolean;
  authorName: string;
  reply: { name: string; text: string } | null; // the line this one answers
  canEdit: boolean;
  canDelete: boolean;
  mine: boolean;
  myBoosts: string[]; // the emojis I already boosted this line with
  bubbleClass: string;
  header: React.ReactNode; // the name and time, drawn on the server
  files: React.ReactNode; // the line's files
}) {
  const router = useRouter();
  const [boosting, boost] = useTransition();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  // Leave the box once the save went through (the new text arrives with the next refresh of the room).
  const [state, action] = useActionState<ChatState, FormData>(
    async (prev, formData) => {
      const result = await editChat(projectId, id, prev, formData);
      if (result.ok) setEditing(false);
      return result;
    },
    {},
  );

  return (
    <div className={cn("flex items-start gap-1", mine && "flex-row-reverse")}>
      <div
        className={cn(
          "min-w-0 rounded-xl px-3 py-2 leading-snug break-words whitespace-pre-wrap",
          bubbleClass,
          editing && "w-[28rem] max-w-full whitespace-normal",
        )}
      >
        {header}
        {reply && (
          <blockquote className="mt-1 mb-1.5 border-l-2 border-foreground/30 pl-2 text-xs leading-snug">
            <p className="font-semibold">{reply.name}</p>
            <p className="line-clamp-2 text-muted-foreground">{reply.text}</p>
          </blockquote>
        )}
        {editing ? (
          <form ref={form} action={action} className="mt-1 flex flex-col gap-2">
            <Textarea
              name="body"
              defaultValue={body}
              required={!hasFiles}
              maxLength={CHAT_MAX}
              rows={3}
              autoFocus
              aria-label="Message"
              className="bg-card"
              onKeyDown={(e) => {
                if (e.key === "Escape") setEditing(false);
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  form.current?.requestSubmit();
                }
              }}
            />
            {state.error && (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            )}
            <div className="flex gap-2">
              <PendingButton className={`${buttonVariants()} max-sm:h-11`}>
                Save
              </PendingButton>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditing(false)}
                className="max-sm:h-11"
              >
                Never mind
              </Button>
            </div>
          </form>
        ) : (
          <>
            {body}
            {edited && (
              <span className="ml-1.5 text-[0.7rem] text-muted-foreground">
                (edited)
              </span>
            )}
            {files}
          </>
        )}
      </div>
      {!editing && (
        <span className="opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 has-[details[open]]:opacity-100 max-sm:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
          <Popover
            label="Message options"
            onOpenChange={(open) => !open && setConfirming(false)}
            trigger={<MenuDots />}
            triggerClassName="size-6 min-h-0 min-w-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted max-sm:size-11"
            panelClassName={cn(
              MENU_PANEL,
              "mt-1 w-72",
              mine ? "right-0 origin-top-right" : "left-0 origin-top-left",
            )}
          >
            {confirming ? (
              <form
                action={async () => {
                  await deleteChat(projectId, id);
                }}
                className="flex flex-col gap-2 p-1.5"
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
                  onClick={() => setConfirming(false)}
                  className="max-sm:h-11"
                >
                  Never mind
                </Button>
              </form>
            ) : (
              <>
                <div className="flex items-center justify-between gap-0.5 px-1 pb-1">
                  {QUICK_EMOJIS.map((e) => (
                    <button
                      key={e}
                      type="button"
                      data-close
                      aria-label={
                        myBoosts.includes(e)
                          ? `Take back ${e}`
                          : `Boost with ${e}`
                      }
                      aria-pressed={myBoosts.includes(e)}
                      disabled={boosting}
                      onClick={() =>
                        boost(async () => {
                          try {
                            await toggleReaction(projectId, "chat", id, e);
                          } catch {} // a failed boost just does not show; the refresh below shows what is true
                          router.refresh();
                        })
                      }
                      className={cn(
                        "flex size-8 items-center justify-center rounded-md text-lg outline-none hover:bg-muted focus-visible:bg-muted max-sm:size-10",
                        myBoosts.includes(e) && "bg-muted",
                      )}
                    >
                      {e}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  data-close
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent<ReplyTarget>(REPLY_EVENT, {
                        detail: { id, name: authorName, text: quoteText(body) },
                      }),
                    )
                  }
                  className={MENU_ITEM}
                >
                  <Reply aria-hidden className="absolute left-3 size-4" />
                  Reply
                </button>
                {(canEdit || canDelete) && <hr className="mx-1 mb-1" />}
                {canEdit && (
                  <button
                    type="button"
                    data-close
                    onClick={() => setEditing(true)}
                    className={MENU_ITEM}
                  >
                    <Pencil aria-hidden className="absolute left-3 size-4" />
                    Edit
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => setConfirming(true)}
                    className={`${MENU_ITEM} text-destructive`}
                  >
                    <Trash2 aria-hidden className="absolute left-3 size-4" />
                    Delete
                  </button>
                )}
              </>
            )}
          </Popover>
        </span>
      )}
    </div>
  );
}
