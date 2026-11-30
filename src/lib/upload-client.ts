import { abortUpload, startUpload } from "@/server/files/uploads";

const TRIES = 3;

// One PUT to the signed link. XHR (not fetch) so we get upload progress. Supabase expects multipart form data.
function put(
  url: string,
  file: File,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.upload.onprogress = (e) => onProgress(e.loaded / file.size);
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Upload failed (${xhr.status})`));
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.onabort = () => reject(new DOMException("Cancelled", "AbortError"));
    signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", file);
    xhr.send(form);
  });
}

// Uploads a file (up to 50 MB), retrying on a network or server error. Returns the storage key.
// On failure or cancel it removes whatever was stored.
export async function uploadFile(
  projectId: string,
  file: File,
  options: {
    onProgress?: (fraction: number) => void;
    signal?: AbortSignal;
  } = {},
) {
  const { key, url } = await startUpload(projectId, { size: file.size });
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        await put(url, file, (f) => options.onProgress?.(f), options.signal);
        return { key, size: file.size };
      } catch (error) {
        if (options.signal?.aborted || attempt >= TRIES) throw error;
        options.onProgress?.(0);
      }
    }
  } catch (error) {
    await abortUpload(projectId, key).catch(() => {});
    throw error;
  }
}
