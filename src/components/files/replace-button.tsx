"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/lib/upload-client";
import { MAX_FILE_SIZE } from "@/lib/upload-keys";
import { replaceFile } from "@/server/files/actions";
import { abortUpload } from "@/server/files/uploads";

// "Replace with a new version": picks one file, sends it straight to storage, then records it as the newest version.
export function ReplaceButton({
  projectId,
  fileId,
}: {
  projectId: string;
  fileId: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");

  async function send(file: File) {
    setError("");
    if (file.size < 1 || file.size > MAX_FILE_SIZE)
      return setError(file.size < 1 ? "Empty file." : "Over 50 MB.");
    setProgress(0);
    let key = "";
    let thumbKey: string | undefined;
    try {
      ({ key, thumbKey } = await uploadFile(projectId, file, {
        onProgress: setProgress,
      }));
      await replaceFile(projectId, fileId, {
        key,
        size: file.size,
        type: file.type,
        thumbKey,
      });
      router.refresh();
    } catch (e) {
      if (key) await abortUpload(projectId, key, thumbKey).catch(() => {});
      setError(e instanceof Error ? e.message : "Upload failed.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        type="button"
        variant="outline"
        disabled={progress !== null}
        onClick={() => input.current?.click()}
        className="max-sm:h-11"
      >
        <Upload aria-hidden />
        {progress === null
          ? "Replace with a new version"
          : `Uploading ${Math.round(progress * 100)}%`}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void send(file);
        }}
      />
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
