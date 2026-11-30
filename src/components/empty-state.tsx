import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  className,
}: {
  title: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed p-6 text-center",
        className,
      )}
    >
      <p className="font-medium">{title}</p>
    </div>
  );
}
