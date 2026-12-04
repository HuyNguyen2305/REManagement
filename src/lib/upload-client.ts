import { makeThumbnail } from "@/lib/thumbnail";
import { addDocImage, startDocImage } from "@/server/docs/images";
import { abortUpload, startUpload } from "@/server/files/uploads";

const TRIES = 3;

// One PUT to the signed link. XHR (not fetch) so we get upload progress. Supabase expects multipart form data.
function put(
  url: string,
  file: Blob,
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

// An image also gets a small copy for the Files grid. It is best effort: any failure just means no thumbnail.
async function uploadThumbnail(projectId: string, file: File) {
  const thumb = await makeThumbnail(file);
  if (!thumb) return undefined;
  try {
    const { key, url } = await startUpload(projectId, { size: thumb.size });
    try {
      await put(url, thumb, () => {});
      return key;
    } catch {
      await abortUpload(projectId, key).catch(() => {});
    }
  } catch {}
  return undefined;
}

// Uploads a file (up to 50 MB), retrying on a network or server error. Returns the storage key (and the thumbnail's, for images).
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
        return {
          key,
          size: file.size,
          thumbKey: await uploadThumbnail(projectId, file),
        };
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

// A picture for a doc's body (up to 10 MB). Returns the id the body will hold, or a message to show.
export async function uploadDocImage(
  projectId: string,
  docId: string,
  file: File,
): Promise<{ id: string } | { error: string }> {
  try {
    const started = await startDocImage(projectId, docId, {
      size: file.size,
      type: file.type,
    });
    if ("error" in started) return started;
    try {
      await put(started.url, file, () => {});
    } catch {
      await abortUpload(projectId, started.key).catch(() => {});
      return { error: "The picture didn't upload. Try again." };
    }
    const added = await addDocImage(projectId, docId, started.key, file.size);
    if ("error" in added)
      await abortUpload(projectId, started.key).catch(() => {});
    return added;
  } catch {
    return { error: "The picture didn't upload. Try again." };
  }
}
