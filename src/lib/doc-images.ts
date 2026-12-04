// Pictures in a doc: what can be uploaded, and how the body points at one.
export const DOC_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];
export const DOC_IMAGE_MAX = 10 * 1024 * 1024; // 10 MB each

// The body holds <img data-image="id"> (the sanitiser keeps nothing else), never an address.
export const IMAGE_TAG = /<img data-image="([0-9a-f-]{36})"[^>]*>/g;
