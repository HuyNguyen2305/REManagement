import { StatusIcon } from "@/components/roadmap/status-icon";
import { statusOf } from "@/lib/roadmap";
import { cn } from "@/lib/utils";

// The one way a status is written out: its icon and name on a soft tint of its colour, dark text. The icon alone
// (a row marker, the Timeline names) is the short form of the same thing.
export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const s = statusOf(status);
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full pr-2.5 pl-1.5 text-xs font-medium whitespace-nowrap text-foreground",
        s.tint,
        className,
      )}
    >
      <StatusIcon status={status} className="size-3.5" />
      {s.name}
    </span>
  );
}
