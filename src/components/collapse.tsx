"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

// Folds its content shut and open smoothly (the grid-rows trick: 0fr to 1fr animates the height, nothing is measured).
// The content stays mounted, so it keeps its state; it is inert while shut. Clipped while shut, and while moving (when motion is on: with reduced motion no transition ends to unclip it), so menus inside are not cut off.
export function Collapse({
  open,
  children,
}: {
  open: boolean;
  children: React.ReactNode;
}) {
  const [moving, setMoving] = useState(false);
  const [seen, setSeen] = useState(open);
  if (seen !== open) {
    setSeen(open);
    setMoving(true);
  }
  return (
    <div
      onTransitionEnd={(e) => e.target === e.currentTarget && setMoving(false)}
      className={cn(
        "grid transition-[grid-template-rows] duration-(--dur-fold) ease-(--ease-out) motion-reduce:transition-none",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div
        inert={!open}
        className={cn(
          "min-h-0",
          !open && "overflow-hidden",
          moving && "motion-safe:overflow-hidden",
        )}
      >
        {children}
      </div>
    </div>
  );
}
