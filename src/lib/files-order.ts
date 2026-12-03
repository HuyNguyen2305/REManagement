export type FilesSort = "oldest" | "newest" | "name";

export type Entry<F, L> =
  | { file: F; link: null; name: string; at: number }
  | { file: null; link: L; name: string; at: number };

// Files and Google links in one list: oldest first (the order they were added, the default), newest first, or by name.
// `keep` is for a small card: when there are more than fit, the newest `keep` are kept, and then ordered as asked.
export function orderEntries<
  F extends { name: string; createdAt: Date },
  L extends { title: string; createdAt: Date },
>(files: F[], links: L[], sort: FilesSort, keep?: number): Entry<F, L>[] {
  let all: Entry<F, L>[] = [
    ...files.map((file) => ({
      file,
      link: null,
      name: file.name,
      at: file.createdAt.getTime(),
    })),
    ...links.map((link) => ({
      file: null,
      link,
      name: link.title,
      at: link.createdAt.getTime(),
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
