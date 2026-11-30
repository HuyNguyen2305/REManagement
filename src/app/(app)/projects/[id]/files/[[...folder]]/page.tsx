import { ChevronRight, Download, File as FileIcon, Folder } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { FolderForm } from "@/components/files/folder-form";
import { UploadZone } from "@/components/files/upload-zone";
import { PanelBar, Workspace } from "@/components/workspace";
import { formatShortDate, formatSize } from "@/lib/format";
import { requireMember } from "@/server/access";
import { downloadFile } from "@/server/files/actions";
import { getFolderView } from "@/server/files/queries";

// Basecamp-style "Docs & Files": folders first, then files, newest on top. /files is the root, /files/<folderId> a folder.
export default async function FilesPage({
  params,
}: {
  params: Promise<{ id: string; folder?: string[] }>;
}) {
  const { id, folder } = await params;
  const { project } = await requireMember(id);
  if (!project.tools.includes("files") || (folder?.length ?? 0) > 1) notFound();
  const folderId = folder?.[0] ?? null;
  const view = await getFolderView(project.id, folderId);
  if (!view) notFound();

  const here = view.path.at(-1);
  const parent = view.path.at(-2);
  const base = `/projects/${project.id}/files`;
  const empty = view.subfolders.length === 0 && view.files.length === 0;

  return (
    <main className="mx-auto w-full max-w-4xl">
      <Workspace>
        <PanelBar>
          <BackLink
            href={
              here
                ? parent
                  ? `${base}/${parent.id}`
                  : base
                : `/projects/${project.id}`
            }
            label={here ? (parent?.name ?? "Files") : project.name}
          />
        </PanelBar>

        <nav aria-label="Folder path" className="mt-8">
          <ol className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
            <li>
              <Link
                href={base}
                className="inline-flex min-h-11 items-center rounded-lg px-1 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                Files
              </Link>
            </li>
            {view.path.map((p, i) => (
              <li key={p.id} className="flex min-w-0 items-center gap-1">
                <ChevronRight aria-hidden className="size-4 shrink-0" />
                <Link
                  href={`${base}/${p.id}`}
                  aria-current={i === view.path.length - 1 ? "page" : undefined}
                  title={p.name}
                  className="inline-flex min-h-11 max-w-[14rem] items-center truncate rounded-lg px-1 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {p.name}
                </Link>
              </li>
            ))}
          </ol>
        </nav>

        <div className="mt-1 flex items-center gap-2">
          <h1 className="display-title min-w-0 text-2xl break-words sm:text-3xl">
            {here?.name ?? "Files"}
          </h1>
          {here && (
            <FolderForm
              mode="rename"
              projectId={project.id}
              folderId={here.id}
              currentName={here.name}
            />
          )}
        </div>

        <div className="mt-6">
          <UploadZone
            projectId={project.id}
            folderId={here?.id ?? null}
            toolbar={
              <FolderForm
                mode="create"
                projectId={project.id}
                parentId={here?.id ?? null}
              />
            }
          >
            {empty ? (
              <EmptyState title="Drop files here or press Upload" />
            ) : (
              <ul className="divide-y rounded-xl border bg-card">
                {view.subfolders.map((f) => (
                  <li key={f.id}>
                    <Link
                      href={`${base}/${f.id}`}
                      className="flex min-h-14 items-center gap-3 px-4 py-2 outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                        <Folder aria-hidden className="size-4" />
                      </span>
                      <span
                        title={f.name}
                        className="min-w-0 flex-1 truncate font-medium"
                      >
                        {f.name}
                      </span>
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                ))}
                {view.files.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-2">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                      <FileIcon aria-hidden className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p title={f.name} className="truncate font-medium">
                        {f.name}
                      </p>
                      <p className="truncate text-sm text-muted-foreground">
                        {formatSize(f.size)} · {f.uploaderName} ·{" "}
                        {formatShortDate(f.createdAt)}
                      </p>
                    </div>
                    <form action={downloadFile.bind(null, project.id, f.id)}>
                      <button
                        type="submit"
                        aria-label={`Download ${f.name}`}
                        className="flex size-11 items-center justify-center rounded-full outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
                      >
                        <Download aria-hidden className="size-4" />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </UploadZone>
        </div>
      </Workspace>
    </main>
  );
}
