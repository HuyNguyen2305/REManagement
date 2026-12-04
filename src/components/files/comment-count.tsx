import { cn } from "@/lib/utils";

// Small blue circle with how many comments a file or doc has (nothing when none).
export function CommentCount({ n, corner }: { n: number; corner?: boolean }) {
  if (n === 0) return null;
  return (
    <span
      role="img"
      aria-label={`${n} ${n === 1 ? "comment" : "comments"}`}
      className={cn(
        "pointer-events-none flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground",
        corner && "absolute right-2 bottom-2",
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}
