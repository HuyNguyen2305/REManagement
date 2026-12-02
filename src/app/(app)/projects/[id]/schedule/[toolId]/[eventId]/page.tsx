import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { DeleteEvent } from "@/components/events/delete-event";
import { EventDialog } from "@/components/events/event-dialog";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { eventWhen, longDate } from "@/lib/calendar";
import { requireTool } from "@/server/access";
import { getEvent } from "@/server/events/queries";
import { listMembers } from "@/server/projects/queries";

export default async function EventPage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; eventId: string }>;
}) {
  const { id, toolId, eventId } = await params;
  const { project, tool } = await requireTool(id, toolId, "schedule");
  const [event, members] = await Promise.all([
    getEvent(project.id, eventId),
    listMembers(project.id),
  ]);
  if (!event || event.toolId !== tool.id) notFound();

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/schedule/${tool.id}`}
            label={tool.name}
          />
          <div className="flex items-center">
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
                participantIds: event.participants.map((p) => p.id),
              }}
              trigger="Edit"
              triggerClassName="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <ToolMenu />
          </div>
        </PanelBar>
        <article className="mt-8">
          <h1 className="display-title text-2xl break-words sm:text-3xl">
            {event.title}
          </h1>
          <p className="mt-2 text-lg">
            {longDate(event.startOn)}
            {event.endOn !== event.startOn && ` - ${longDate(event.endOn)}`}
          </p>
          <p className="text-muted-foreground">{eventWhen(event)}</p>
          <dl className="mt-6 grid grid-cols-[7rem_1fr] gap-x-4 gap-y-3 text-sm max-sm:grid-cols-1">
            <dt className="text-muted-foreground">Added by</dt>
            <dd>{event.authorName}</dd>
            {event.participants.length > 0 && (
              <>
                <dt className="text-muted-foreground">With</dt>
                <dd className="flex flex-wrap gap-2">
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
                <dt className="text-muted-foreground">Notes</dt>
                <dd className="break-words whitespace-pre-line">
                  {event.notes}
                </dd>
              </>
            )}
          </dl>
          <div className="mt-8 border-t pt-3">
            <DeleteEvent
              projectId={project.id}
              toolId={tool.id}
              eventId={event.id}
            />
          </div>
        </article>
      </Workspace>
    </PageFrame>
  );
}
