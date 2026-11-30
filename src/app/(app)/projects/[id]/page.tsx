import {
  CalendarDays,
  ChevronDown,
  FolderOpen,
  ListTodo,
  MessagesSquare,
} from "lucide-react";
import { ActivityList } from "@/components/activity-list";
import { AvatarStack } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { EmptyState } from "@/components/empty-state";
import { ListRow } from "@/components/list-row";
import { requireMember } from "@/server/access";
import { listPendingInvites } from "@/server/invites/queries";
import { listActivity, listMembers } from "@/server/projects/queries";
import { InviteForm } from "./invite-form";

// Filled in by later steps. Each card will show a live preview of its tool, like Basecamp's project page.
const TOOLS = [
  {
    name: "Files",
    icon: FolderOpen,
    hint: "Folders, versions and previews.",
  },
  {
    name: "To-dos",
    icon: ListTodo,
    hint: "Assign work, set due dates.",
  },
  {
    name: "Message board",
    icon: MessagesSquare,
    hint: "Announcements and discussion.",
  },
  {
    name: "Schedule",
    icon: CalendarDays,
    hint: "Events and due dates on one calendar.",
  },
];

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
    listActivity(user, { projectId: project.id, limit: 10 }),
  ]);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">
      <BackLink href="/" label="Projects" />
      <header className="mt-4 max-w-2xl">
        <h1 className="text-2xl font-semibold leading-snug break-words sm:text-3xl">
          {project.name}
        </h1>
        {project.description && (
          <p className="mt-2 whitespace-pre-line break-words text-muted-foreground">
            {project.description}
          </p>
        )}

        <details className="group mt-5 rounded-xl border bg-card">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-4 py-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
            <AvatarStack people={members} />
            <span className="flex-1 text-sm text-muted-foreground">
              {members.length} {members.length === 1 ? "person" : "people"}
              {pending.length > 0 && `, ${pending.length} invited`}
            </span>
            <span className="text-sm font-medium">Invite</span>
            <ChevronDown
              aria-hidden
              className="size-4 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <div className="border-t p-4">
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
                <h2 className="mt-5 text-sm font-medium text-muted-foreground">
                  Invited, not joined yet
                </h2>
                <ul className="mt-2 divide-y rounded-xl border">
                  {pending.map((i) => (
                    <ListRow
                      key={i.id}
                      name={i.email}
                      title={i.email}
                      subtitle={`Link expires ${i.expiresAt.toLocaleDateString("en-GB")}`}
                    />
                  ))}
                </ul>
              </>
            )}
            <InviteForm projectId={project.id} />
          </div>
        </details>
      </header>

      <section aria-label="Tools" className="mt-10">
        <ul className="grid gap-4 sm:grid-cols-2">
          {TOOLS.map(({ name, icon: Icon, hint }) => (
            <li key={name} className="min-w-0">
              <h2 className="display-title mb-2 flex items-center gap-2 text-sm">
                <Icon aria-hidden className="size-4 text-muted-foreground" />
                {name}
              </h2>
              <EmptyState title="Coming soon">{hint}</EmptyState>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="latest" className="mt-10">
        <h2 id="latest" className="display-title mb-3 text-sm">
          Latest activity
        </h2>
        {activity.length === 0 ? (
          <EmptyState title="Nothing yet" />
        ) : (
          <ActivityList items={activity} />
        )}
      </section>
    </main>
  );
}
