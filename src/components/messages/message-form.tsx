"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState, useTransition } from "react";
import { RichEditor } from "@/components/messages/rich-editor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { submitKeeping } from "@/lib/submit-keeping";
import type { MessageState } from "@/server/messages/actions";
import { TITLE_MAX } from "@/server/messages/validate";

// New and edit share this form. On success it opens the post.
export function MessageForm({
  action,
  projectId,
  categories,
  initial,
  submitLabel,
  cancelHref,
}: {
  action: (prev: MessageState, formData: FormData) => Promise<MessageState>;
  projectId: string;
  categories: { id: string; emoji: string; name: string }[];
  initial?: { title: string; body: string; categoryId: string | null };
  submitLabel: string;
  cancelHref: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState(initial?.body ?? "");
  const [, start] = useTransition();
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
    <form
      onSubmit={submitKeeping(formAction, start)}
      className="mt-6 flex flex-col gap-4"
    >
      <select
        name="category"
        defaultValue={initial?.categoryId ?? ""}
        aria-label="Category"
        className="h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring sm:h-9 sm:w-72 sm:text-sm"
      >
        <option value="">Pick a category (optional)</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.emoji} {c.name}
          </option>
        ))}
      </select>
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
