import { BookmarkToggle } from "@/components/bookmark-toggle";
import { isBookmarked } from "@/server/bookmarks/queries";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { MessageForm } from "@/components/messages/message-form";
import { MessageMenu } from "@/components/messages/message-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatDay, formatTime, zoneParts } from "@/lib/format";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { addMessageComment, updateMessage } from "@/server/messages/actions";
import { getMessage, listCategories } from "@/server/messages/queries";

export default async function MessagePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string; messageId: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id, toolId, messageId } = await params;
  const { edit } = await searchParams;
  const { user, project, tool } = await requireTool(id, toolId, "messages");
  const post = await getMessage(project.id, messageId, user.id);
  if (!post || post.toolId !== tool.id) notFound();
  const bookmarked = await isBookmarked(user.id, "message", post.id);

  const base = `/projects/${project.id}/messages/${tool.id}`;
  const here = `${base}/${post.id}`;
  const canEdit = user.role === "admin" || user.id === post.authorId;
  const editing = canEdit && edit === "1";
  const categories = editing ? await listCategories(tool.id) : [];

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={base} label={tool.name} />
          {!editing && (
            <div className="flex items-center gap-1">
              <BookmarkToggle
                projectId={project.id}
                kind="message"
                itemId={post.id}
                initial={bookmarked}
              />
              <MessageMenu
                projectId={project.id}
                toolId={tool.id}
                messageId={post.id}
                pinned={!!post.pinnedAt}
                canEdit={canEdit}
              />
            </div>
          )}
        </PanelBar>
        {editing ? (
          <MessageForm
            action={updateMessage.bind(null, project.id, post.id)}
            base={base}
            categories={categories}
            initial={{
              title: post.title,
              body: post.body,
              categoryId: post.categoryId,
            }}
            postAt={
              post.scheduled
                ? `${zoneParts(post.createdAt).day}T${zoneParts(post.createdAt).time}`
                : undefined
            }
            submitLabel="Save changes"
            cancelHref={here}
          />
        ) : (
          <article className="mt-8">
            <h1 className="display-title text-2xl break-words sm:text-3xl">
              {post.title}
            </h1>
            {post.scheduled && (
              <p className="mt-2 inline-block rounded-full bg-muted px-3 py-1 text-sm">
                Scheduled: only you can see this until it posts.
              </p>
            )}
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Avatar name={post.authorName} className="size-7" />
              <span>
                {post.authorName} on {formatDay(post.createdAt)}
                {post.scheduled && ` at ${formatTime(post.createdAt)}`}
                {post.categoryName && (
                  <>
                    {" · "}
                    <span aria-hidden>{post.categoryEmoji}</span>{" "}
                    {post.categoryName}
                  </>
                )}
                {post.updatedAt.getTime() - post.createdAt.getTime() > 1000 &&
                  " · edited"}
              </span>
            </p>
            <div
              className="rich mt-6"
              // Safe: cleaned by sanitize-html on every save (src/server/messages/validate.ts).
              dangerouslySetInnerHTML={{ __html: post.body }}
            />
            <section aria-label="Comments" className="mt-10 border-t pt-4">
              <Boosts
                projectId={project.id}
                type="message"
                id={post.id}
                viewerId={user.id}
                className="mt-6"
              />
              <CommentList
                comments={post.comments}
                boost={{
                  projectId: project.id,
                  type: "message_comment",
                  viewerId: user.id,
                }}
              />
              <CommentForm
                post={addMessageComment.bind(null, project.id, post.id)}
              />
            </section>
          </article>
        )}
      </Workspace>
    </PageFrame>
  );
}
