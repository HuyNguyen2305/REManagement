import { Link2 } from "lucide-react";
import { LinkIcon } from "@/components/links/link-icon";
import { driveKind } from "@/lib/links";
import { cn } from "@/lib/utils";

// The Google icon of a link's kind (Doc, Sheet, Slide, Drive) with Basecamp's little link badge at its foot, so a link
// never passes for a file. className sizes the box.
export function DriveLinkIcon({
  kind,
  className,
}: {
  kind: string;
  className: string;
}) {
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <LinkIcon
        service={driveKind(kind)?.service ?? "google-drive"}
        className="size-full"
      />
      <span
        aria-hidden
        className="absolute right-[-8%] bottom-[-4%] flex size-[34%] items-center justify-center rounded-full border bg-card text-muted-foreground"
      >
        <Link2 className="size-[60%]" />
      </span>
    </span>
  );
}
