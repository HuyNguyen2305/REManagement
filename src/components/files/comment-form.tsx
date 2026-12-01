"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COMMENT_MAX } from "@/lib/comment";
import { addComment, type CommentState } from "@/server/files/comments";

export function CommentForm({
  projectId,
  fileId,
}: {
  projectId: string;
  fileId: string;
}) {
  const [state, action, pending] = useActionState<CommentState, FormData>(
    addComment.bind(null, projectId, fileId),
    {},
  );

  return (
    <form
      // Remount after each post so the box clears.
      key={state.posted ?? 0}
      action={action}
      className="mt-4 flex flex-col gap-2"
    >
      <Label htmlFor="comment-body">Add a comment</Label>
      <Textarea
        id="comment-body"
        name="body"
        required
        maxLength={COMMENT_MAX}
        aria-invalid={!!state.error}
        aria-describedby={state.error ? "comment-error" : undefined}
      />
      {state.error && (
        <p id="comment-error" role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button
        type="submit"
        disabled={pending}
        className="self-start max-sm:h-11"
      >
        {pending ? "Posting…" : "Post comment"}
      </Button>
    </form>
  );
}
