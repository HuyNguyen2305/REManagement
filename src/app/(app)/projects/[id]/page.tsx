import { Trash2, Users } from "lucide-react";
import Link from "next/link";
import { AddToolTile } from "@/components/add-tool-tile";
import { ActivityTimeline } from "@/components/activity-list";
import { Avatar } from "@/components/avatar";
import { EmptyState } from "@/components/empty-state";
import { ListRow } from "@/components/list-row";
import { Popover } from "@/components/popover";
import { ProjectMenu } from "@/components/project-menu";
import {
  FilesPreview,
  type PreviewTile,
} from "@/components/files/files-preview";
import { RenameName } from "@/components/files/rename-name";
import { TodosPreview } from "@/components/todos/todos-preview";
import { PanelBar, PageFrame, Workspace } from "@/components/workspace";
import { formatShortDate } from "@/lib/format";
import { previewKey, previewKind } from "@/lib/preview";
import { signPreviews } from "@/lib/storage";
import { TOOLS, toolById, toolName } from "@/lib/tools";
import { requireMember } from "@/server/access";
import { getFolderView } from "@/server/files/queries";
import { listTodoPreview } from "@/server/todos/queries";
import { CalendarPreview } from "@/components/events/calendar-preview";
import { addDays, weekStart } from "@/lib/calendar";
import { todayDay } from "@/lib/format";
import { listEvents } from "@/server/events/queries";
import { MessagesPreview } from "@/components/messages/messages-preview";
import { listLatestMessages } from "@/server/messages/queries";
import { plainText } from "@/server/messages/text";
import { listPendingInvites } from "@/server/invites/queries";
import { listActivity, listMembers } from "@/server/projects/queries";
import { setProjectTool } from "@/server/projects/tools";
import { InviteForm } from "./invite-form";

// Basecamp-style project home on the notebook panel: a blank page you build up. Tools you turn on appear as cards, the "+" sits beside the last one.
export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, project } = await requireMember(id);
  const monthGridStart = weekStart(`${todayDay().slice(0, 8)}01`);
  const [members, pending, activity, root, todoLists, posts, events] =
    await Promise.all([
      listMembers(project.id),
      listPendingInvites(project.id),
      listActivity(user, { projectId: project.id, limit: 40 }),
      project.tools.includes("files")
        ? getFolderView(project.id, null, { fileLimit: 9 })
        : null,
      project.tools.includes("todos") ? listTodoPreview(project.id) : [],
      project.tools.includes("messages")
        ? listLatestMessages(project.id, 3)
        : [],
      project.tools.includes("schedule")
        ? listEvents(project.id, monthGridStart, addDays(todayDay(), 90))
        : [],
    ]);
  // The Files card shows the tool's top level, 9 tiles: folders first, then files; images get their picture.
  const shown = root
    ? [
        ...root.subfolders.map((f) => ({ folder: f })),
        ...root.files.map((f) => ({ file: f })),
      ].slice(0, 9)
    : [];
  const thumbs = await signPreviews(
    shown.flatMap((s) =>
      "file" in s && previewKind(s.file.mimeType) === "image"
        ? [previewKey(s.file)]
        : [],
    ),
  ).catch(() => new Map<string, string>());
  const tiles: PreviewTile[] = shown.map((s) =>
    "folder" in s
      ? { kind: "folder", id: s.folder.id, name: s.folder.name }
      : {
          kind: "file",
          id: s.file.id,
          name: s.file.name,
          mimeType: s.file.mimeType,
          url: thumbs.get(previewKey(s.file)),
        },
  );
  const enabled = project.tools.flatMap((t) => toolById(t) ?? []);
  const available = TOOLS.filter((t) => !project.tools.includes(t.id));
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
          <ul className="grid grid-cols-1 items-start gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {enabled.map((t) => (
              // The whole card opens the tool (stretched link); the name above it renames.
              <li
                key={t.id}
                className="group relative min-w-0 transition-[translate] duration-150 ease-out hover:-translate-y-0.5 motion-reduce:transition-none"
              >
                {(t.id === "files" ||
                  t.id === "todos" ||
                  t.id === "messages" ||
                  t.id === "schedule") && (
                  <Link
                    href={`/projects/${project.id}/${t.id}`}
                    aria-label={`Open ${toolName(project, t.id)}`}
                    className="absolute inset-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  />
                )}
                <div className="mb-2 flex h-7 items-center justify-between gap-2">
                  <h2 className="display-title min-w-0 text-lg text-primary">
                    <RenameName
                      kind="tool"
                      projectId={project.id}
                      id={t.id}
                      name={toolName(project, t.id)}
                    />
                  </h2>
                  {t.id === "files" && (
                    // Shows on hover or focus; always on touch screens, which have no hover.
                    <Link
                      href={`/projects/${project.id}/files`}
                      className="relative z-10 flex h-7 shrink-0 items-center rounded-full border border-foreground/30 bg-card px-3 text-xs font-medium opacity-0 transition-opacity duration-150 outline-none group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      Add a file
                    </Link>
                  )}
                </div>
                {t.id === "files" ? (
                  <FilesPreview tiles={tiles} />
                ) : t.id === "todos" ? (
                  <TodosPreview lists={todoLists} />
                ) : t.id === "schedule" ? (
                  <CalendarPreview today={todayDay()} events={events} />
                ) : t.id === "messages" ? (
                  <MessagesPreview
                    posts={posts.map((p) => ({
                      id: p.id,
                      title: p.title,
                      authorName: p.authorName,
                      excerpt: plainText(p.body).slice(0, 160),
                    }))}
                  />
                ) : (
                  // Faint skeleton until the tool is built (later steps fill it with a live preview).
                  <div
                    aria-hidden
                    className="flex aspect-square flex-col gap-5 overflow-hidden rounded-xl border bg-card p-6 transition-[box-shadow,border-color] duration-150 ease-out group-hover:border-foreground/60 group-hover:shadow-md motion-reduce:transition-none"
                  >
                    <div className="flex items-center gap-3">
                      <div className="size-8 shrink-0 rounded-full bg-muted" />
                      <div className="h-3 flex-1 rounded-full bg-muted" />
                    </div>
                    <div className="h-3 w-full rounded-full bg-muted" />
                    <div className="h-3 w-2/3 rounded-full bg-muted" />
                    <div className="mt-2 flex items-center gap-3">
                      <div className="size-8 shrink-0 rounded-full bg-muted" />
                      <div className="h-3 w-1/2 rounded-full bg-muted" />
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="size-8 shrink-0 rounded-full bg-muted" />
                      <div className="h-3 w-2/3 rounded-full bg-muted" />
                    </div>
                  </div>
                )}
                <form
                  action={setProjectTool.bind(null, project.id, t.id, false)}
                  className="absolute right-2 bottom-2 z-10 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none"
                >
                  <button
                    type="submit"
                    aria-label={`Remove ${toolName(project, t.id)} from this project`}
                    title="Remove"
                    className="flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
                  >
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </form>
              </li>
            ))}
            {available.length > 0 && (
              // pt-9 = the heading row above the cards, so the tile and its square start level with them.
              <li className="pt-9">
                <AddToolTile
                  projectId={project.id}
                  tools={available.map((t) => ({
                    id: t.id,
                    name: toolName(project, t.id),
                    description: t.description,
                  }))}
                />
              </li>
            )}
          </ul>
        </section>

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
