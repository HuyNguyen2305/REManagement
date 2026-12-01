import { MoreVertical } from "lucide-react";
import { Popover } from "@/components/popover";

// The vertical "⋮" at the left of a list row: shows on hover or focus (always on touch screens, which have no hover)
// and opens a small menu. On wider screens it hangs in the margin left of the row, so the pictures line up with the "New…" button. Children are <RowMenuItem> forms. Sits above the row's stretched link (relative z-10).
export function RowMenu({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative z-10 has-[details[open]]:z-30 sm:absolute sm:top-1/2 sm:right-full sm:-translate-y-1/2">
      <Popover
        label={`Options for ${name}`}
        trigger={<MoreVertical aria-hidden className="size-4" />}
        triggerClassName="size-11 justify-center rounded-full text-foreground/70 opacity-0 transition-opacity duration-150 hover:bg-muted hover:text-foreground group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none sm:size-9 [[open]>&]:opacity-100"
        panelClassName="left-0 w-48 p-1"
      >
        {children}
      </Popover>
    </div>
  );
}

// One menu entry: a form button wired to a server action.
export function RowMenuItem({
  action,
  icon,
  children,
}: {
  action: () => Promise<void>;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <form action={action}>
      <button
        type="submit"
        className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-sm outline-none hover:bg-muted focus-visible:bg-muted sm:min-h-9"
      >
        {icon}
        {children}
      </button>
    </form>
  );
}
