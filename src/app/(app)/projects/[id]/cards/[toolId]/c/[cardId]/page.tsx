import { BookmarkToggle } from "@/components/bookmark-toggle";
import { isBookmarked } from "@/server/bookmarks/queries";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CardColumnSelect } from "@/components/cards/card-column-select";
import { CardForm } from "@/components/cards/card-form";
import { CardMenu } from "@/components/cards/card-menu";
import { CardSteps } from "@/components/cards/card-steps";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { columnColor } from "@/lib/cards";
import { formatDay, formatDue } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RoadmapChips } from "@/components/roadmap/roadmap-chips";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { addCardComment } from "@/server/cards/actions";
import { getBoard, getCard, listCardTargets } from "@/server/cards/queries";
import { listMembers } from "@/server/projects/queries";

const LABEL = "w-28 shrink-0 text-sm font-semibold";

export default async function CardPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string; cardId: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { id, toolId, cardId } = await params;
  const { edit } = await searchParams;
  const { user, project, tool } = await requireTool(id, toolId, "cards");
  const card = await getCard(project.id, cardId);
  if (!card || card.toolId !== tool.id) notFound();
  const bookmarked = await isBookmarked(user.id, "card", card.id);
  const [columns, members, targets] = await Promise.all([
    getBoard(tool.id),
    listMembers(project.id),
    listCardTargets(project.id),
  ]);
  const base = `/projects/${project.id}/cards/${tool.id}`;
  const here = `${base}/c/${card.id}`;
  const look = columnColor(card.columnColor);
  const people = members.map((m) => ({ id: m.id, name: m.name }));

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink href={base} label={tool.name} />
          {edit !== "1" && (
            <div className="flex items-center gap-1">
              <BookmarkToggle
                projectId={project.id}
                kind="card"
                itemId={card.id}
                initial={bookmarked}
              />
              <CardMenu
                projectId={project.id}
                cardId={card.id}
                here={here}
                board={base}
                canHold={card.columnHold}
                onHold={card.onHold}
                commentsClosed={card.commentsClosed}
                targets={targets}
                toolId={tool.id}
                columnId={card.columnId}
              />
            </div>
          )}
        </PanelBar>
        {edit === "1" ? (
          <CardForm
            projectId={project.id}
            cardId={card.id}
            members={people}
            cancelHref={here}
            initial={{
              title: card.title,
              notes: card.notes,
              dueOn: card.dueOn,
              assigneeIds: card.assignees.map((a) => a.id),
            }}
          />
        ) : (
          <article className="mt-8">
            <h1 className="display-title text-2xl break-words sm:text-3xl">
              {card.title}
            </h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Avatar name={card.authorName} className="size-7" />
              <span>
                Added by {card.authorName} on {formatDay(card.createdAt)}
              </span>
            </p>
            <dl className="mt-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <dt className={LABEL}>Column</dt>
                <dd className="flex flex-wrap items-center gap-3">
                  <span
                    className={cn(
                      "overflow-hidden rounded-md border text-sm font-medium",
                      look.tint,
                    )}
                  >
                    <span aria-hidden className={cn("block h-1", look.bar)} />
                    <span className="block px-2 py-1">
                      {card.columnName}
                      {card.onHold && " · on hold"}
                    </span>
                  </span>
                  <CardColumnSelect
                    projectId={project.id}
                    cardId={card.id}
                    columns={columns.map((c) => ({ id: c.id, name: c.name }))}
                  />
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <dt className={LABEL}>Assigned to</dt>
                <dd className="flex flex-wrap gap-3 text-sm">
                  {card.assignees.length === 0 ? (
                    <span className="text-muted-foreground">Nobody yet</span>
                  ) : (
                    card.assignees.map((a) => (
                      <span
                        key={a.id}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Avatar
                          name={a.name}
                          className="size-6 text-[0.6rem]"
                        />
                        {a.name}
                      </span>
                    ))
                  )}
                </dd>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <dt className={LABEL}>Due on</dt>
                <dd className="text-sm">
                  {card.dueOn ? (
                    formatDue(card.dueOn)
                  ) : (
                    <span className="text-muted-foreground">No due date</span>
                  )}
                </dd>
              </div>
              <div className="flex flex-wrap gap-3">
                <dt className={LABEL}>Notes</dt>
                <dd className="min-w-0 flex-1 text-sm">
                  {card.notes ? (
                    <div
                      className="rich"
                      // Safe: cleaned by sanitize-html on every save (src/server/messages/validate.ts).
                      dangerouslySetInnerHTML={{ __html: card.notes }}
                    />
                  ) : (
                    <span className="text-muted-foreground">No notes</span>
                  )}
                </dd>
              </div>
              <div className="flex flex-wrap gap-3">
                <dt className={LABEL}>Subtasks</dt>
                <dd className="min-w-0 flex-1">
                  <CardSteps
                    projectId={project.id}
                    cardId={card.id}
                    steps={card.steps}
                    members={people}
                  />
                </dd>
              </div>
            </dl>
            <section aria-label="Comments" className="mt-10 border-t pt-4">
              <RoadmapChips
                projectId={project.id}
                kind="card"
                itemId={card.id}
              />
              <Boosts
                projectId={project.id}
                type="card"
                id={card.id}
                viewerId={user.id}
                className="mt-6"
              />
              <CommentList
                comments={card.comments}
                boost={{
                  projectId: project.id,
                  type: "card_comment",
                  viewerId: user.id,
                }}
              />
              {card.commentsClosed ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  Comments are closed on this card.
                </p>
              ) : (
                <CommentForm
                  post={addCardComment.bind(null, project.id, card.id)}
                />
              )}
            </section>
          </article>
        )}
      </Workspace>
    </PageFrame>
  );
}
