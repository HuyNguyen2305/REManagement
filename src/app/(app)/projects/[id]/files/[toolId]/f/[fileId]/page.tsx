import { BookmarkToggle } from "@/components/bookmark-toggle";
import { isBookmarked } from "@/server/bookmarks/queries";
import { Download } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { RenameName } from "@/components/files/rename-name";
import { ReplaceButton } from "@/components/files/replace-button";
import { TrashButton } from "@/components/files/trash-button";
import { Button } from "@/components/ui/button";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { formatDay, formatShortDate, formatSize } from "@/lib/format";
import { previewKind } from "@/lib/preview";
import { signPreview } from "@/lib/storage";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { downloadFile } from "@/server/files/actions";
import { addComment } from "@/server/files/comments";
import { getFile } from "@/server/files/queries";
import { trashItem } from "@/server/files/trash";

// One file: its name, who posted it, Download, a new version, the version list and the trash button.
export default async function FilePage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; fileId: string }>;
}) {
  const { id, toolId, fileId } = await params;
  const { user, project, tool } = await requireTool(id, toolId, "files");
  const file = await getFile(project.id, fileId);
  if (!file || file.toolId !== tool.id) notFound();

  const bookmarked = await isBookmarked(user.id, "file", file.id);
  const kind = previewKind(file.mimeType);
  const previewUrl = kind ? await signPreview(file.storageKey) : null;

  const back = `/projects/${project.id}/files/${tool.id}${file.folderId ? `/${file.folderId}` : ""}`;
  async function trash() {
    "use server";
    await trashItem(project.id, "file", file!.id);
    redirect(back);
  }

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={back} label={tool.name} />
          <BookmarkToggle
            projectId={project.id}
            kind="file"
            itemId={file.id}
            initial={bookmarked}
          />
        </PanelBar>

        <div className="mt-8 flex items-start gap-2">
          <h1 className="display-title min-w-0 flex-1 text-2xl break-words sm:text-3xl">
            <RenameName
              kind="file"
              projectId={project.id}
              id={file.id}
              name={file.name}
            />
          </h1>
          <TrashButton action={trash} name={file.name} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Posted by {file.uploaderName} on {formatDay(file.createdAt)} ·{" "}
          {formatSize(file.size)}
        </p>

        <div className="mt-6 flex flex-wrap items-start gap-3">
          <form
            action={downloadFile.bind(null, project.id, file.id, undefined)}
          >
            <Button type="submit" className="max-sm:h-11">
              <Download aria-hidden />
              Download
            </Button>
          </form>
          <ReplaceButton projectId={project.id} fileId={file.id} />
        </div>

        {kind && previewUrl && (
          <div className="mt-6 overflow-hidden rounded-xl border bg-card">
            {kind === "image" ? (
              // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed link, not something next/image can optimise
              <img
                src={previewUrl}
                alt={file.name}
                className="mx-auto max-h-[70vh] w-auto max-w-full object-contain"
              />
            ) : (
              // shortcut: unsandboxed, because Chrome's PDF viewer won't run in a sandboxed frame; fine while only team members upload.
              <iframe
                src={previewUrl}
                title={`Preview of ${file.name}`}
                className="h-[70vh] w-full"
              />
            )}
          </div>
        )}

        <h2 className="mt-10 text-lg font-semibold">Versions</h2>
        <ul className="mt-3 divide-y rounded-xl border bg-card">
          {file.versions.map((v, i) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {i === 0
                    ? "Current version"
                    : `Version ${file.versions.length - i}`}
                </p>
                <p className="truncate text-sm text-muted-foreground">
                  {formatSize(v.size)} · {v.uploaderName} ·{" "}
                  {formatShortDate(v.createdAt)}
                </p>
              </div>
              <form action={downloadFile.bind(null, project.id, file.id, v.id)}>
                <button
                  type="submit"
                  aria-label={`Download version ${file.versions.length - i}`}
                  className="flex size-11 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
                >
                  <Download aria-hidden className="size-4" />
                </button>
              </form>
            </li>
          ))}
        </ul>

        <Boosts
          projectId={project.id}
          type="file"
          id={file.id}
          viewerId={user.id}
          className="mt-8"
        />
        <h2 className="mt-10 text-lg font-semibold">Comments</h2>
        <CommentList
          comments={file.comments}
          boost={{
            projectId: project.id,
            type: "file_comment",
            viewerId: user.id,
          }}
        />
        <CommentForm post={addComment.bind(null, project.id, file.id)} />
      </Workspace>
    </PageFrame>
  );
}
