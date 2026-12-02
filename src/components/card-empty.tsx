import { ToolIcon } from "@/components/tool-icon";
import type { ToolKind } from "@/lib/tools";
import { cn } from "@/lib/utils";

// The square white card every tool preview on the project page sits in.
export const PREVIEW_CARD =
  "aspect-square overflow-hidden rounded-xl border bg-card transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/60 group-hover:shadow-md motion-reduce:transition-none";

// A tool with nothing in it yet: its icon, what is missing, and the first step (the same as the card's Add button).
export function CardEmpty({
  kind,
  title,
  hint,
}: {
  kind: ToolKind;
  title: string;
  hint: string;
}) {
  return (
    <div
      className={cn(
        PREVIEW_CARD,
        "flex flex-col items-center justify-center gap-1 border-dashed p-6 text-center",
      )}
    >
      <ToolIcon id={kind} className="mb-1 size-8 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  );
}
