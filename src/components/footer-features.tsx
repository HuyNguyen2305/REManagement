"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FooterSheet } from "@/components/footer-sheet";
import { MyNotesEditor } from "@/components/my-notes-editor";
import { MyActivityContent } from "@/components/my-activity-content";
import { MyDraftsContent } from "@/components/my-drafts-content";
import { MyEventsContent } from "@/components/my-events-content";
import { MyTasksContent } from "@/components/my-tasks-content";
import {
  loadMyActivity,
  loadMyDrafts,
  loadMyEvents,
  loadMyTasks,
} from "@/server/footer-data";

const DROP_MS = 140; // the same as --dur-dialog-out in globals.css
// "drafts" has no footer button: the avatar menu opens it (open-footer-panel event).
type Key = "tasks" | "events" | "activity" | "notes" | "drafts";
const FEATURES: { key: Exclude<Key, "drafts">; label: string }[] = [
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
  const pathname = usePathname();

  // A link inside a panel (an event, a to-do, a project) changes the address: close at once so the new page shows.
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setClosing(false);
    setActive(null);
  }
  useEffect(() => {
    clearTimeout(timer.current);
    latest.current = null;
    document.getElementById("app-ground")?.removeAttribute("data-sheet");
  }, [pathname]);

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
    // Each panel asks for plain data when it opens (so it is fresh) and draws it here.
    const show = (view: React.ReactNode) => {
      if (latest.current === key) setContent(view);
    };
    if (key === "notes") show(<MyNotesEditor />);
    else if (key === "tasks")
      void loadMyTasks().then((d) => show(<MyTasksContent {...d} />));
    else if (key === "events")
      void loadMyEvents().then((d) => show(<MyEventsContent {...d} />));
    else if (key === "drafts")
      void loadMyDrafts().then((d) => show(<MyDraftsContent {...d} />));
    else void loadMyActivity().then((d) => show(<MyActivityContent {...d} />));
  };

  // The avatar menu asks for My Drafts: open it, or drop it if it is already shown.
  const toggleRef = useRef(toggle);
  useEffect(() => {
    toggleRef.current = toggle;
  });
  useEffect(() => {
    const onAsk = (e: Event) =>
      toggleRef.current((e as CustomEvent<Key>).detail);
    window.addEventListener("open-footer-panel", onAsk);
    return () => window.removeEventListener("open-footer-panel", onAsk);
  }, []);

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
          className="pointer-events-auto inline-flex min-h-9 shrink-0 cursor-pointer whitespace-nowrap items-center rounded-md px-3 text-sm font-medium outline-none hover:bg-paper-foreground/10 focus-visible:ring-3 focus-visible:ring-ring/50 aria-expanded:bg-paper-foreground aria-expanded:text-paper"
        >
          {f.label}
        </button>
      ))}
      {active && (
        <FooterSheet
          label={FEATURES.find((f) => f.key === active)?.label ?? "My Drafts"}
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
