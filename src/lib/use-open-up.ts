"use client";

import { type MouseEvent, useState } from "react";

// Which way a pop-up panel should open: down when there is `room` pixels below the button, otherwise up (when that side has more space).
// Decided at each click, so a short page or a box at the foot of the screen never hides the panel.
export function useOpenUp(room: number) {
  const [up, setUp] = useState(false);
  const decide = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const below = window.innerHeight - r.bottom;
    setUp(below < room && r.top > below);
  };
  return [up, decide] as const;
}
