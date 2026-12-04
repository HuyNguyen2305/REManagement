import { CardEmpty } from "@/components/card-empty";
import { PREVIEW_CARD } from "@/components/preview-card";
import { FileText, Folder } from "lucide-react";
import { DriveLinkIcon } from "@/components/files/drive-link-icon";
import { FileThumb } from "@/components/files/file-thumb";
import { cn } from "@/lib/utils";

// How many items fit the square card: a 3x3 grid, or seven list rows.
export const FILES_CARD_ITEMS = { grid: 9, list: 7 } as const;

export type PreviewTile = { id: string; name: string; meta?: string } & (
  | { kind: "folder" }
  | { kind: "file"; mimeType: string; url?: string }
  | { kind: "link"; linkKind: string }
  | { kind: "doc" }
);

// The Docs & Files card on the project page, in the tool's own view (its Grid/List switch): the tool's top level, folders first,
// then files, links and docs in the order they were added. An image shows its own picture.
export function FilesPreview({
  tiles,
  view,
}: {
  tiles: PreviewTile[];
  view: "grid" | "list";
}) {
  if (tiles.length === 0)
    return (
      <CardEmpty
        kind="files"
        title="No files yet"
        hint="Drop files here or add one"
      />
    );
  if (view === "list")
    return (
      <ul className={cn(PREVIEW_CARD, "flex flex-col")}>
        {tiles.map((t) => (
          <li
            key={t.id}
            title={t.name}
            className="flex max-h-14 min-h-0 flex-1 items-center gap-2.5 border-b border-foreground/[0.07] px-3 last:border-b-0"
          >
            <span className="flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md text-muted-foreground">
              <Icon t={t} className="size-6" thumb="text-[0.5rem]" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm leading-tight font-semibold">
                {t.name}
              </span>
              {t.meta && (
                <span className="block truncate text-xs leading-tight text-muted-foreground">
                  {t.meta}
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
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
            <div className="flex size-full flex-col items-center justify-center gap-1 p-1.5 text-center text-muted-foreground">
              <Icon
                t={t}
                className="size-1/3 min-h-5 min-w-5"
                thumb="text-[0.6rem]"
              />
              <span className="line-clamp-2 w-full text-xs leading-tight font-semibold break-words text-foreground">
                {t.name}
              </span>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

// The icon of a tile: a folder, a doc, a link's service icon, or the file's own picture or type icon.
function Icon({
  t,
  className,
  thumb,
}: {
  t: PreviewTile;
  className: string;
  thumb: string;
}) {
  if (t.kind === "folder")
    return <Folder aria-hidden className={className} strokeWidth={1.25} />;
  if (t.kind === "doc")
    return <FileText aria-hidden className={className} strokeWidth={1.25} />;
  if (t.kind === "link")
    return <DriveLinkIcon kind={t.linkKind} className={className} />;
  return (
    <span className={cn("block", className)}>
      <FileThumb
        url={t.url}
        name={t.name}
        mimeType={t.mimeType}
        className={thumb}
      />
    </span>
  );
}
