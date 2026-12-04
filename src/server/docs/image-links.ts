import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { documentImages } from "@/db/schema";
import { IMAGE_TAG } from "@/lib/doc-images";
import { signPreviews } from "@/lib/storage";

// Gives each <img data-image="id"> in a doc's body a short-lived signed link. Only ids that belong to this doc get one; any
// other id (pasted from another doc or project) is left as a picture with no source.
export async function withImageLinks(docId: string, html: string) {
  const ids = [...new Set([...html.matchAll(IMAGE_TAG)].map((m) => m[1]))];
  if (!ids.length) return html;
  const rows = await db
    .select({ id: documentImages.id, key: documentImages.storageKey })
    .from(documentImages)
    .where(
      and(
        eq(documentImages.documentId, docId),
        inArray(documentImages.id, ids),
      ),
    );
  const links = await signPreviews(rows.map((r) => r.key));
  const src = new Map(rows.map((r) => [r.id, links.get(r.key)]));
  return html.replace(IMAGE_TAG, (tag, id: string) => {
    const url = src.get(id);
    return url ? `<img data-image="${id}" src="${url}" alt="">` : tag;
  });
}
