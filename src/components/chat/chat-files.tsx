import { Download, File as FileIcon } from "lucide-react";
import type { ChatAttachment } from "@/lib/chat";
import { formatSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { downloadChatFile } from "@/server/chat/actions";

// The files on one chat message: a picture opens full size in a new tab; any other file is a chip that downloads.
export function ChatFiles({
  projectId,
  files,
  mine,
}: {
  projectId: string;
  files: ChatAttachment[];
  mine: boolean;
}) {
  if (files.length === 0) return null;
  return (
    <ul className="mt-1.5 flex flex-col gap-1.5">
      {files.map((f) => (
        <li key={f.id} className="min-w-0">
          {f.url ? (
            <a
              href={f.fullUrl ?? f.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${f.name}`}
              className="block w-fit max-w-full rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived signed link, not something next/image can optimise */}
              <img
                src={f.url}
                alt={f.name}
                loading="lazy"
                decoding="async"
                className="max-h-60 max-w-full rounded-lg object-contain"
              />
            </a>
          ) : (
            <form action={downloadChatFile.bind(null, projectId, f.id)}>
              <button
                type="submit"
                title={`Download ${f.name}`}
                className={cn(
                  "flex w-full max-w-72 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:min-h-11",
                  mine
                    ? "bg-white/60 hover:bg-white/80"
                    : "bg-white hover:bg-white/80",
                )}
              >
                <FileIcon
                  aria-hidden
                  className="size-5 shrink-0 text-muted-foreground"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{f.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {formatSize(f.size)}
                  </span>
                </span>
                <Download
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
