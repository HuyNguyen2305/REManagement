import { File as FileIcon } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { formatShortDate } from "@/lib/format";

// The Files card on the project page: the newest files from every source in the project.
export function FilesPreview({
  files,
}: {
  files: { id: string; name: string; uploaderName: string; createdAt: Date }[];
}) {
  if (files.length === 0)
    return (
      <EmptyState
        title="No files yet"
        className={
          "flex min-h-[325px] items-center justify-center bg-card transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/30 group-hover:shadow-md motion-reduce:transition-none"
        }
      />
    );
  return (
    <ul className="min-h-[325px] divide-y rounded-xl border bg-card transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/30 group-hover:shadow-md motion-reduce:transition-none">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 px-4 py-3">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted">
            <FileIcon aria-hidden className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p title={f.name} className="truncate text-sm font-medium">
              {f.name}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {f.uploaderName} · {formatShortDate(f.createdAt)}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
