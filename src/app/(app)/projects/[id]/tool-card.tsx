import Link from "next/link";
import { CalendarPreview } from "@/components/events/calendar-preview";
import {
  FILES_CARD_ITEMS,
  FilesPreview,
  type PreviewTile,
} from "@/components/files/files-preview";
import { DeleteToolButton } from "@/components/delete-tool-dialog";
import { MessagesPreview } from "@/components/messages/messages-preview";
import { CardsPreview } from "@/components/cards/cards-preview";
import { ChatPreview } from "@/components/chat/chat-preview";
import { CheckinsPreview } from "@/components/checkins/checkins-preview";
import { RoadmapPreview } from "@/components/roadmap/roadmap-preview";
import { TodosPreview } from "@/components/todos/todos-preview";
import { addDays, weekStart } from "@/lib/calendar";
import { getCurrentUser } from "@/lib/auth";
import { formatShortDate, todayDay } from "@/lib/format";
import { orderEntries } from "@/lib/files-order";
import { previewKey, previewKind } from "@/lib/preview";
import { signPreviews } from "@/lib/storage";
import { filesView, toolHref, type ProjectTool } from "@/lib/tools";
import { getBoard } from "@/server/cards/queries";
import { listQuestions } from "@/server/checkins/queries";
import { listObjectives } from "@/server/roadmap/queries";
import { listChat } from "@/server/chat/queries";
import { listEvents } from "@/server/events/queries";
import { getFolderView } from "@/server/files/queries";
import { listLatestMessages } from "@/server/messages/queries";
import { plainText } from "@/server/messages/text";
import { listTodoPreview } from "@/server/todos/queries";

// What a card shows depends on the kind of tool; each kind loads only its own tool's data.
async function Preview({
  projectId,
  tool,
}: {
  projectId: string;
  tool: ProjectTool;
}) {
  switch (tool.kind) {
    case "files": {
      // The top level of this tool: folders first, then files, links and docs in the order they were added (oldest first,
      // like the Files page); once there are more than fit, the newest ones are kept. Images get their picture.
      const view = filesView(tool.view);
      const limit = FILES_CARD_ITEMS[view];
      const viewer = await getCurrentUser();
      const root = await getFolderView(tool.id, null, {
        fileLimit: limit,
        viewerId: viewer.id,
      });
      const folders = root?.subfolders.slice(0, limit) ?? [];
      const entries = root
        ? orderEntries(
            root.files,
            root.links,
            root.docs,
            "oldest",
            limit - folders.length,
          )
        : [];
      const thumbs = await signPreviews(
        entries.flatMap((e) =>
          e.kind === "file" && previewKind(e.file.mimeType) === "image"
            ? [previewKey(e.file)]
            : [],
        ),
      ).catch(() => new Map<string, string>());
      const who = (name: string, at: Date) =>
        `${name} · ${formatShortDate(at)}`;
      const tiles: PreviewTile[] = [
        ...folders.map((f): PreviewTile => ({
          kind: "folder",
          id: f.id,
          name: f.name,
        })),
        ...entries.map((e): PreviewTile => {
          if (e.kind === "link")
            return {
              kind: "link",
              id: e.link.id,
              name: e.link.title,
              linkKind: e.link.kind,
              meta: who(e.link.authorName, e.link.createdAt),
            };
          if (e.kind === "doc")
            return {
              kind: "doc",
              id: e.doc.id,
              name: e.name,
              meta: `${e.doc.postedAt ? "" : "Draft · "}${who(e.doc.authorName, e.doc.postedAt ?? e.doc.createdAt)}`,
            };
          return {
            kind: "file",
            id: e.file.id,
            name: e.file.name,
            mimeType: e.file.mimeType,
            url: thumbs.get(previewKey(e.file)),
            meta: who(e.file.uploaderName, e.file.createdAt),
          };
        }),
      ];
      return <FilesPreview tiles={tiles} view={view} />;
    }
    case "todos":
      return <TodosPreview lists={await listTodoPreview(tool.id)} />;
    case "messages": {
      const posts = await listLatestMessages(
        tool.id,
        4,
        (await getCurrentUser()).id,
      );
      return (
        <MessagesPreview
          posts={posts.map((p) => ({
            id: p.id,
            title: p.title,
            authorName: p.authorName,
            excerpt: plainText(p.body).slice(0, 240),
            createdAt: p.createdAt,
            pinned: !!p.pinnedAt,
          }))}
        />
      );
    }
    case "schedule": {
      const today = todayDay();
      const events = await listEvents(
        tool.id,
        weekStart(`${today.slice(0, 8)}01`),
        addDays(today, 90),
      );
      return <CalendarPreview today={today} events={events} />;
    }
    case "chat":
      return (
        <ChatPreview
          lines={(await listChat(tool.id, 6, false)).lines}
          viewerId={(await getCurrentUser()).id}
        />
      );
    case "cards":
      return <CardsPreview columns={await getBoard(tool.id)} />;
    case "checkins":
      return (
        <CheckinsPreview
          questions={await listQuestions(tool.id, (await getCurrentUser()).id)}
        />
      );
    case "roadmap":
      return (
        <RoadmapPreview
          objectives={await listObjectives(projectId, tool.id)}
          today={todayDay()}
        />
      );
  }
}

// The "Add …" button on a card's heading line: where it goes and what it says, per kind of tool.
// Messages has its own page; the others open their tool page with the add form already open (?add=1). Chat has none (as in Basecamp).
const ADD: Partial<
  Record<ProjectTool["kind"], { label: string; path: string }>
> = {
  files: { label: "Add a file", path: "?add=1" },
  todos: { label: "Add a list", path: "?add=1" },
  messages: { label: "Add a message", path: "/new" },
  schedule: { label: "Add an event", path: "?add=1" },
  cards: { label: "Add a card", path: "?add=1" },
  roadmap: { label: "Add an objective", path: "?add=1" },
  checkins: { label: "Add a question", path: "?add=1" },
};

// Basecamp's small outlined button: 24px tall, 12px text, no icon (44px on a phone).
const ADD_BUTTON =
  "inline-flex h-6 items-center rounded-lg border border-foreground/25 bg-card px-2 text-xs outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 max-sm:h-11 max-sm:px-3 max-sm:text-sm";

// Hover (or keyboard focus) shows the card's buttons; a touch screen has no hover, so they always show there.
const SHOWN =
  "opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 max-sm:opacity-100 [@media(hover:none)]:opacity-100 motion-reduce:transition-none";

// One tool on the project home (the grid around it makes it draggable): its name above a live preview. The whole card opens the tool (stretched link, above the
// preview so no tile or picture is a dead spot; the hover buttons sit above it, and their wrappers let clicks through);
// renaming lives inside the tool (its "…" menu) and on the Customize page; the trash icon (Admin only) deletes for good, so the home stays quiet.
export function ToolCard({
  projectId,
  tool,
  isAdmin,
}: {
  projectId: string;
  tool: ProjectTool;
  isAdmin: boolean;
}) {
  const href = toolHref(projectId, tool);
  const add = ADD[tool.kind];
  return (
    <div className="group relative min-w-0 transition-[translate,scale] duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:transition-none in-data-[drag]:hover:translate-y-0 in-data-[drag]:active:scale-100">
      <Link
        href={href}
        aria-label={`Open ${tool.name}`}
        className="absolute inset-0 z-[1] rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <h2 className="display-title mb-1.5 flex h-[30px] items-center truncate pr-28 text-lg text-primary">
        {tool.name}
      </h2>
      {add && (
        <div className="pointer-events-none absolute top-0 right-0 z-10 flex h-[30px] items-center">
          <Link
            href={`${href}${add.path}`}
            className={`${ADD_BUTTON} ${SHOWN} pointer-events-auto`}
          >
            {add.label}
          </Link>
        </div>
      )}
      <Preview projectId={projectId} tool={tool} />
      {isAdmin && (
        <div className={`absolute right-1 bottom-1 z-10 ${SHOWN}`}>
          <DeleteToolButton projectId={projectId} tool={tool} />
        </div>
      )}
    </div>
  );
}
