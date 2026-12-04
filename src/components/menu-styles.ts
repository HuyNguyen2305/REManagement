// Menu class strings. Kept out of tool-menu.tsx (a client file) on purpose: a server component that imports a string from a
// client file gets a reference, not the string, and its menu rows lose all their styles.

// Menu rows, like Basecamp's: text indented so an icon can sit in the left margin; items that open something end in "…".
export const MENU_ITEM =
  "relative flex min-h-11 w-full items-center rounded-md py-2 pr-3 pl-9 text-left text-sm transition-colors duration-100 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none sm:min-h-9";

// The same item for menus whose rows carry their own icon (no gutter on the left).
export const MENU_ROW =
  "flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm transition-colors duration-100 outline-none hover:bg-muted focus-visible:bg-muted motion-reduce:transition-none sm:min-h-9";

// The "…" button of a tool page: greys while its menu is open.
export const MENU_TRIGGER =
  "min-w-11 justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground group-open/pop:bg-muted group-open/pop:text-foreground";
export const MENU_PANEL = "right-0 w-60 origin-top-right p-1.5";
