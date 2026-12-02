import { Trash2 } from "lucide-react";
import Link from "next/link";
import { CalendarPreview } from "@/components/events/calendar-preview";
import {
  FilesPreview,
  type PreviewTile,
} from "@/components/files/files-preview";
import { RenameName } from "@/components/files/rename-name";
import { MessagesPreview } from "@/components/messages/messages-preview";
import { TodosPreview } from "@/components/todos/todos-preview";
import { addDays, weekStart } from "@/lib/calendar";
import { todayDay } from "@/lib/format";
import { previewKey, previewKind } from "@/lib/preview";
import { signPreviews } from "@/lib/storage";
import { toolHref, type ProjectTool } from "@/lib/tools";
import { listEvents } from "@/server/events/queries";
import { getFolderView } from "@/server/files/queries";
import { listLatestMessages } from "@/server/messages/queries";
import { plainText } from "@/server/messages/text";
import { setToolOn } from "@/server/projects/tools";
import { listTodoPreview } from "@/server/todos/queries";

// What a card shows depends on the kind of tool; each kind loads only its own tool's data.
async function Preview({ tool }: { tool: ProjectTool }) {
  switch (tool.kind) {
    case "files": {
      // The top level of this tool, 9 tiles: folders first, then files; images get their picture.
      const root = await getFolderView(tool.id, null, { fileLimit: 9 });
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
      return <FilesPreview tiles={tiles} />;
    }
    case "todos":
      return <TodosPreview lists={await listTodoPreview(tool.id)} />;
    case "messages": {
      const posts = await listLatestMessages(tool.id, 3);
      return (
        <MessagesPreview
          posts={posts.map((p) => ({
            id: p.id,
            title: p.title,
            authorName: p.authorName,
            excerpt: plainText(p.body).slice(0, 160),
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
  }
}

// One tool on the project home. The whole card opens the tool (stretched link); the name above it renames this tool only.
export function ToolCard({
  projectId,
  tool,
}: {
  projectId: string;
  tool: ProjectTool;
}) {
  const href = toolHref(projectId, tool);
  return (
    <li className="group relative min-w-0 transition-[translate,scale] duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.985] motion-reduce:transition-none">
      <Link
        href={href}
        aria-label={`Open ${tool.name}`}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="mb-2 flex h-7 items-center justify-between gap-2">
        <h2 className="display-title min-w-0 text-lg text-primary">
          <RenameName
            kind="tool"
            projectId={projectId}
            id={tool.id}
            name={tool.name}
          />
        </h2>
        {tool.kind === "files" && (
          // Shows on hover or focus; always on touch screens, which have no hover.
          <Link
            href={href}
            className="relative z-10 flex h-7 shrink-0 items-center rounded-full border border-foreground/30 bg-card px-3 text-xs font-medium opacity-0 transition-opacity duration-150 outline-none group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Add a file
          </Link>
        )}
      </div>
      <Preview tool={tool} />
      <form
        action={setToolOn.bind(null, projectId, tool.id, false)}
        className="absolute right-2 bottom-2 z-10 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100 motion-reduce:transition-none"
      >
        <button
          type="submit"
          aria-label={`Remove ${tool.name} from this project`}
          title="Remove"
          className="flex size-11 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 sm:size-9"
        >
          <Trash2 aria-hidden className="size-4" />
        </button>
      </form>
    </li>
  );
}
