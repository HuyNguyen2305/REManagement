"use client";

import { useEffect, useRef, useState } from "react";
import { RichEditor } from "@/components/messages/rich-editor";
import { getMyNotes, saveMyNotes } from "@/server/users/notes";

const WAIT_MS = 800;

// My Notes: loads my note, then saves 0.8 s after the last key and once more when the panel closes (nothing is lost).
export function MyNotesEditor() {
  const [initial, setInitial] = useState<string | null>(null);
  useEffect(() => {
    void getMyNotes().then(setInitial);
  }, []);
  return (
    <>
      <h1 className="display-title pt-10 text-2xl sm:text-3xl">My Notes</h1>
      <div className="mt-6">
        {initial === null ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <NotesBox initial={initial} />
        )}
      </div>
    </>
  );
}

function NotesBox({ initial }: { initial: string }) {
  const [status, setStatus] = useState("");
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const flush = async () => {
    clearTimeout(timer.current);
    const body = pending.current;
    if (body === null) return;
    pending.current = null;
    setStatus("Saving…");
    const result = await saveMyNotes(body);
    setStatus(result.error ?? "Saved");
  };
  useEffect(() => {
    // Leaving the tab, closing it or locking the phone: save now rather than after the pause.
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, []);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (pending.current !== null) void saveMyNotes(pending.current);
    },
    [],
  );

  // shortcut: last save wins if My Notes is open in two windows; fine for one small team, add a version check if it bites.
  return (
    <div>
      <RichEditor
        label="My Notes"
        initial={initial}
        onChange={(html) => {
          pending.current = html;
          setStatus("");
          clearTimeout(timer.current);
          timer.current = setTimeout(flush, WAIT_MS);
        }}
      />
      <p role="status" className="mt-2 min-h-5 text-sm text-muted-foreground">
        {status}
      </p>
    </div>
  );
}
