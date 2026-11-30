import { cn } from "@/lib/utils";

// The working panel: one flat notebook column from the top bar down to the bottom bar, like Basecamp's.
// Grid and colours: `workspace` in globals.css. pb-20 clears the fixed bottom bar.
export function Workspace({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "workspace min-h-[calc(100dvh-3.5rem)] border-x border-paper-foreground/15 px-4 pb-20 sm:px-8",
        className,
      )}
    >
      {children}
    </div>
  );
}

// The panel's top row: back or action buttons, with a thin line under it.
export function PanelBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-4 flex min-h-14 items-center justify-between gap-3 border-b border-paper-foreground/15 px-4 sm:-mx-8 sm:px-8">
      {children}
    </div>
  );
}
