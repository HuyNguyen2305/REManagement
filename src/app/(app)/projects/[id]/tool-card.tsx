import Link from "next/link";
import { CalendarPreview } from "@/components/events/calendar-preview";
import {
  FilesPreview,
  type PreviewTile,
} from "@/components/files/files-preview";
import { MessagesPreview } from "@/components/messages/messages-preview";
import { ToolCardMenu } from "@/components/tool-card-menu";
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

// One tool on the project home. The whole card opens the tool (stretched link); the "…" above it is the card's one menu.
export function ToolCard({
  projectId,
  tool,
}: {
  projectId: string;
  tool: ProjectTool;
}) {
  const href = toolHref(projectId, tool);
  return (
    <li className="group relative min-w-0 transition-[translate,scale] duration-150 ease-out hover:-translate-y-0.5 active:scale-[0.985] has-[details[open]]:z-30 motion-reduce:transition-none">
      <Link
        href={href}
        aria-label={`Open ${tool.name}`}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      />
      <div className="mb-2 flex min-h-9 items-center justify-between gap-2">
        <h2 className="display-title min-w-0 truncate text-lg text-primary">
          {tool.name}
        </h2>
        <div className="relative z-10 -mr-1 shrink-0 sm:-mr-0">
          <ToolCardMenu projectId={projectId} tool={tool} href={href} />
        </div>
      </div>
      <Preview tool={tool} />
    </li>
  );
}
