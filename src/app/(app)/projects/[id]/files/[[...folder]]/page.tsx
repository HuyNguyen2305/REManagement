import { ChevronRight, Download, File as FileIcon, Folder } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { NewFolderForm } from "@/components/files/folder-form";
import { RenameName } from "@/components/files/rename-name";
import { TrashButton } from "@/components/files/trash-button";
import { UploadZone } from "@/components/files/upload-zone";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatShortDate, formatSize } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { downloadFile } from "@/server/files/actions";
import { getFolderView } from "@/server/files/queries";
import { trashItem } from "@/server/files/trash";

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
  const filesName = toolName(project, "files");
  const empty = view.subfolders.length === 0 && view.files.length === 0;

  return (
    <PageFrame>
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
            label={here ? (parent?.name ?? filesName) : project.name}
          />
        </PanelBar>

        {here && (
          <nav aria-label="Folder path" className="mt-8">
            <ol className="flex flex-wrap items-center gap-x-1 text-sm text-muted-foreground">
              <li>
                <Link
                  href={base}
                  className="inline-flex min-h-11 items-center rounded-lg px-1 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {filesName}
                </Link>
              </li>
              {view.path.map((p, i) => (
                <li key={p.id} className="flex min-w-0 items-center gap-1">
                  <ChevronRight aria-hidden className="size-4 shrink-0" />
                  <Link
                    href={`${base}/${p.id}`}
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
              id="files"
              name={filesName}
            />
          )}
        </h1>

        <div className="mt-6">
          <UploadZone
            projectId={project.id}
            folderId={here?.id ?? null}
            toolbar={
              <NewFolderForm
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
                  // The whole panel opens the folder (stretched link); the name above it renames.
                  <li
                    key={f.id}
                    className="relative flex min-h-14 items-center gap-3 px-4 py-2 transition-colors focus-within:bg-muted hover:bg-muted"
                  >
                    <Link
                      href={`${base}/${f.id}`}
                      aria-label={`Open ${f.name}`}
                      className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                    />
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                      <Folder aria-hidden className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <RenameName
                        kind="folder"
                        projectId={project.id}
                        id={f.id}
                        name={f.name}
                        className="font-medium"
                      />
                    </div>
                    <TrashButton
                      action={trashItem.bind(null, project.id, "folder", f.id)}
                      name={f.name}
                    />
                    <ChevronRight
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground"
                    />
                  </li>
                ))}
                {view.files.map((f) => (
                  // The whole panel opens the file page (stretched link); the name above it renames.
                  <li
                    key={f.id}
                    className="relative flex items-center gap-3 px-4 py-2 transition-colors focus-within:bg-muted hover:bg-muted"
                  >
                    <Link
                      href={`${base}/f/${f.id}`}
                      aria-label={`Open ${f.name}`}
                      className="absolute inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
                    />
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                      <FileIcon aria-hidden className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <RenameName
                        kind="file"
                        projectId={project.id}
                        id={f.id}
                        name={f.name}
                        className="font-medium"
                      />
                      <p className="truncate text-sm text-muted-foreground">
                        {formatSize(f.size)} · {f.uploaderName} ·{" "}
                        {formatShortDate(f.createdAt)}
                      </p>
                    </div>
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
                      action={trashItem.bind(null, project.id, "file", f.id)}
                      name={f.name}
                    />
                  </li>
                ))}
              </ul>
            )}
          </UploadZone>
        </div>
      </Workspace>
    </PageFrame>
  );
}
