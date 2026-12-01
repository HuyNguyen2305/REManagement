// What the file page can show inline. SVG is left out on purpose: it can carry scripts.
const IMAGES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
]);

// The storage key to show a file's picture from: its small copy when it has one, else the original.
export const previewKey = (f: {
  storageKey: string;
  thumbKey: string | null;
}) => f.thumbKey ?? f.storageKey;

export function previewKind(mimeType: string) {
  const type = mimeType.toLowerCase();
  if (IMAGES.has(type)) return "image" as const;
  if (type === "application/pdf") return "pdf" as const;
  return null;
}
