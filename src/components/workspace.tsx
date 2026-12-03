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
        "workspace min-h-[calc(100dvh-3.5rem)] rounded-t-xl border-x border-paper-foreground/10 px-4 pb-16 shadow-[0_0_48px_rgb(0_0_0/0.14)] sm:px-10",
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
    <div className="sticky top-0 z-20 -mx-4 flex min-h-14 items-center justify-between gap-3 rounded-t-xl border-b border-paper-foreground/15 bg-paper px-4 sm:-mx-10 sm:px-10">
      {children}
    </div>
  );
}

// Every page inside the app uses this width, so the panel never jumps between pages.
// Only a tool that really needs more room (a wide calendar, say) passes `wide`.
export function PageFrame({
  wide,
  children,
}: {
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main
      className={cn("mx-auto w-full", wide ? "max-w-[90rem]" : "max-w-[76rem]")}
    >
      {children}
    </main>
  );
}
