import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { CommentForm } from "@/components/comment-form";
import { CommentList } from "@/components/comment-list";
import { StatusBadge } from "@/components/roadmap/status-badge";
import { StatusIcon } from "@/components/roadmap/status-icon";
import { ToolMenu } from "@/components/tool-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { todayDay } from "@/lib/format";
import { datesText, statusOf } from "@/lib/roadmap";
import { requireTool } from "@/server/access";
import { addObjectiveComment } from "@/server/roadmap/actions";
import { getObjective } from "@/server/roadmap/queries";

// One objective: what it is, its key results, and the comments on it.
export default async function ObjectivePage({
  params,
}: {
  params: Promise<{ id: string; toolId: string; objectiveId: string }>;
}) {
  const { id, toolId, objectiveId } = await params;
  const { user, project, tool } = await requireTool(id, toolId, "roadmap");
  const o = await getObjective(project.id, tool.id, objectiveId);
  if (!o) notFound();
  const dates = datesText(o.startOn, o.endOn, todayDay());

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <BackLink
            href={`/projects/${project.id}/roadmap/${tool.id}`}
            label={`${project.name} · ${tool.name}`}
          />
          <ToolMenu />
        </PanelBar>
        <article className="mt-8">
          <h1 className="display-title text-2xl break-words sm:text-3xl">
            {o.title}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
            <StatusBadge status={o.status} />
            {o.ownerName && (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <Avatar name={o.ownerName} className="size-5" />
                {o.ownerName}
              </span>
            )}
            {dates && <span>{dates}</span>}
          </p>
          {o.description && (
            <p className="mt-6 break-words whitespace-pre-line">
              {o.description}
            </p>
          )}
          {o.keyResults.length > 0 && (
            <section aria-label="Key results" className="mt-8">
              <h2 className="border-b pb-1 text-sm font-semibold">
                Key results
              </h2>
              <ul className="mt-2 flex flex-col gap-1.5">
                {o.keyResults.map((k) => (
                  <li key={k.id} className="flex items-start gap-2 text-sm">
                    <StatusIcon
                      status={k.status}
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span className="min-w-0 break-words">
                      <span className="sr-only">
                        {statusOf(k.status).name}:{" "}
                      </span>
                      {k.title}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section aria-label="Comments" className="mt-10 border-t pt-4">
            <CommentList
              comments={o.comments}
              boost={{
                projectId: project.id,
                type: "objective_comment",
                viewerId: user.id,
              }}
            />
            <CommentForm
              post={addObjectiveComment.bind(null, project.id, o.id)}
            />
          </section>
        </article>
      </Workspace>
    </PageFrame>
  );
}
