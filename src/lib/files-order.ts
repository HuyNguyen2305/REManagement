export type FilesSort = "oldest" | "newest" | "name";

type Base = { name: string; at: number };
export type Entry<F, L, D> =
  | (Base & { kind: "file"; file: F })
  | (Base & { kind: "link"; link: L })
  | (Base & { kind: "doc"; doc: D });

// Files, links and docs in one list: oldest first (the order they were added, the default), newest first, or by name.
// A doc counts from the day it was posted (a draft, which only its author sees, from the day it was started).
// `keep` is for a small card: when there are more than fit, the newest `keep` are kept, and then ordered as asked.
export function orderEntries<
  F extends { name: string; createdAt: Date },
  L extends { title: string; createdAt: Date },
  D extends { title: string; createdAt: Date; postedAt: Date | null },
>(
  files: F[],
  links: L[],
  docs: D[],
  sort: FilesSort,
  keep?: number,
): Entry<F, L, D>[] {
  let all: Entry<F, L, D>[] = [
    ...files.map((file) => ({
      kind: "file" as const,
      file,
      name: file.name,
      at: file.createdAt.getTime(),
    })),
    ...links.map((link) => ({
      kind: "link" as const,
      link,
      name: link.title,
      at: link.createdAt.getTime(),
    })),
    ...docs.map((doc) => ({
      kind: "doc" as const,
      doc,
      name: doc.title || "Untitled doc",
      at: (doc.postedAt ?? doc.createdAt).getTime(),
    })),
  ];
  if (keep !== undefined && all.length > keep)
    all = all.sort((a, b) => b.at - a.at).slice(0, Math.max(0, keep));
  return all.sort((a, b) =>
    sort === "name"
      ? a.name.localeCompare(b.name, "vi")
      : sort === "newest"
        ? b.at - a.at
        : a.at - b.at,
  );
}
