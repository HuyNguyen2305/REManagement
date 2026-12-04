"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useTransition } from "react";
import { EmojiButton } from "@/components/emoji-button";
import { submitKeeping } from "@/lib/submit-keeping";
import { sendChat, type ChatState } from "@/server/chat/actions";
import { CHAT_MAX } from "@/server/chat/validate";

// Basecamp's composer: one rounded box at the foot of the room, no send button. Enter sends, Shift+Enter makes a new line.
// Text and emoji for now (attachments and voice notes come later).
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
      <div className="flex items-end gap-1 rounded-xl border border-input bg-card p-1.5 focus-within:border-ring">
        <textarea
          ref={box}
          name="body"
          rows={1}
          required
          maxLength={CHAT_MAX}
          autoFocus
          aria-label="Message"
          enterKeyHint="send"
          placeholder="Write a message…"
          onKeyDown={(e) => {
            // Enter sends, but never while a Vietnamese (Telex/VNI) letter is still being composed.
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              if (!pending) e.currentTarget.form?.requestSubmit(); // not while the last one is still being sent
            }
          }}
          className="block max-h-40 min-h-11 field-sizing-content min-w-0 flex-1 resize-none bg-transparent px-2 py-2.5 text-base outline-none placeholder:text-muted-foreground sm:text-sm"
        />
        <EmojiButton target={box} />
      </div>
      {state.error && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {state.error}
        </p>
      )}
    </form>
  );
}
