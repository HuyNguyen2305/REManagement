import { BookmarkToggle } from "@/components/bookmark-toggle";
import { isBookmarked } from "@/server/bookmarks/queries";
import { CircleDot } from "lucide-react";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { DeleteEvent } from "@/components/events/delete-event";
import { DateTile } from "@/components/events/event-bits";
import { EventDialog } from "@/components/events/event-dialog";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { eventIcs, occurrences, repeatLine, whenLine } from "@/lib/calendar";
import { RoadmapChips } from "@/components/roadmap/roadmap-chips";
import { Boosts } from "@/components/boosts";
import { requireTool } from "@/server/access";
import { isRealDay } from "@/server/todos/validate";
import { addEventComment } from "@/server/events/actions";
import { getEvent } from "@/server/events/queries";
import { listMembers } from "@/server/projects/queries";

export default async function EventPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; toolId: string; eventId: string }>;
  searchParams: Promise<{ on?: string }>;
}) {
  const { id, toolId, eventId } = await params;
  const { on } = await searchParams;
  const { user, project, tool } = await requireTool(id, toolId, "schedule");
  const [event, members] = await Promise.all([
    getEvent(project.id, eventId),
    listMembers(project.id),
  ]);
  if (!event || event.toolId !== tool.id) notFound();
  // A repeat opened from one of its runs shows that run's date (the form and the .ics keep the whole series).
  const run =
    event.repeat && on && isRealDay(on)
      ? occurrences(event, on, on)[0]
      : undefined;
  const shown = { ...event, ...run };
  const bookmarked = await isBookmarked(user.id, "event", event.id);

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/schedule/${tool.id}`}
            label={`${project.name} · ${tool.name}`}
          />
          <div className="flex items-center">
            <BookmarkToggle
              projectId={project.id}
              kind="event"
              itemId={event.id}
              initial={bookmarked}
            />
            <EventDialog
              projectId={project.id}
              toolId={tool.id}
              members={members.map((m) => ({ id: m.id, name: m.name }))}
              values={{
                id: event.id,
                title: event.title,
                startOn: event.startOn,
                endOn: event.endOn,
                startTime: event.startTime,
                endTime: event.endTime,
                notes: event.notes,
                link: event.link,
                circled: event.circled,
                repeat: event.repeat,
                repeatUntil: event.repeatUntil,
                participantIds: event.participants.map((p) => p.id),
              }}
              trigger="Edit"
              triggerClassName="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <ToolMenu>
              <DeleteEvent
                projectId={project.id}
                toolId={tool.id}
                eventId={event.id}
              />
            </ToolMenu>
          </div>
        </PanelBar>
        <article className="mt-8">
          <header className="flex items-start gap-4">
            <DateTile day={shown.startOn} />
            <div className="min-w-0">
              <h1 className="display-title text-2xl break-words sm:text-3xl">
                {event.title}
              </h1>
              {event.circled && (
                <p className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-primary">
                  <CircleDot aria-hidden className="size-4" />
                  Circled
                </p>
              )}
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                Added by <Avatar name={event.authorName} className="size-5" />
                <span className="break-words text-foreground">
                  {event.authorName}
                </span>
              </p>
            </div>
          </header>
          <dl className="mt-8 grid grid-cols-[5rem_1fr] items-start gap-x-4 gap-y-4 max-sm:grid-cols-1 max-sm:gap-y-1">
            <dt className="font-semibold">When</dt>
            <dd className="flex flex-wrap items-center gap-x-3 gap-y-2 max-sm:mb-3">
              <span>{whenLine(shown)}</span>
              <a
                href={`data:text/calendar;charset=utf-8,${encodeURIComponent(eventIcs(event))}`}
                download="event.ics"
                className="inline-flex min-h-11 items-center rounded-lg border px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 sm:min-h-8"
              >
                Add to my calendar
              </a>
            </dd>
            {event.link && (
              <>
                <dt className="font-semibold">Link</dt>
                <dd className="min-w-0 max-sm:mb-3">
                  <a
                    href={event.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-primary underline"
                  >
                    {event.link}
                  </a>
                </dd>
              </>
            )}
            {event.repeat && (
              <>
                <dt className="font-semibold">Repeats</dt>
                <dd className="max-sm:mb-3">
                  {repeatLine(event.repeat, event.repeatUntil)}
                </dd>
              </>
            )}
            {event.participants.length > 0 && (
              <>
                <dt className="font-semibold">With</dt>
                <dd className="flex flex-wrap gap-x-4 gap-y-2 max-sm:mb-3">
                  {event.participants.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1.5"
                    >
                      <Avatar name={p.name} className="size-6" />
                      {p.name}
                    </span>
                  ))}
                </dd>
              </>
            )}
            {event.notes && (
              <>
                <dt className="font-semibold">Notes</dt>
                <dd className="break-words whitespace-pre-line">
                  {event.notes}
                </dd>
              </>
            )}
          </dl>
          <section aria-label="Comments" className="mt-10 border-t pt-4">
            <RoadmapChips
              projectId={project.id}
              kind="event"
              itemId={event.id}
            />
            <Boosts
              projectId={project.id}
              type="event"
              id={event.id}
              viewerId={user.id}
              className="mt-6"
            />
            <CommentList
              comments={event.comments}
              boost={{
                projectId: project.id,
                type: "event_comment",
                viewerId: user.id,
              }}
            />
            <CommentForm
              post={addEventComment.bind(null, project.id, event.id)}
            />
          </section>
        </article>
      </Workspace>
    </PageFrame>
  );
}
