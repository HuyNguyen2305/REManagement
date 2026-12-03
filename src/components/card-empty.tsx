import { PREVIEW_CARD } from "@/components/preview-card";
import { ToolIcon } from "@/components/tool-icon";
import type { ToolKind } from "@/lib/tools";
import { cn } from "@/lib/utils";

// A tool with nothing in it yet: its icon, what is missing, and the first step (the same as the card's Add button).
export function CardEmpty({
  kind,
  title,
  hint,
  className,
}: {
  kind: ToolKind;
  title: string;
  hint: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        PREVIEW_CARD,
        "flex flex-col items-center justify-center gap-1 border-dashed p-6 text-center",
        className,
      )}
    >
      <ToolIcon id={kind} className="mb-1 size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
