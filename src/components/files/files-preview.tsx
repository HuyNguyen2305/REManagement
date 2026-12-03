import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { Folder } from "lucide-react";
import { DriveLinkIcon } from "@/components/files/drive-link-icon";
import { FileThumb } from "@/components/files/file-thumb";
import { cn } from "@/lib/utils";

export type PreviewTile =
  | { kind: "folder"; id: string; name: string }
  | { kind: "file"; id: string; name: string; mimeType: string; url?: string }
  | { kind: "link"; id: string; name: string; linkKind: string };

// The Files card on the project page, like Basecamp's: a flush 3x3 grid of the tool's top level (folders first, then files).
// Images show as pictures; everything else is an icon tile with its name.
export function FilesPreview({ tiles }: { tiles: PreviewTile[] }) {
  if (tiles.length === 0)
    return (
      <CardEmpty
        kind="files"
        title="No files yet"
        hint="Drop files here or add one"
      />
    );
  return (
    <ul className={cn(PREVIEW_CARD, "grid grid-cols-3 grid-rows-3")}>
      {tiles.map((t) => (
        <li
          key={t.id}
          title={t.name}
          className="relative min-h-0 min-w-0 overflow-hidden border-r border-b border-foreground/[0.07] [&:nth-child(3n)]:border-r-0 [&:nth-child(n+7)]:border-b-0"
        >
          {t.kind === "file" && t.url ? (
            <FileThumb url={t.url} name={t.name} mimeType={t.mimeType} />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 p-1.5 text-center">
              {t.kind === "folder" ? (
                <Folder
                  aria-hidden
                  className="size-1/3 min-h-5 min-w-5 text-muted-foreground"
                  strokeWidth={1.25}
                />
              ) : t.kind === "link" ? (
                <DriveLinkIcon
                  kind={t.linkKind}
                  className="size-1/3 min-h-5 min-w-5"
                />
              ) : (
                <div className="size-1/3 min-h-5 min-w-5">
                  <FileThumb
                    name={t.name}
                    mimeType={t.mimeType}
                    className="text-[0.6rem]"
                  />
                </div>
              )}
              <span className="line-clamp-2 w-full text-xs leading-tight font-semibold break-words">
                {t.name}
              </span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
