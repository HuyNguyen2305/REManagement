import { File as FileIcon, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

// The little picture for a file: the image itself when it is one, else a type icon with its extension.
export function FileThumb({
  url,
  name,
  mimeType,
  className,
}: {
  url?: string;
  name: string;
  mimeType: string;
  className?: string;
}) {
  if (url)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed link, not something next/image can optimise
      <img
        src={url}
        alt=""
        loading="lazy"
        decoding="async"
        className={cn("size-full object-cover", className)}
      />
    );
  const ext = name.includes(".") ? name.split(".").pop()!.slice(0, 4) : "";
  const Icon = mimeType === "application/pdf" ? FileText : FileIcon;
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-full flex-col items-center justify-center gap-1 text-muted-foreground",
        className,
      )}
    >
      <Icon className="size-1/3 min-h-4 min-w-4" strokeWidth={1.5} />
      {ext && (
        <span className="text-[0.65em] font-semibold tracking-wide uppercase">
          {ext}
        </span>
      )}
    </span>
  );
}
