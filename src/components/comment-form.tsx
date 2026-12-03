"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COMMENT_MAX } from "@/lib/comment";
import type { CommentState } from "@/server/files/comments";

// Posts to whichever action it is given (a file's or a to-do's), already bound to its ids.
export function CommentForm({
  post,
  label = "Add a comment",
  button = "Post comment",
}: {
  label?: string;
  button?: string;
  post: (prev: CommentState, formData: FormData) => Promise<CommentState>;
}) {
  const [state, action, pending] = useActionState(post, {});

  return (
    <form
      // Remount after each post so the box clears.
      key={state.posted ?? 0}
      action={action}
      className="mt-4 flex flex-col gap-2"
    >
      <Label htmlFor="comment-body">{label}</Label>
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
        {pending ? "Posting…" : button}
      </Button>
    </form>
  );
}
