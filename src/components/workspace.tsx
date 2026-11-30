import { cn } from "@/lib/utils";

// The notebook sheet that holds a page's features (grid and colours: `workspace` in globals.css).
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
        "workspace rounded-2xl border border-paper-foreground/15 p-4 shadow-sm sm:p-8",
        className,
      )}
    >
      {children}
    </div>
  );
}
