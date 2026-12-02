"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

// Keeps a room alive: opens scrolled to the newest message, follows new ones when you are already at the bottom, and
// asks the server for what others wrote every 10 seconds while the tab is visible.
// shortcut: polling, not push; fine for a handful of people, move to Supabase Realtime if the team grows.
export function ChatLive({
  lastId,
  children,
}: {
  lastId: string | null;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const first = useRef(true);

  useEffect(() => {
    const atBottom =
      window.innerHeight + window.scrollY >=
      document.documentElement.scrollHeight - 240;
    if (first.current || atBottom)
      window.scrollTo(0, document.documentElement.scrollHeight);
    first.current = false;
  }, [lastId]);

  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 10_000);
    return () => clearInterval(id);
  }, [router]);

  return <>{children}</>;
}
