import { statusOf } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

export function StatusChip({ status }: { status: string }) {
  const s = statusOf(status);
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        s.chip,
      )}
    >
      <span aria-hidden className={cn("size-2 rounded-full", s.dot)} />
      {s.name}
    </span>
  );
}
