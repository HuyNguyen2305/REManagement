import {
  ArrowDownUp,
  ChevronRight,
  Download,
  Folder,
  LayoutGrid,
  List,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { DocRow, DocTile } from "@/components/docs/doc-items";
import { CommentCount } from "@/components/files/comment-count";
import { DriveLinkIcon } from "@/components/files/drive-link-icon";
import { FileThumb } from "@/components/files/file-thumb";
import { FilterBox } from "@/components/files/filter-box";
import { RenameName } from "@/components/files/rename-name";
import { RowMenu, RowMenuItem } from "@/components/files/row-menu";
import { TrashButton } from "@/components/files/trash-button";
import { ClearAddParam } from "@/components/clear-add-param";
import { UploadZone } from "@/components/files/upload-zone";
import { Popover } from "@/components/popover";
import { ToolPageMenu } from "@/components/tool-page-menu";
import { TOOLBAR_SELECT } from "@/components/toolbar";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatShortDate, formatSize } from "@/lib/format";
import { driveKind } from "@/lib/links";
import { previewKey, previewKind } from "@/lib/preview";
import { orderEntries } from "@/lib/files-order";
import { signPreviews } from "@/lib/storage";
import { cn } from "@/lib/utils";
import { filesView } from "@/lib/tools";
import { requireTool } from "@/server/access";
import { setFilesView } from "@/server/projects/tools";
import { downloadFile } from "@/server/files/actions";
import { getFolderView } from "@/server/files/queries";
import { trashItem } from "@/server/files/trash";

const ITEMS = "files-items"; // id the Filter box looks inside

// Basecamp-style "Docs & Files": folders first, then files, as a grid of little pictures (or a list). /files is the root, /files/<folderId> a folder.
export default async function FilesPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string; folder?: string[] }>;
  searchParams: Promise<{ sort?: string; add?: string }>;
}) {
  const { id, toolId, folder } = await params;
  const query = await searchParams;
  // Oldest first is the default: the order things were added.
  const sort =
    query.sort === "name" || query.sort === "newest" ? query.sort : "oldest";
  const { user, project, tool } = await requireTool(id, toolId, "files");
  const list = filesView(tool.view) === "list"; // the team's Grid/List choice, saved on the tool
  if ((folder?.length ?? 0) > 1) notFound();
  const folderId = folder?.[0] ?? null;
  const view = await getFolderView(tool.id, folderId, { viewerId: user.id });
  if (!view) notFound();

  const here = view.path.at(-1);
  const parent = view.path.at(-2);
  const base = `/projects/${project.id}/files/${tool.id}`;
  const filesName = tool.name;
  const empty =
    view.subfolders.length === 0 &&
    view.files.length === 0 &&
    view.links.length === 0 &&
    view.docs.length === 0;

  // Files, links and docs share one order (oldest first by default).
  const entries = orderEntries(view.files, view.links, view.docs, sort);
  // One batch of signed links for the pictures; a failure just leaves the icons.
  const thumbs = await signPreviews(
    view.files
      .filter((f) => previewKind(f.mimeType) === "image")
      .map(previewKey),
  ).catch(() => new Map<string, string>());

  const current = `${base}${here ? `/${here.id}` : ""}`;
  // A link to `to` (this page by default) that keeps the sort choice.
  const link = (next: { sort?: string }, to = current) => {
    const s = next.sort ?? sort;
    return s !== "oldest" ? `${to}?sort=${s}` : to;
  };
  const backTo = here
    ? parent
      ? `${base}/${parent.id}`
      : base
    : `/projects/${project.id}`;

  const toolbar = (
    <>
      <Popover
        label="Sort"
        trigger={
          <>
            <ArrowDownUp aria-hidden className="size-4" />
            <span className="text-sm font-medium">
              {sort === "name"
                ? "Name"
                : sort === "newest"
                  ? "Newest"
                  : "Oldest"}
            </span>
          </>
        }
        triggerClassName={TOOLBAR_SELECT}
        panelClassName="left-0 w-44 p-1.5"
      >
        {(
          [
            ["oldest", "Oldest first"],
            ["newest", "Newest first"],
            ["name", "Name A–Z"],
          ] as const
        ).map(([value, label]) => (
          <Link
            key={value}
            href={link({ sort: value })}
            aria-current={sort === value ? "true" : undefined}
            className="flex min-h-11 items-center rounded-lg px-3 text-sm outline-none hover:bg-muted focus-visible:bg-muted aria-[current]:font-semibold sm:min-h-9"
          >
            {label}
          </Link>
        ))}
      </Popover>
      <FilterBox target={ITEMS} />
      <nav aria-label="View" className="flex rounded-lg border border-input">
        {(
          [
            ["grid", "Grid", LayoutGrid],
            ["list", "List", List],
          ] as const
        ).map(([value, label, Icon]) => (
          // Saves the team's choice on the tool; the home card follows it.
          <form
            key={value}
            action={setFilesView.bind(null, project.id, tool.id, value)}
            className="flex"
          >
            <button
              type="submit"
              aria-label={`${label} view`}
              title={`${label} view`}
              aria-current={(value === "list") === list ? "true" : undefined}
              className={cn(
                "flex size-9 items-center justify-center text-muted-foreground outline-none hover:text-foreground focus-visible:bg-muted aria-[current]:bg-muted aria-[current]:text-foreground max-sm:size-11",
                value === "grid" ? "rounded-l-[7px]" : "rounded-r-[7px]",
              )}
            >
              <Icon aria-hidden className="size-4" />
            </button>
          </form>
        ))}
      </nav>
    </>
  );

  const tile = "group relative -mt-px -ml-px aspect-square border bg-card";
  const stretched =
    "absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset";
  // Download and trash show on hover or focus (always on touch screens, which have no hover).
  const actions =
    "absolute top-2 right-2 z-10 flex rounded-full bg-card/90 opacity-0 shadow-sm transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none";

  return (
    <PageFrame>
      <Workspace>
        {query.add === "1" && <ClearAddParam />}
        <PanelBar>
          <BackLink
            href={here ? link({}, backTo) : backTo}
            label={here ? (parent?.name ?? filesName) : project.name}
          />
          <ToolPageMenu projectId={project.id} tool={tool} />
        </PanelBar>

        {here && (
          <nav aria-label="Folder path" className="mt-8">
            <ol className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
              <li>
                <Link
                  href={link({}, base)}
                  className="inline-flex min-h-11 items-center rounded-lg px-1 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {filesName}
                </Link>
              </li>
              {view.path.map((p, i) => (
                <li key={p.id} className="flex min-w-0 items-center gap-1">
                  <ChevronRight aria-hidden className="size-4 shrink-0" />
                  <Link
                    href={link({}, `${base}/${p.id}`)}
                    aria-current={
                      i === view.path.length - 1 ? "page" : undefined
                    }
                    title={p.name}
                    className="inline-flex min-h-11 max-w-[14rem] items-center truncate rounded-lg px-1 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {p.name}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>
        )}

        <h1
          className={`display-title min-w-0 text-2xl break-words sm:text-3xl ${here ? "mt-1" : "mt-8"}`}
        >
          {here ? (
            <RenameName
              kind="folder"
              projectId={project.id}
              id={here.id}
              name={here.name}
            />
          ) : (
            <RenameName
              kind="tool"
              projectId={project.id}
              id={tool.id}
              name={filesName}
            />
          )}
        </h1>

        <div className="mt-6">
          <UploadZone
            projectId={project.id}
            toolId={tool.id}
            folderId={here?.id ?? null}
            toolbar={toolbar}
            openNew={query.add === "1"}
          >
            {empty ? (
              <EmptyState title="Drop files here or press New…" />
            ) : list ? (
              <ul id={ITEMS} className="border-t [&>li[hidden]]:hidden">
                {view.subfolders.map((f) => (
                  // The whole row opens the folder (stretched link); the name above it renames.
                  <li
                    key={f.id}
                    data-name={f.name}
                    className="group relative flex items-center gap-3 border-b py-3 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5"
                  >
                    <Link
                      href={link({}, `${base}/${f.id}`)}
                      aria-label={`Open ${f.name}`}
                      className={stretched}
                    />
                    <RowMenu name={f.name}>
                      <RowMenuItem
                        action={trashItem.bind(
                          null,
                          project.id,
                          "folder",
                          f.id,
                        )}
                        icon={<Trash2 aria-hidden className="size-4" />}
                      >
                        Put in the trash
                      </RowMenuItem>
                    </RowMenu>
                    <span className="flex size-24 shrink-0 items-center justify-center text-muted-foreground">
                      <Folder aria-hidden className="size-20" strokeWidth={1} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <RenameName
                        kind="folder"
                        projectId={project.id}
                        id={f.id}
                        name={f.name}
                        className="text-lg font-semibold"
                      />
                    </div>
                  </li>
                ))}
                {entries.map((e) => {
                  if (e.kind === "doc")
                    return (
                      <DocRow
                        key={e.doc.id}
                        doc={e.doc}
                        base={base}
                        trash={trashItem.bind(
                          null,
                          project.id,
                          "doc",
                          e.doc.id,
                        )}
                      />
                    );
                  if (e.kind === "link")
                    return (
                      <LinkRow
                        key={e.link.id}
                        link={e.link}
                        href={`${base}/l/${e.link.id}`}
                        trash={trashItem.bind(
                          null,
                          project.id,
                          "link",
                          e.link.id,
                        )}
                      />
                    );
                  const f = e.file;
                  return (
                    <li
                      key={f.id}
                      data-name={f.name}
                      className="group relative flex items-center gap-3 border-b py-3 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5"
                    >
                      <Link
                        href={`${base}/f/${f.id}`}
                        aria-label={`Open ${f.name}`}
                        className={stretched}
                      />
                      <RowMenu name={f.name}>
                        <RowMenuItem
                          action={downloadFile.bind(
                            null,
                            project.id,
                            f.id,
                            undefined,
                          )}
                          icon={<Download aria-hidden className="size-4" />}
                        >
                          Download
                        </RowMenuItem>
                        <RowMenuItem
                          action={trashItem.bind(
                            null,
                            project.id,
                            "file",
                            f.id,
                          )}
                          icon={<Trash2 aria-hidden className="size-4" />}
                        >
                          Put in the trash
                        </RowMenuItem>
                      </RowMenu>
                      <span className="size-24 shrink-0 overflow-hidden rounded-md bg-muted">
                        <FileThumb
                          url={thumbs.get(previewKey(f))}
                          name={f.name}
                          mimeType={f.mimeType}
                          className="text-xs"
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <RenameName
                          kind="file"
                          projectId={project.id}
                          id={f.id}
                          name={f.name}
                          className="text-lg font-semibold"
                        />
                        <p className="truncate text-sm text-muted-foreground">
                          {f.uploaderName} · {formatShortDate(f.createdAt)} ·{" "}
                          {formatSize(f.size)}
                        </p>
                      </div>
                      <CommentCount n={f.commentCount} />
                    </li>
                  );
                })}
              </ul>
            ) : (
              <ul
                id={ITEMS}
                className="grid grid-cols-2 pt-px pl-px sm:grid-cols-3 lg:grid-cols-4 [&>li[hidden]]:hidden"
              >
                {view.subfolders.map((f) => (
                  <li key={f.id} data-name={f.name} className={tile}>
                    <Link
                      href={link({}, `${base}/${f.id}`)}
                      aria-label={`Open ${f.name}`}
                      className={cn(
                        stretched,
                        "z-0 transition-colors group-hover:bg-muted",
                      )}
                    />
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-center">
                      <Folder
                        aria-hidden
                        className="size-1/4 min-h-8 min-w-8 text-muted-foreground"
                        strokeWidth={1.25}
                      />
                      <p
                        title={f.name}
                        className="line-clamp-2 max-w-full text-sm font-semibold break-words"
                      >
                        {f.name}
                      </p>
                    </div>
                    <div className={actions}>
                      <TrashButton
                        action={trashItem.bind(
                          null,
                          project.id,
                          "folder",
                          f.id,
                        )}
                        name={f.name}
                      />
                    </div>
                  </li>
                ))}
                {entries.map((e) => {
                  if (e.kind === "doc")
                    return (
                      <DocTile
                        key={e.doc.id}
                        doc={e.doc}
                        base={base}
                        trash={trashItem.bind(
                          null,
                          project.id,
                          "doc",
                          e.doc.id,
                        )}
                        tile={tile}
                        stretched={stretched}
                        actions={actions}
                      />
                    );
                  if (e.kind === "link")
                    return (
                      <LinkTile
                        key={e.link.id}
                        link={e.link}
                        href={`${base}/l/${e.link.id}`}
                        trash={trashItem.bind(
                          null,
                          project.id,
                          "link",
                          e.link.id,
                        )}
                        tile={tile}
                        stretched={stretched}
                        actions={actions}
                      />
                    );
                  const f = e.file;
                  const url = thumbs.get(previewKey(f));
                  return (
                    <li key={f.id} data-name={f.name} className={tile}>
                      <Link
                        href={`${base}/f/${f.id}`}
                        aria-label={`Open ${f.name}`}
                        className={cn(
                          stretched,
                          "z-0 transition-colors group-hover:bg-muted/60",
                        )}
                      />
                      {url ? (
                        <>
                          <div className="pointer-events-none absolute inset-0 overflow-hidden">
                            <FileThumb
                              url={url}
                              name={f.name}
                              mimeType={f.mimeType}
                              className="transition-transform duration-200 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                            />
                          </div>
                          <p
                            title={f.name}
                            className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-black/70 to-transparent px-3 pt-6 pb-2 pr-10 text-sm font-medium text-white opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none"
                          >
                            {f.name}
                          </p>
                        </>
                      ) : (
                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
                          <div className="size-1/3 min-h-12 min-w-12">
                            <FileThumb
                              name={f.name}
                              mimeType={f.mimeType}
                              className="text-sm"
                            />
                          </div>
                          <p
                            title={f.name}
                            className="line-clamp-2 max-w-full text-sm font-semibold break-words"
                          >
                            {f.name}
                          </p>
                          <p className="max-w-full truncate text-xs text-muted-foreground">
                            {f.uploaderName} · {formatShortDate(f.createdAt)}
                          </p>
                        </div>
                      )}
                      <CommentCount n={f.commentCount} corner />
                      <div className={actions}>
                        <form
                          action={downloadFile.bind(
                            null,
                            project.id,
                            f.id,
                            undefined,
                          )}
                          className="relative z-10 shrink-0"
                        >
                          <button
                            type="submit"
                            aria-label={`Download ${f.name}`}
                            title="Download"
                            className="flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
                          >
                            <Download aria-hidden className="size-4" />
                          </button>
                        </form>
                        <TrashButton
                          action={trashItem.bind(
                            null,
                            project.id,
                            "file",
                            f.id,
                          )}
                          name={f.name}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </UploadZone>
        </div>
      </Workspace>
    </PageFrame>
  );
}

type DriveLinkItem = {
  id: string;
  kind: string;
  title: string;
  createdAt: Date;
  authorName: string;
};

// A Google link as a row of the list view. Like a file: the whole row opens its page, "…" has the trash.
function LinkRow({
  link,
  href,
  trash,
}: {
  link: DriveLinkItem;
  href: string;
  trash: () => Promise<void>;
}) {
  return (
    <li
      data-name={link.title}
      className="group relative flex items-center gap-3 border-b py-3 transition-colors focus-within:bg-foreground/5 hover:bg-foreground/5"
    >
      <Link
        href={href}
        aria-label={`Open ${link.title}`}
        className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
      />
      <RowMenu name={link.title}>
        <RowMenuItem
          action={trash}
          icon={<Trash2 aria-hidden className="size-4" />}
        >
          Put in the trash
        </RowMenuItem>
      </RowMenu>
      <span className="flex size-24 shrink-0 items-center justify-center">
        <DriveLinkIcon kind={link.kind} className="size-16" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-lg font-semibold">{link.title}</p>
        <p className="truncate text-sm text-muted-foreground">
          {link.authorName} · {formatShortDate(link.createdAt)} ·{" "}
          {driveKind(link.kind)?.name}
        </p>
      </div>
    </li>
  );
}

// A Google link as a tile of the grid view: its icon with the link badge, its name, who linked it and when.
function LinkTile({
  link,
  href,
  trash,
  tile,
  stretched,
  actions,
}: {
  link: DriveLinkItem;
  href: string;
  trash: () => Promise<void>;
  tile: string;
  stretched: string;
  actions: string;
}) {
  return (
    <li data-name={link.title} className={tile}>
      <Link
        href={href}
        aria-label={`Open ${link.title}`}
        className={cn(
          stretched,
          "z-0 transition-colors group-hover:bg-muted/60",
        )}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
        <DriveLinkIcon
          kind={link.kind}
          className="size-1/3 min-h-12 min-w-12"
        />
        <p
          title={link.title}
          className="mt-1 line-clamp-2 max-w-full text-sm font-semibold break-words"
        >
          {link.title}
        </p>
        <p className="max-w-full truncate text-xs text-muted-foreground">
          {link.authorName} · {formatShortDate(link.createdAt)}
        </p>
      </div>
      <div className={actions}>
        <TrashButton action={trash} name={link.title} />
      </div>
    </li>
  );
}
