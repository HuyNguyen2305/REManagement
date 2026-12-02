import { Check, ChevronDown, Plus } from "lucide-react";
import Link from "next/link";
import { FilterBox } from "@/components/files/filter-box";
import { Popover } from "@/components/popover";
import type { MessageSort } from "@/lib/messages";
import { cn } from "@/lib/utils";

const SORTS: [MessageSort, string][] = [
  ["newest", "Newest post"],
  ["comment", "Latest comment"],
  ["alpha", "Alphabetically (A-Z)"],
];
const ITEM =
  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9";
const SEGMENT =
  "flex h-9 items-center px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11";

// One row under the title, like Basecamp's: New message, All messages | Categories, Sort by, Filter.
export function MessageToolbar({
  base,
  categories,
  categoryId,
  sort,
  target,
}: {
  base: string; // /projects/<id>/messages
  categories: { id: string; emoji: string; name: string }[];
  categoryId?: string;
  sort: MessageSort;
  target: string;
}) {
  const href = (c?: string, s: MessageSort = sort) => {
    const q = new URLSearchParams();
    if (c) q.set("category", c);
    if (s !== "newest") q.set("sort", s);
    return q.size ? `${base}?${q}` : base;
  };
  const current = categories.find((c) => c.id === categoryId);

  return (
    <div className="mt-6 flex flex-wrap items-center gap-2">
      <Link
        href={`${base}/new`}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground shadow-md outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11"
      >
        <Plus aria-hidden className="size-4" />
        New message
      </Link>
      <div className="flex items-center rounded-lg border bg-card">
        <Link
          href={href(undefined)}
          aria-current={!current ? "true" : undefined}
          className={cn(
            SEGMENT,
            "rounded-l-lg",
            !current
              ? "bg-card font-semibold"
              : "bg-muted/60 text-muted-foreground",
          )}
        >
          All messages
        </Link>
        <Popover
          label="Categories"
          trigger={
            <span
              className={cn(
                SEGMENT,
                "gap-1 rounded-r-lg",
                current
                  ? "bg-card font-semibold"
                  : "bg-muted/60 text-muted-foreground",
              )}
            >
              {current ? `${current.emoji} ${current.name}` : "Categories"}
              <ChevronDown aria-hidden className="size-3.5" />
            </span>
          }
          triggerClassName="min-h-0"
          panelClassName="left-0 w-56 p-1"
        >
          {categories.map((c) => (
            <Link key={c.id} href={href(c.id)} className={ITEM}>
              <span aria-hidden>{c.emoji}</span>
              {c.name}
            </Link>
          ))}
          <Link href={`${base}/categories`} className={ITEM}>
            Edit categories…
          </Link>
        </Popover>
      </div>
      <Popover
        label="Sort by"
        trigger={
          <>
            {SORTS.find(([s]) => s === sort)![1]}
            <ChevronDown aria-hidden className="size-3.5" />
          </>
        }
        triggerClassName="h-9 gap-1 rounded-lg border bg-card px-3 text-sm min-h-0 max-sm:h-11"
        panelClassName="left-0 w-56 p-1"
      >
        <p className="px-3 py-1.5 text-sm font-semibold">Sort by…</p>
        {SORTS.map(([s, name]) => (
          <Link key={s} href={href(categoryId, s)} className={ITEM}>
            <span className="min-w-0 flex-1">{name}</span>
            {s === sort && <Check aria-hidden className="size-4" />}
          </Link>
        ))}
      </Popover>
      <FilterBox target={target} label="Filter messages" />
    </div>
  );
}
