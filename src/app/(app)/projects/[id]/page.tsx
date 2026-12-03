import { Users } from "lucide-react";
import { AddToolTile } from "@/components/add-tool-tile";
import { ActivityTimeline } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { ListRow } from "@/components/list-row";
import { Popover } from "@/components/popover";
import { ProjectMenu } from "@/components/project-menu";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatShortDate } from "@/lib/format";
import { TOOLS } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { listPendingInvites } from "@/server/invites/queries";
import { listLinks } from "@/server/links/queries";
import {
  listActivity,
  listMembers,
  listTools,
} from "@/server/projects/queries";
import { ExternalLinks } from "./external-links";
import { InviteForm } from "./invite-form";
import { ToolGrid } from "@/components/tool-grid";
import { ToolCard } from "./tool-card";

// Basecamp-style project home on the notebook panel: a blank page you build up. Tools you turn on appear as cards, the "+" sits beside the last one.
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, project } = await requireMember(id);
  const [members, pending, activity, tools, links] = await Promise.all([
    listMembers(project.id),
    listPendingInvites(project.id),
    listActivity(user, { projectId: project.id, limit: 40 }),
    listTools(project.id),
    listLinks(project.id),
  ]);
  const enabled = tools.filter((t) => !t.removedAt);
  const latest = activity[0];

  return (
    <PageFrame>
      <Workspace>
        <PanelBar>
          <Popover
            label="Invite people"
            trigger={
              <>
                <span className="flex size-9 items-center justify-center rounded-full border bg-card">
                  <Users aria-hidden className="size-4" />
                </span>
                <span className="rounded-md bg-primary/10 px-3 py-1 text-sm font-semibold text-primary">
                  Invite people
                </span>
              </>
            }
            triggerClassName="hover:opacity-80"
            panelClassName="left-0 w-[min(30rem,calc(100vw-2rem))]"
          >
            <ul className="divide-y rounded-xl border">
              {members.map((m) => (
                <ListRow
                  key={m.id}
                  name={m.name}
                  title={m.name}
                  subtitle={m.email}
                />
              ))}
            </ul>
            {pending.length > 0 && (
              <>
                <h2 className="mt-4 text-sm font-medium text-muted-foreground">
                  Invited, not joined yet
                </h2>
                <ul className="mt-2 divide-y rounded-xl border">
                  {pending.map((i) => (
                    <ListRow
                      key={i.id}
                      name={i.email}
                      title={i.email}
                      subtitle={`Link expires ${formatShortDate(i.expiresAt)}`}
                    />
                  ))}
                </ul>
              </>
            )}
            <InviteForm projectId={project.id} />
          </Popover>
          <ProjectMenu projectId={project.id} />
        </PanelBar>

        <header className="mt-8 max-w-3xl">
          <h1 className="text-3xl leading-tight font-semibold break-words sm:text-4xl">
            {project.name}
          </h1>
          {project.description && (
            <p className="mt-2 whitespace-pre-line break-words text-muted-foreground">
              {project.description}
            </p>
          )}
          {latest && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 text-sm">
              <Avatar
                name={latest.actorName}
                className="size-6 text-[0.6rem]"
              />
              <span className="break-words">
                active recently, latest {formatShortDate(latest.createdAt)}
              </span>
              <span aria-hidden>·</span>
              <a
                href="#latest"
                className="text-primary underline underline-offset-2"
              >
                View activity
              </a>
            </p>
          )}
        </header>

        <section aria-label="Tools" className="mt-10">
          <ToolGrid
            projectId={project.id}
            items={enabled.map((t) => ({
              id: t.id,
              wide: t.kind === "roadmap",
              node: (
                <ToolCard
                  projectId={project.id}
                  tool={t}
                  isAdmin={user.role === "admin"}
                />
              ),
            }))}
          >
            {/* pt-9 = the heading row above the cards (h-[30px] + mb-1.5 in tool-card.tsx), so the tile and its square start level with them. */}
            <li className="pt-9">
              <AddToolTile
                projectId={project.id}
                tools={TOOLS.map((t) => ({
                  id: t.id,
                  name: t.name,
                  description: t.description,
                }))}
              />
            </li>
          </ToolGrid>
        </section>

        {links.length > 0 && (
          <ExternalLinks projectId={project.id} links={links} />
        )}

        <section aria-labelledby="latest" className="mt-14 scroll-mt-20">
          <h2 id="latest" className="display-title mb-6 text-[28px] leading-8">
            Latest activity
          </h2>
          {activity.length === 0 ? (
            <EmptyState title="Nothing yet" />
          ) : (
            <ActivityTimeline items={activity} />
          )}
        </section>
      </Workspace>
    </PageFrame>
  );
}
