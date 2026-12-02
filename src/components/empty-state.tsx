import { cn } from "@/lib/utils";

// A dotted box with one bold line. Optional icon and a grey line under it, like Basecamp's empty tools.
export function EmptyState({
  title,
  text,
  icon,
  className,
}: {
  title: string;
  text?: string;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed p-6",
        icon ? "flex items-start gap-3" : "text-center",
        className,
      )}
    >
      {icon && <span className="mt-0.5 text-muted-foreground">{icon}</span>}
      <div>
        <p className="font-medium">{title}</p>
        {text && <p className="mt-1 text-muted-foreground">{text}</p>}
      </div>
    </div>
  );
}
