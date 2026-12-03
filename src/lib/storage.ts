import "server-only";
import { chunk } from "@/lib/chunk";
import { createAdminClient } from "@/lib/supabase/admin";

// Files live in one private Supabase Storage bucket. Browsers upload straight to it on a signed link, never through a route.
const BUCKET = "files";
const DOWNLOAD_LINK_SECONDS = 5 * 60; // signed per click

const bucket = () => createAdminClient().storage.from(BUCKET);

// One-time upload link for exactly this key; the browser PUTs the file to `signedUrl`.
export async function signUpload(key: string) {
  const { data, error } = await bucket().createSignedUploadUrl(key);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

// filename becomes the download's name (UTF-8, so Vietnamese is fine).
export async function signDownload(key: string, filename: string) {
  const { data, error } = await bucket().createSignedUrl(
    key,
    DOWNLOAD_LINK_SECONDS,
    { download: filename },
  );
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

// Same as a download link but without the attachment header, so an <img> or <iframe> can show it.
export async function signPreview(key: string) {
  const { data, error } = await bucket().createSignedUrl(
    key,
    DOWNLOAD_LINK_SECONDS,
  );
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

// Preview links for many files in one round trip (the Files grid). Keys that fail are simply left out.
export async function signPreviews(keys: string[]) {
  if (keys.length === 0) return new Map<string, string>();
  const { data, error } = await bucket().createSignedUrls(
    keys,
    DOWNLOAD_LINK_SECONDS,
  );
  if (error) throw new Error(error.message);
  return new Map(
    data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : [])),
  );
}

export async function deleteObject(key: string) {
  const { error } = await bucket().remove([key]);
  if (error) throw new Error(error.message);
}

// Many files at once, up to 1,000 per request (Supabase's limit). A failed group is skipped, not fatal: stray files, nothing visible.
export async function deleteObjects(keys: string[]) {
  for (const group of chunk(keys, 1000))
    try {
      await bucket().remove(group);
    } catch {
      // keep going with the next group
    }
}
