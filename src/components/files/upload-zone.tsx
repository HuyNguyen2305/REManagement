"use client";

import { X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { NewMenu } from "@/components/files/new-menu";
import { formatSize } from "@/lib/format";
import { uploadFile } from "@/lib/upload-client";
import { MAX_FILE_SIZE } from "@/lib/upload-keys";
import { cn } from "@/lib/utils";
import { saveFile } from "@/server/files/actions";
import { abortUpload } from "@/server/files/uploads";

type Item = {
  id: number;
  name: string;
  size: number;
  progress: number;
  error?: string;
  abort: AbortController;
};

let nextId = 0;

// The "+ New…" menu (upload or new folder), drag-and-drop over the whole file list, and a progress row per file (with cancel).
// The browser sends each file straight to storage; saveFile then records it.
export function UploadZone({
  projectId,
  toolId,
  folderId,
  toolbar,
  openNew,
  children,
}: {
  projectId: string;
  toolId: string;
  folderId: string | null;
  toolbar?: React.ReactNode;
  openNew?: boolean; // the project card's "Upload a file" link opens the New… menu
  children: React.ReactNode;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [over, setOver] = useState(false);

  const patch = (id: number, change: Partial<Item>) =>
    setItems((all) => all.map((i) => (i.id === id ? { ...i, ...change } : i)));
  const remove = (id: number) =>
    setItems((all) => all.filter((i) => i.id !== id));

  async function send(file: File) {
    const id = nextId++;
    const abort = new AbortController();
    const base = { id, name: file.name, size: file.size, abort };
    if (file.size < 1 || file.size > MAX_FILE_SIZE) {
      setItems((all) => [
        ...all,
        {
          ...base,
          progress: 0,
          error: file.size < 1 ? "Empty file." : "Over 50 MB.",
        },
      ]);
      return;
    }
    setItems((all) => [...all, { ...base, progress: 0 }]);
    let key = "";
    let thumbKey: string | undefined;
    try {
      ({ key, thumbKey } = await uploadFile(projectId, file, {
        signal: abort.signal,
        onProgress: (progress) => patch(id, { progress }),
      }));
      await saveFile(projectId, toolId, folderId, {
        key,
        name: file.name,
        size: file.size,
        type: file.type,
        thumbKey,
      });
      remove(id);
      router.refresh();
    } catch (error) {
      // The file reached storage but was not recorded: remove it so no orphan stays.
      if (key) await abortUpload(projectId, key, thumbKey).catch(() => {});
      if (abort.signal.aborted) return remove(id);
      patch(id, {
        error: error instanceof Error ? error.message : "Upload failed.",
      });
    }
  }

  async function sendAll(list: FileList | null) {
    // Sequential: keeps the connection for one file at a time, and the list order matches what was picked.
    for (const file of Array.from(list ?? [])) await send(file);
  }

  return (
    <div
      className="relative"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void sendAll(e.dataTransfer.files);
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <NewMenu
          projectId={projectId}
          toolId={toolId}
          parentId={folderId}
          onUpload={() => input.current?.click()}
          defaultOpen={openNew}
        />
        {toolbar}
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            void sendAll(e.target.files);
            e.target.value = ""; // so picking the same file again still fires
          }}
        />
      </div>

      {items.length > 0 && (
        <ul className="mt-4 divide-y rounded-xl border bg-card">
          {items.map((i) => (
            <li key={i.id} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <p title={i.name} className="truncate text-sm font-medium">
                  {i.name}
                </p>
                {i.error ? (
                  <p role="alert" className="text-sm text-destructive">
                    {i.error}
                  </p>
                ) : (
                  <div
                    role="progressbar"
                    aria-label={`Uploading ${i.name}`}
                    aria-valuenow={Math.round(i.progress * 100)}
                    className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full origin-left bg-primary transition-transform duration-150 ease-out motion-reduce:transition-none"
                      style={{ transform: `scaleX(${i.progress})` }}
                    />
                  </div>
                )}
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatSize(i.size)}
              </span>
              <button
                type="button"
                aria-label={i.error ? `Dismiss ${i.name}` : `Cancel ${i.name}`}
                onClick={() => (i.error ? remove(i.id) : i.abort.abort())}
                className="flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6">{children}</div>

      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute -inset-2 rounded-xl border-2 border-dashed border-primary bg-primary/5 opacity-0 transition-opacity duration-150 motion-reduce:transition-none",
          over && "opacity-100",
        )}
      />
    </div>
  );
}
