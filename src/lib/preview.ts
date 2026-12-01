// What the file page can show inline. SVG is left out on purpose: it can carry scripts.
const IMAGES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
  "image/avif",
]);

export function previewKind(mimeType: string) {
  const type = mimeType.toLowerCase();
  if (IMAGES.has(type)) return "image" as const;
  if (type === "application/pdf") return "pdf" as const;
  return null;
}
