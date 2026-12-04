import { BookmarkToggle } from "@/components/bookmark-toggle";
import { withImageLinks } from "@/server/docs/image-links";
import { isBookmarked } from "@/server/bookmarks/queries";
import { Trash2 } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { Popover } from "@/components/popover";
import { CopyLink, MenuDots } from "@/components/tool-menu";
import { MENU_ITEM, MENU_PANEL, MENU_TRIGGER } from "@/components/menu-styles";
import { PageFrame, PanelBar, Workspace } from "@/components/workspace";
import { formatDay } from "@/lib/format";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { addDocComment } from "@/server/docs/actions";
import { getDoc } from "@/server/files/queries";
import { trashItem } from "@/server/files/trash";

// One posted doc, like Basecamp's: title, who wrote it and when, the body, then the comments.
export default async function DocPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; docId: string }>;
}) {
  const { id, toolId, docId } = await params;
  const { user, project, tool } = await requireTool(id, toolId, "files");
  const doc = await getDoc(project.id, docId, user.id);
  if (!doc || doc.toolId !== tool.id) notFound();
  const bookmarked = doc.postedAt
    ? await isBookmarked(user.id, "doc", doc.id)
    : false;

  const base = `/projects/${project.id}/files/${tool.id}`;
  const back = `${base}${doc.folderId ? `/${doc.folderId}` : ""}`;
  if (!doc.postedAt) redirect(`${base}/d/${doc.id}/edit`); // a draft opens in the editor
  const canEdit = doc.authorId === user.id || user.role === "admin";
  async function trash() {
    "use server";
    await trashItem(project.id, "doc", doc!.id);
    redirect(back);
  }

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={back} label={tool.name} />
          <div className="flex items-center gap-1">
            <BookmarkToggle
              projectId={project.id}
              kind="doc"
              itemId={doc.id}
              initial={bookmarked}
            />
            {canEdit && (
              <Link
                href={`${base}/d/${doc.id}/edit`}
                className="inline-flex min-h-11 items-center rounded-md px-3 text-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-9"
              >
                Edit
              </Link>
            )}
            <Popover
              label="Doc menu"
              trigger={<MenuDots />}
              triggerClassName={MENU_TRIGGER}
              panelClassName={MENU_PANEL}
            >
              <CopyLink />
              <form action={trash}>
                <button
                  type="submit"
                  className={`${MENU_ITEM} text-destructive`}
                >
                  <Trash2 aria-hidden className="absolute left-3 size-4" />
                  Put in the trash
                </button>
              </form>
            </Popover>
          </div>
        </PanelBar>

        <article className="mt-8">
          <h1 className="display-title text-2xl break-words sm:text-3xl">
            {doc.title}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <Avatar name={doc.authorName} className="size-7" />
            <span>
              {doc.authorName} on {formatDay(doc.postedAt)}
              {doc.updatedAt.getTime() - doc.postedAt.getTime() > 1000 &&
                " · edited"}
            </span>
          </p>
          <div
            className="rich mt-6"
            // Safe: cleaned by sanitize-html on every save (src/server/messages/validate.ts).
            dangerouslySetInnerHTML={{
              __html: await withImageLinks(doc.id, doc.body),
            }}
          />
          <section aria-label="Comments" className="mt-10 border-t pt-4">
            <Boosts
              projectId={project.id}
              type="doc"
              id={doc.id}
              viewerId={user.id}
              className="mt-6"
            />
            <CommentList
              comments={doc.comments}
              boost={{
                projectId: project.id,
                type: "doc_comment",
                viewerId: user.id,
              }}
            />
            <CommentForm post={addDocComment.bind(null, project.id, doc.id)} />
          </section>
        </article>
      </Workspace>
    </PageFrame>
  );
}
