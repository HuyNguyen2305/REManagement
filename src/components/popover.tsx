"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// A native <details> that also closes on an outside tap and on Escape (plain <details> does neither).
export function Popover({
  trigger,
  label,
  triggerClassName,
  panelClassName,
  closeOnSubmit = true,
  defaultOpen = false,
  children,
}: {
  trigger: React.ReactNode;
  label?: string;
  triggerClassName?: string;
  panelClassName?: string;
  // false: the form decides when to close (it needs to show an error), by remounting the popover.
  closeOnSubmit?: boolean;
  // Open on first render (a card's "Add" button links here); set it only for the first mount.
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (defaultOpen && ref.current) ref.current.open = true;
  }, [defaultOpen]);

  useEffect(() => {
    const close = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      const outside =
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !el.contains(e.target as Node);
      if (outside) el.open = false;
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details
      ref={ref}
      // autoFocus does nothing inside a closed <details>, so a field marked data-autofocus gets focus when it opens.
      onToggle={(e) =>
        e.currentTarget.open &&
        e.currentTarget.querySelector<HTMLElement>("[data-autofocus]")?.focus()
      }
      className="group/pop relative"
    >
      <summary
        aria-label={label}
        className={cn(
          "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden",
          triggerClassName,
        )}
      >
        {trigger}
      </summary>
      <div
        // Close after a form inside is sent or a link inside is followed (plain <details> stays open).
        onSubmit={() =>
          closeOnSubmit && ref.current && (ref.current.open = false)
        }
        onClick={(e) =>
          ref.current &&
          (e.target as HTMLElement).closest("a, [data-close]") &&
          (ref.current.open = false)
        }
        className={cn(
          "absolute z-20 mt-2 origin-top-left rounded-xl border bg-card p-3 text-card-foreground shadow-md motion-safe:animate-[pop-in_150ms_cubic-bezier(0.23,1,0.32,1)]",
          panelClassName,
        )}
      >
        {children}
      </div>
    </details>
  );
}
