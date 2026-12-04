"use client";

import { useCallback, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

// A native <details> that also closes on an outside tap and on Escape (plain <details> does neither). It grows in and fades out
// (timing: --dur-menu-in and --dur-menu-out in globals.css); every menu and popover in the app goes through here.
export function Popover({
  trigger,
  label,
  triggerClassName,
  panelClassName,
  closeOnSubmit = true,
  defaultOpen = false,
  onOpenChange,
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
  // Told when it opens or closes (a menu that changes its own content resets it when it closes).
  onOpenChange?: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (defaultOpen && ref.current) ref.current.open = true;
  }, [defaultOpen]);

  // Close with the fade-out; with reduced motion, at once.
  const close = useCallback(() => {
    const el = ref.current;
    if (!el?.open || el.dataset.closing !== undefined) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.open = false;
      return;
    }
    el.dataset.closing = "";
    // Done when the fade-out ends; the timer is only a safety net (a hidden tab never ends the animation).
    const panel = el.querySelector(":scope > .pop-panel");
    const v = getComputedStyle(el).getPropertyValue("--dur-menu-out").trim();
    const ms = (v.endsWith("ms") ? parseFloat(v) : parseFloat(v) * 1000) || 120;
    const onEnd = (e: Event) => e.target === panel && done();
    const done = () => {
      clearTimeout(timer);
      panel?.removeEventListener("animationend", onEnd);
      el.open = false;
      delete el.dataset.closing;
    };
    const timer = setTimeout(done, ms * 3);
    panel?.addEventListener("animationend", onEnd);
  }, []);

  useEffect(() => {
    const onEvent = (e: Event) => {
      const el = ref.current;
      if (!el?.open) return;
      const outside =
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !el.contains(e.target as Node);
      if (outside) close();
    };
    document.addEventListener("pointerdown", onEvent);
    document.addEventListener("keydown", onEvent);
    return () => {
      document.removeEventListener("pointerdown", onEvent);
      document.removeEventListener("keydown", onEvent);
    };
  }, [close]);

  return (
    <details
      ref={ref}
      // autoFocus does nothing inside a closed <details>, so a field marked data-autofocus gets focus when it opens.
      onToggle={(e) => {
        const open = e.currentTarget.open;
        if (open)
          e.currentTarget
            .querySelector<HTMLElement>("[data-autofocus]")
            ?.focus();
        onOpenChange?.(open);
      }}
      className="group/pop relative"
    >
      <summary
        aria-label={label}
        // A click on the trigger of an open menu closes it with the fade-out, not instantly.
        onClick={(e) => {
          if (ref.current?.open) {
            e.preventDefault();
            close();
          }
        }}
        className={cn(
          "flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden",
          triggerClassName,
        )}
      >
        {trigger}
      </summary>
      <div
        // Close after a form inside is sent or a link inside is followed (plain <details> stays open).
        onSubmit={() => closeOnSubmit && close()}
        onClick={(e) =>
          (e.target as HTMLElement).closest("a, [data-close]") && close()
        }
        className={cn(
          "pop-panel absolute z-20 mt-2 origin-top-left rounded-xl border bg-card p-3 text-card-foreground shadow-md",
          panelClassName,
        )}
      >
        {children}
      </div>
    </details>
  );
}
