import { Pin, PinOff } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { MessageForm } from "@/components/messages/message-form";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatDay } from "@/lib/format";
import { toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import {
  addMessageComment,
  setPinned,
  updateMessage,
} from "@/server/messages/actions";
import { getMessage, listCategories } from "@/server/messages/queries";

const BAR_ACTION =
  "inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";

export default async function MessagePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; messageId: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id, messageId } = await params;
  const { edit } = await searchParams;
  const { user, project } = await requireMember(id);
  if (!project.tools.includes("messages")) notFound();
  const post = await getMessage(project.id, messageId);
  if (!post) notFound();

  const here = `/projects/${project.id}/messages/${post.id}`;
  const canEdit = user.role === "admin" || user.id === post.authorId;
  const editing = canEdit && edit === "1";
  const categories = editing ? await listCategories(project.id) : [];

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/messages`}
            label={toolName(project, "messages")}
          />
          {!editing && (
            <div className="flex items-center">
              <form
                action={setPinned.bind(
                  null,
                  project.id,
                  post.id,
                  !post.pinnedAt,
                )}
              >
                <button type="submit" className={BAR_ACTION}>
                  {post.pinnedAt ? (
                    <PinOff aria-hidden className="size-4" />
                  ) : (
                    <Pin aria-hidden className="size-4" />
                  )}
                  {post.pinnedAt ? "Unpin" : "Pin"}
                </button>
              </form>
              {canEdit && (
                <Link href={`${here}?edit=1`} className={BAR_ACTION}>
                  Edit
                </Link>
              )}
              <ToolMenu />
            </div>
          )}
        </PanelBar>
        {editing ? (
          <MessageForm
            action={updateMessage.bind(null, project.id, post.id)}
            projectId={project.id}
            categories={categories}
            initial={{
              title: post.title,
              body: post.body,
              categoryId: post.categoryId,
            }}
            submitLabel="Save changes"
            cancelHref={here}
          />
        ) : (
          <article className="mt-8">
            <h1 className="display-title text-2xl break-words sm:text-3xl">
              {post.title}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Avatar name={post.authorName} className="size-7" />
              <span>
                {post.authorName} on {formatDay(post.createdAt)}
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
              <CommentList comments={post.comments} />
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
