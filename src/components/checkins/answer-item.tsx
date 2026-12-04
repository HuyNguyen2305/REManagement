"use client";

import { EyeOff, Pencil, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import { MENU_ITEM, MENU_PANEL } from "@/components/menu-styles";
import { PendingButton } from "@/components/pending-button";
import { Popover } from "@/components/popover";
import { MenuDots } from "@/components/tool-menu";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { COMMENT_MAX } from "@/lib/comment";
import { Reactions } from "@/components/reactions";
import type { Boost } from "@/lib/reactions";
import { ReplyItem } from "@/components/checkins/reply-item";
import {
  editAnswer,
  removeAnswer,
  replyToAnswer,
} from "@/server/checkins/actions";
import type { CommentState } from "@/server/files/comments";

// One answer's text and its "..." menu. Your own answer: Edit (in place) and Delete (for everyone, for good).
// Someone else's: Hide (from your view only, for good).
export function AnswerItem({
  projectId,
  id,
  body,
  edited,
  mine,
  myId,
  boosts,
  replies,
}: {
  projectId: string;
  id: string;
  body: string;
  edited: boolean;
  mine: boolean;
  myId: string;
  boosts: Boost[];
  replies: {
    id: string;
    authorId: string;
    name: string;
    when: string;
    body: string;
    boosts: Boost[];
  }[];
}) {
  const [replying, setReplying] = useState(false);
  const [replyState, replyAction] = useActionState<CommentState, FormData>(
    async (prev, formData) => {
      const result = await replyToAnswer(projectId, id, prev, formData);
      if (!result.error) setReplying(false);
      return result;
    },
    {},
  );
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [state, action] = useActionState<CommentState, FormData>(
    async (prev, formData) => {
      const result = await editAnswer(projectId, id, prev, formData);
      if (!result.error) setEditing(false);
      return result;
    },
    {},
  );

  if (editing)
    return (
      <form action={action} className="mt-1 flex flex-col gap-2">
        <Textarea
          name="body"
          defaultValue={body}
          required
          maxLength={COMMENT_MAX}
          rows={4}
          autoFocus
          aria-label="Your answer"
          onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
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
    );

  return (
    <div>
      <div className="flex items-start gap-1">
        <p className="mt-0.5 min-w-0 flex-1 text-sm leading-relaxed break-words whitespace-pre-wrap">
          {body}
          {edited && (
            <span className="ml-1.5 text-[0.7rem] text-muted-foreground">
              (edited)
            </span>
          )}
        </p>
        <Popover
          label="Answer options"
          onOpenChange={(open) => !open && setConfirming(false)}
          trigger={<MenuDots />}
          triggerClassName="size-6 min-h-0 min-w-0 shrink-0 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted max-sm:size-11"
          panelClassName={`${MENU_PANEL} right-0 mt-1 w-64 origin-top-right`}
        >
          {confirming ? (
            <form
              action={async () => {
                await removeAnswer(projectId, id);
              }}
              className="flex flex-col gap-2 p-1.5"
            >
              <p className="text-sm">
                {mine
                  ? "Delete this answer for everyone, for good?"
                  : "Hide this answer from your view, for good?"}
              </p>
              <PendingButton
                className={`${buttonVariants({ variant: "destructive" })} max-sm:h-11`}
              >
                {mine ? "Yes, delete" : "Yes, hide"}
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
              {mine && (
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
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className={`${MENU_ITEM} text-destructive`}
              >
                {mine ? (
                  <Trash2 aria-hidden className="absolute left-3 size-4" />
                ) : (
                  <EyeOff aria-hidden className="absolute left-3 size-4" />
                )}
                {mine ? "Delete" : "Hide from me"}
              </button>
            </>
          )}
        </Popover>
      </div>
      <Reactions
        projectId={projectId}
        type="checkin_answer"
        id={id}
        viewerId={myId}
        items={boosts}
        className="mt-1.5"
      />
      {replies.length > 0 && (
        <ul className="mt-2 flex flex-col gap-2 border-l-2 pl-3">
          {replies.map((r) => (
            <ReplyItem
              key={r.id}
              projectId={projectId}
              id={r.id}
              name={r.name}
              when={r.when}
              body={r.body}
              mine={r.authorId === myId}
              viewerId={myId}
              boosts={r.boosts}
            />
          ))}
        </ul>
      )}
      {replying ? (
        <form action={replyAction} className="mt-2 flex flex-col gap-2">
          <Textarea
            name="body"
            required
            maxLength={COMMENT_MAX}
            rows={2}
            autoFocus
            aria-label="Your reply"
            onKeyDown={(e) => e.key === "Escape" && setReplying(false)}
          />
          {replyState.error && (
            <p role="alert" className="text-sm text-destructive">
              {replyState.error}
            </p>
          )}
          <div className="flex gap-2">
            <PendingButton className={`${buttonVariants()} max-sm:h-11`}>
              Reply
            </PendingButton>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setReplying(false)}
              className="max-sm:h-11"
            >
              Never mind
            </Button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setReplying(true)}
          className="mt-1 text-xs text-muted-foreground underline-offset-2 hover:underline max-sm:min-h-11"
        >
          Reply
        </button>
      )}
    </div>
  );
}
