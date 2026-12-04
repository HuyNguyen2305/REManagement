import { FileText, Trash2 } from "lucide-react";
import Link from "next/link";
import { CommentCount } from "@/components/files/comment-count";
import { RowMenu, RowMenuItem } from "@/components/files/row-menu";
import { TrashButton } from "@/components/files/trash-button";
import { formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export type DocItem = {
  id: string;
  title: string;
  preview: string;
  postedAt: Date | null; // null = the viewer's own draft
  createdAt: Date;
  authorName: string;
  commentCount: number;
};

const NO_TITLE = "Untitled doc";

// A draft opens in the editor (it has no page yet); a posted doc opens its page.
const hrefOf = (d: DocItem, base: string) =>
  `${base}/d/${d.id}${d.postedAt ? "" : "/edit"}`;

const Draft = () => (
  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
    Draft
  </span>
);

// A doc as a row of the list view. Only a posted doc can go to the trash (a draft is thrown away with "Never mind").
export function DocRow({
  doc,
  base,
  trash,
}: {
  doc: DocItem;
  base: string;
  trash: () => Promise<void>;
}) {
  const title = doc.title || NO_TITLE;
  return (
    <li
      data-name={`${title} ${doc.preview}`}
      className="group relative flex items-center gap-3 border-b py-3 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5"
    >
      <Link
        href={hrefOf(doc, base)}
        aria-label={`Open ${title}`}
        className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      />
      {doc.postedAt && (
        <RowMenu name={title}>
          <RowMenuItem
            action={trash}
            icon={<Trash2 aria-hidden className="size-4" />}
          >
            Put in the trash
          </RowMenuItem>
        </RowMenu>
      )}
      <span className="flex size-24 shrink-0 items-center justify-center text-muted-foreground">
        <FileText aria-hidden className="size-16" strokeWidth={1} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2">
          <span className="truncate text-lg font-semibold">{title}</span>
          {!doc.postedAt && <Draft />}
        </p>
        {doc.preview && (
          <p className="truncate text-sm text-muted-foreground">
            {doc.preview}
          </p>
        )}
        <p className="truncate text-sm text-muted-foreground">
          {doc.authorName} · {formatShortDate(doc.postedAt ?? doc.createdAt)}
        </p>
      </div>
      <CommentCount n={doc.commentCount} />
    </li>
  );
}

// A doc as a tile of the grid view: title, a few lines of the body, who wrote it and when, and the comment count.
export function DocTile({
  doc,
  base,
  trash,
  tile,
  stretched,
  actions,
}: {
  doc: DocItem;
  base: string;
  trash: () => Promise<void>;
  tile: string;
  stretched: string;
  actions: string;
}) {
  const title = doc.title || NO_TITLE;
  return (
    <li data-name={`${title} ${doc.preview}`} className={tile}>
      <Link
        href={hrefOf(doc, base)}
        aria-label={`Open ${title}`}
        className={cn(
          stretched,
          "z-0 transition-colors group-hover:bg-muted/60",
        )}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-1.5 p-4">
        <p className="text-xs text-muted-foreground">
          {doc.authorName} · {formatShortDate(doc.postedAt ?? doc.createdAt)}
        </p>
        <p title={title} className="line-clamp-2 font-semibold break-words">
          {title}
        </p>
        <p className="line-clamp-4 text-sm break-words text-muted-foreground">
          {doc.preview}
        </p>
        {!doc.postedAt && (
          <span className="mt-auto self-start">
            <Draft />
          </span>
        )}
      </div>
      <CommentCount n={doc.commentCount} corner />
      {doc.postedAt && (
        <div className={actions}>
          <TrashButton action={trash} name={title} />
        </div>
      )}
    </li>
  );
}
