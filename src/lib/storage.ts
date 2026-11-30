import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Files live in one private Supabase Storage bucket. Browsers upload straight to it on a signed link, never through a route.
export const BUCKET = "files";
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

export async function deleteObject(key: string) {
  const { error } = await bucket().remove([key]);
  if (error) throw new Error(error.message);
}
