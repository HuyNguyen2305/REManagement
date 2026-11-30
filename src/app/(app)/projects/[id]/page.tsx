import { Plus } from "lucide-react";
import { ActivityTimeline } from "@/components/activity-list";
import { AvatarStack } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { ListRow } from "@/components/list-row";
import { Popover } from "@/components/popover";
import { ProjectMenu } from "@/components/project-menu";
import { ToolIcon } from "@/components/tool-icon";
import { formatShortDate } from "@/lib/format";
import { TOOLS, toolById } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { listPendingInvites } from "@/server/invites/queries";
import { listActivity, listMembers } from "@/server/projects/queries";
import { setProjectTool } from "@/server/projects/tools";
import { InviteForm } from "./invite-form";

// Basecamp-style project home: a blank page you build up. Tools you turn on appear as cards; Latest activity is always there.
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, project } = await requireMember(id);
  const [members, pending, activity] = await Promise.all([
    listMembers(project.id),
    listPendingInvites(project.id),
    listActivity(user, { projectId: project.id, limit: 30 }),
  ]);
  const enabled = project.tools.flatMap((t) => toolById(t) ?? []);
  const available = TOOLS.filter((t) => !project.tools.includes(t.id));
  const latest = activity[0];

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8">
      <BackLink href="/" label="Projects" />

      <div className="mt-2 flex items-center justify-between gap-3">
        <Popover
          label="Invite people"
          trigger={
            <>
              <AvatarStack people={members} max={3} />
              <span className="text-sm font-medium">Invite people</span>
            </>
          }
          triggerClassName="border bg-card px-3 hover:bg-muted"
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
      </div>

      <header className="mt-8 max-w-2xl">
        <h1 className="text-2xl font-semibold leading-snug break-words sm:text-4xl">
          {project.name}
        </h1>
        {project.description && (
          <p className="mt-2 whitespace-pre-line break-words text-muted-foreground">
            {project.description}
          </p>
        )}
        {latest && (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <span className="break-words">
              {latest.actorName} active recently, latest{" "}
              {formatShortDate(latest.createdAt)}
            </span>
            <span aria-hidden>·</span>
            <a href="#latest" className="underline underline-offset-2">
              View activity
            </a>
          </p>
        )}
      </header>

      <section aria-label="Tools" className="mt-10">
        <ul className="grid items-start gap-6 sm:grid-cols-2">
          {enabled.map((t) => (
            <li key={t.id} className="min-w-0">
              <h2 className="display-title mb-2 flex items-center gap-2 text-sm text-primary">
                <ToolIcon id={t.id} className="size-4" />
                {t.name}
              </h2>
              <EmptyState title="Coming soon">{t.description}</EmptyState>
            </li>
          ))}
          {available.length > 0 && (
            <li className="min-w-0">
              <Popover
                label="Add a tool"
                trigger={
                  <span className="flex flex-col items-center gap-1 text-center">
                    <Plus aria-hidden className="size-6" />
                    <span className="font-medium">Add a tool</span>
                    {enabled.length === 0 && (
                      <span className="max-w-60 text-sm text-muted-foreground">
                        This project is blank. Add the tools it needs.
                      </span>
                    )}
                  </span>
                }
                triggerClassName="w-full min-h-32 justify-center rounded-xl border border-dashed p-6 hover:bg-muted/40"
                panelClassName="left-0 w-[min(24rem,calc(100vw-2rem))] p-1"
              >
                <ul>
                  {available.map((t) => (
                    <li key={t.id}>
                      <form
                        action={setProjectTool.bind(
                          null,
                          project.id,
                          t.id,
                          true,
                        )}
                      >
                        <button
                          type="submit"
                          className="flex min-h-14 w-full items-center gap-3 rounded-lg px-3 py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted">
                            <ToolIcon id={t.id} className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block font-medium">{t.name}</span>
                            <span className="block text-sm leading-snug text-muted-foreground">
                              {t.description}
                            </span>
                          </span>
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </Popover>
            </li>
          )}
        </ul>
      </section>

      <section aria-labelledby="latest" className="mt-12 scroll-mt-24">
        <h2 id="latest" className="display-title mb-4 text-lg">
          Latest activity
        </h2>
        {activity.length === 0 ? (
          <EmptyState title="Nothing yet" />
        ) : (
          <ActivityTimeline items={activity} />
        )}
      </section>
    </main>
  );
}
