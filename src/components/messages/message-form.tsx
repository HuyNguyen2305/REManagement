"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { RichEditor } from "@/components/messages/rich-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MessageState } from "@/server/messages/actions";
import { TITLE_MAX } from "@/server/messages/validate";

// New and edit share this form. On success it opens the post.
export function MessageForm({
  action,
  projectId,
  initial,
  submitLabel,
  cancelHref,
}: {
  action: (prev: MessageState, formData: FormData) => Promise<MessageState>;
  projectId: string;
  initial?: { title: string; body: string };
  submitLabel: string;
  cancelHref: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState(initial?.body ?? "");
  const [state, formAction, pending] = useActionState<MessageState, FormData>(
    async (prev, formData) => {
      const result = await action(prev, formData);
      if (result.ok && result.id)
        router.push(`/projects/${projectId}/messages/${result.id}`);
      return result;
    },
    {},
  );

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <Input
        name="title"
        required
        maxLength={TITLE_MAX}
        defaultValue={initial?.title}
        autoComplete="off"
        aria-label="Title"
        placeholder="Type a title…"
        aria-invalid={!!state.error}
        className="h-12 text-lg font-semibold sm:h-12"
      />
      <RichEditor
        label="Message"
        initial={initial?.body ?? ""}
        onChange={setBody}
      />
      <input type="hidden" name="body" value={body} />
      {state.error && (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-sm:h-11">
          {pending ? "Saving…" : submitLabel}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.push(cancelHref)}
          className="max-sm:h-11"
        >
          Never mind
        </Button>
      </div>
    </form>
  );
}
