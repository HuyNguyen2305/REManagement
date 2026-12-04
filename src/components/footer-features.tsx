"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FooterSheet } from "@/components/footer-sheet";
import { MyNotesEditor } from "@/components/my-notes-editor";
import { loadFooterView, type FooterKey } from "@/server/footer-views";

const DROP_MS = 140; // the same as --dur-dialog-out in globals.css
// My Notes is a client component that loads its own text, so it is not one of the server-rendered views.
type Key = FooterKey | "notes";
const FEATURES: { key: Key; label: string }[] = [
  { key: "tasks", label: "My Tasks" },
  { key: "events", label: "My Events" },
  { key: "activity", label: "My Activity" },
  { key: "notes", label: "My Notes" },
];

// The features in the middle of the footer. Each opens a sheet over the workspace (no page, no address change);
// clicking the open feature again drops it, clicking another swaps the sheet. While a sheet is open the page beneath
// fades (data-sheet on #app-ground).
export function FooterFeatures() {
  const [active, setActive] = useState<Key | null>(null);
  const [closing, setClosing] = useState(false);
  const [content, setContent] = useState<React.ReactNode>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef<Key | null>(null); // ignores a slow answer for a feature that is no longer shown
  const open = active !== null;

  const close = useCallback(() => {
    setClosing(true);
    document.getElementById("app-ground")?.removeAttribute("data-sheet");
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = setTimeout(
      () => {
        latest.current = null;
        setActive(null);
      },
      still ? 0 : DROP_MS,
    );
  }, []);

  const toggle = (key: Key) => {
    if (active === key && !closing) return close();
    clearTimeout(timer.current);
    latest.current = key;
    setClosing(false);
    setContent(null);
    setActive(key);
    document.getElementById("app-ground")?.setAttribute("data-sheet", "");
    if (key === "notes") return setContent(<MyNotesEditor />);
    loadFooterView(key).then((view) => {
      if (latest.current === key) setContent(view);
    });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" &&
        !closing &&
        !document.querySelector("dialog[open]")
      )
        close();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, closing, close]);

  return (
    <>
      {FEATURES.map((f) => (
        <button
          key={f.key}
          type="button"
          aria-expanded={active === f.key && !closing}
          onClick={() => toggle(f.key)}
          className="pointer-events-auto inline-flex min-h-9 cursor-pointer items-center rounded-md px-3 text-sm font-medium outline-none hover:bg-paper-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-paper-foreground aria-expanded:text-paper"
        >
          {f.label}
        </button>
      ))}
      {active && (
        <FooterSheet
          label={FEATURES.find((f) => f.key === active)!.label}
          closing={closing}
          onClose={close}
        >
          {content ?? (
            <p className="pt-10 text-sm text-muted-foreground">Loading…</p>
          )}
        </FooterSheet>
      )}
    </>
  );
}
