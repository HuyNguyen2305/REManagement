// The one size for every control in a tool's toolbar row (+ New, sort, filter): 36px on a desktop, 44px on a phone.
// min-h-0 beats the 44px minimum a Popover's trigger carries, so a menu button and a plain link end up the same height.
export const TOOLBAR_NEW =
  "inline-flex h-9 min-h-0 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-md outline-none transition-[background-color,scale] duration-150 ease-out hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] motion-reduce:transition-none max-sm:h-11";

export const TOOLBAR_SELECT =
  "h-9 min-h-0 gap-1.5 rounded-lg border border-input bg-card px-3 text-sm font-medium hover:bg-muted max-sm:h-11";
