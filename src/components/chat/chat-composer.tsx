"use client";

import { SendHorizonal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useTransition } from "react";
import { submitKeeping } from "@/lib/submit-keeping";
import { sendChat, type ChatState } from "@/server/chat/actions";
import { CHAT_MAX } from "@/server/chat/validate";

// Basecamp's composer: one rounded box at the foot of the room. Enter sends, Shift+Enter makes a new line.
// Text only for now (attachments, voice notes and emoji come later).
export function ChatComposer({
  projectId,
  toolId,
}: {
  projectId: string;
  toolId: string;
}) {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const [, start] = useTransition();
  const [state, action, pending] = useActionState<ChatState, FormData>(
    async (prev, formData) => {
      const result = await sendChat(projectId, toolId, prev, formData);
      if (result.ok) {
        if (box.current) box.current.value = "";
        router.refresh();
      }
      return result;
    },
    {},
  );

  return (
    <form
      onSubmit={submitKeeping(action, start)}
      className="flex flex-col gap-1"
    >
      <div className="flex items-end gap-2 rounded-xl border border-input bg-card p-1.5 focus-within:border-ring">
        <textarea
          ref={box}
          name="body"
          rows={1}
          required
          maxLength={CHAT_MAX}
          autoFocus
          aria-label="Message"
          placeholder="Write a message…"
          onKeyDown={(e) => {
            // Enter sends, but never while a Vietnamese (Telex/VNI) letter is still being composed.
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="max-h-40 min-h-11 field-sizing-content flex-1 resize-none bg-transparent px-2 py-2.5 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label="Send"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground outline-none transition-[background-color,scale] duration-150 hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95 disabled:opacity-60 motion-reduce:transition-none sm:size-9"
        >
          <SendHorizonal aria-hidden className="size-4" />
        </button>
      </div>
      {state.error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
