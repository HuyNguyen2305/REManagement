"use client";

import { Paperclip, X } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { EmojiButton } from "@/components/emoji-button";
import { REPLY_EVENT, type ReplyTarget } from "@/lib/chat";
import { formatSize } from "@/lib/format";
import { submitKeeping } from "@/lib/submit-keeping";
import { uploadFile } from "@/lib/upload-client";
import { sendChat, type ChatState } from "@/server/chat/actions";
import { CHAT_FILES_MAX, CHAT_MAX } from "@/server/chat/validate";
import { abortUpload } from "@/server/files/uploads";

// A file picked for the next message. It uploads as soon as it is picked; the message sends the finished ones.
type Picked = {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  progress: number;
  error?: string;
  done?: { key: string; thumbKey?: string };
  stop: AbortController;
};

// Basecamp's composer: one rounded box at the foot of the room, no send button. Enter sends, Shift+Enter makes a new line.
// Text, emoji and up to 5 files (the paperclip, paste, or drop). Voice notes come later.
// shortcut: files picked but never sent (page left) stay in storage unseen; a cleanup job can sweep them if that ever adds up.
export function ChatComposer({
  projectId,
  toolId,
}: {
  projectId: string;
  toolId: string;
}) {
  const router = useRouter();
  const box = useRef<HTMLTextAreaElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const [, start] = useTransition();
  const [picked, setPicked] = useState<Picked[]>([]);
  const [note, setNote] = useState("");
  const [replying, setReplying] = useState<ReplyTarget | null>(null);
  const taken = useRef(0); // files in the list, kept here so two quick pastes cannot both pass the limit
  const [state, action, pending] = useActionState<ChatState, FormData>(
    async (prev, formData) => {
      const result = await sendChat(projectId, toolId, prev, formData);
      if (result.ok) {
        if (box.current) box.current.value = "";
        setPicked([]);
        setReplying(null);
        taken.current = 0;
        router.refresh();
      }
      return result;
    },
    {},
  );

  // "Reply" in a line's menu: show what is being answered and put the cursor in the box.
  useEffect(() => {
    const onReply = (e: Event) => {
      setReplying((e as CustomEvent<ReplyTarget>).detail);
      box.current?.focus();
    };
    window.addEventListener(REPLY_EVENT, onReply);
    return () => window.removeEventListener(REPLY_EVENT, onReply);
  }, []);

  const update = (id: string, patch: Partial<Picked>) =>
    setPicked((list) =>
      list.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    );

  function add(list: FileList | File[]) {
    const files = [...list];
    if (files.length === 0) return;
    const room = CHAT_FILES_MAX - taken.current;
    setNote(
      files.length > room
        ? `Up to ${CHAT_FILES_MAX} files in one message.`
        : "",
    );
    taken.current += Math.min(files.length, Math.max(0, room));
    for (const file of files.slice(0, Math.max(0, room))) {
      const id = crypto.randomUUID();
      const stop = new AbortController();
      const mimeType = file.type || "application/octet-stream";
      setPicked((l) => [
        ...l,
        { id, name: file.name, size: file.size, mimeType, progress: 0, stop },
      ]);
      uploadFile(projectId, file, {
        signal: stop.signal,
        onProgress: (progress) => update(id, { progress }),
      })
        .then(({ key, thumbKey }) =>
          update(id, { progress: 1, done: { key, thumbKey } }),
        )
        .catch((e: unknown) => {
          if (!stop.signal.aborted)
            update(id, {
              error: e instanceof Error ? e.message : "Upload failed.",
            });
        });
    }
  }

  function remove(p: Picked) {
    taken.current -= 1;
    p.stop.abort();
    setPicked((l) => l.filter((x) => x.id !== p.id));
    if (p.done)
      abortUpload(projectId, p.done.key, p.done.thumbKey).catch(() => {});
  }

  const ready = picked.filter((p) => p.done);
  const busy = picked.some((p) => !p.done && !p.error);
  const files = JSON.stringify(
    ready.map((p) => ({
      key: p.done!.key,
      thumbKey: p.done!.thumbKey ?? null,
      name: p.name,
      size: p.size,
      mimeType: p.mimeType,
    })),
  );

  return (
    <form
      onSubmit={(e) => {
        if (busy) {
          e.preventDefault();
          setNote("Wait for the files to finish uploading.");
          return;
        }
        setNote("");
        submitKeeping(action, start)(e);
      }}
      onDragOver={(e) =>
        e.dataTransfer.types.includes("Files") && e.preventDefault()
      }
      onDrop={(e) => {
        if (e.dataTransfer.files.length === 0) return;
        e.preventDefault();
        add(e.dataTransfer.files);
      }}
      className="flex flex-col gap-1"
    >
      <input type="hidden" name="files" value={files} />
      {replying && (
        <>
          <input type="hidden" name="replyTo" value={replying.id} />
          <div className="flex items-start gap-2 rounded-lg border bg-card py-1.5 pr-1 pl-3 text-sm">
            <div className="min-w-0 flex-1 border-l-2 border-foreground/30 pl-2 leading-snug">
              <p className="text-xs font-semibold">
                Replying to {replying.name}
              </p>
              <p className="truncate text-muted-foreground">{replying.text}</p>
            </div>
            <button
              type="button"
              onClick={() => setReplying(null)}
              aria-label="Cancel reply"
              className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
        </>
      )}
      <input
        ref={pick}
        type="file"
        multiple
        hidden
        aria-label="Attach files"
        onChange={(e) => {
          add(e.target.files ?? []);
          e.target.value = ""; // picking the same file again works
        }}
      />
      {picked.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {picked.map((p) => (
            <li
              key={p.id}
              className="relative flex max-w-full min-w-0 items-center gap-2 overflow-hidden rounded-lg border bg-card py-1 pr-1 pl-2.5 text-sm"
            >
              <span className="min-w-0 truncate">{p.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {p.error ??
                  (p.done
                    ? formatSize(p.size)
                    : `${Math.round(p.progress * 100)}%`)}
              </span>
              <button
                type="button"
                onClick={() => remove(p)}
                aria-label={`Remove ${p.name}`}
                className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:size-11"
              >
                <X aria-hidden className="size-4" />
              </button>
              {!p.done && !p.error && (
                <span
                  aria-hidden
                  className="absolute bottom-0 left-0 h-0.5 bg-primary transition-[width]"
                  style={{ width: `${p.progress * 100}%` }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-end gap-1 rounded-xl border border-input bg-card p-1.5 focus-within:border-ring">
        <textarea
          ref={box}
          name="body"
          rows={1}
          maxLength={CHAT_MAX}
          autoFocus
          aria-label="Message"
          enterKeyHint="send"
          placeholder="Write a message…"
          onPaste={(e) => {
            if (e.clipboardData.files.length === 0) return;
            e.preventDefault(); // a pasted picture or file, not text
            add(e.clipboardData.files);
          }}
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
        <button
          type="button"
          onClick={() => pick.current?.click()}
          disabled={picked.length >= CHAT_FILES_MAX}
          aria-label="Attach files"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-40 sm:size-9"
        >
          <Paperclip aria-hidden className="size-5" />
        </button>
        <EmojiButton target={box} />
      </div>
      {(note || state.error) && (
        <p role="alert" className="px-1 text-sm text-destructive">
          {note || state.error}
        </p>
      )}
    </form>
  );
}
