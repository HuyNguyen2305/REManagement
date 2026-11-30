import { splitParts } from "@/lib/upload-keys";
import {
  abortUpload,
  completeUpload,
  startUpload,
} from "@/server/files/uploads";

const PARALLEL_PARTS = 4;
const TRIES_PER_PART = 3;

// One part, straight to R2 on its signed link. XHR (not fetch) so we get upload progress. Returns the part's ETag.
function putPart(
  url: string,
  body: Blob,
  onBytes: (loaded: number) => void,
  signal?: AbortSignal,
) {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => onBytes(e.loaded);
    xhr.onload = () => {
      const etag = xhr.getResponseHeader("ETag"); // needs ExposeHeaders: ETag in the bucket's CORS rule
      if (xhr.status >= 200 && xhr.status < 300 && etag) resolve(etag);
      else reject(new Error(`Part upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}

// Uploads a file of any size to R2 in 16 MB parts, four at a time, retrying a failed part. Returns the storage key.
// On failure or cancel it tells R2 to drop the parts already sent.
export async function uploadFile(
  projectId: string,
  file: File,
  options: {
    onProgress?: (fraction: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const { key, uploadId, partSize, partUrls } = await startUpload(projectId, {
    name: file.name,
    size: file.size,
    type: file.type,
  });
  const ranges = splitParts(file.size, partSize);
  // One controller for this upload: when any part fails for good (or the caller cancels), stop the parts still in flight.
  const controller = new AbortController();
  options.signal?.addEventListener("abort", () => controller.abort(), {
    once: true,
  });
  const sent = new Array<number>(ranges.length).fill(0);
  const etags = new Array<string>(ranges.length);
  const report = () =>
    options.onProgress?.(sent.reduce((a, b) => a + b, 0) / file.size);

  async function sendPart(i: number) {
    const body = file.slice(ranges[i].start, ranges[i].end);
    for (let attempt = 1; ; attempt++) {
      try {
        etags[i] = await putPart(
          partUrls[i],
          body,
          (loaded) => {
            sent[i] = loaded;
            report();
          },
          controller.signal,
        );
        sent[i] = body.size;
        report();
        return;
      } catch (error) {
        if (controller.signal.aborted || attempt >= TRIES_PER_PART) throw error;
        sent[i] = 0;
      }
    }
  }

  try {
    let next = 0;
    await Promise.all(
      Array.from(
        { length: Math.min(PARALLEL_PARTS, ranges.length) },
        async () => {
          while (next < ranges.length) await sendPart(next++);
        },
      ),
    );
    await completeUpload(
      projectId,
      key,
      uploadId,
      etags.map((etag, i) => ({ partNumber: i + 1, etag })),
    );
    return { key, size: file.size };
  } catch (error) {
    controller.abort();
    await abortUpload(projectId, key, uploadId).catch(() => {});
    throw error;
  }
}
