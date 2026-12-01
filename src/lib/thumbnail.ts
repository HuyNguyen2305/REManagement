import { previewKind } from "@/lib/preview";

const THUMB_MAX = 480; // longest side, px: sharp enough for a 96px tile on a 2x screen
const SMALL = 150 * 1024; // an image this small is its own thumbnail

// Size to scale (w, h) down to so the longest side is at most `max`. Never scales up.
export function fitWithin(w: number, h: number, max = THUMB_MAX) {
  const scale = Math.min(1, max / Math.max(w, h));
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

// A small JPEG copy of an image for the Files grid, made in the browser. Null when the file isn't an image
// we preview, is already small, or the browser can't decode it (the grid then shows the original).
export async function makeThumbnail(file: File): Promise<Blob | null> {
  if (previewKind(file.type) !== "image" || file.size <= SMALL) return null;
  try {
    const bitmap = await createImageBitmap(file);
    const { width, height } = fitWithin(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#fff"; // JPEG has no transparency: a transparent PNG would turn black
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
  } catch {
    return null;
  }
}
